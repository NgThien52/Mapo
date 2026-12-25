import type {
  ActiveNavigationState,
  GeoPoint,
  RoadAlert,
  RouteData,
  RouteStepDetail,
  ScenicWaypointAlert,
} from '../types/mapo';
import { calculateBearing, calculateHaversineKm } from './mapService';

interface PolylineProjection {
  snapped: GeoPoint;
  distanceFromLineMeters: number;
  distanceAlongMeters: number;
  remainingMeters: number;
  segmentBearing: number;
}

function projectPointOntoSegment(
  p: GeoPoint,
  a: GeoPoint,
  b: GeoPoint
): { snapped: GeoPoint; t: number; distMeters: number } {
  const cosLat = Math.cos(((a.lat + b.lat) * 0.5 * Math.PI) / 180);
  const ax = a.lng * cosLat;
  const ay = a.lat;
  const bx = b.lng * cosLat;
  const by = b.lat;
  const px = p.lng * cosLat;
  const py = p.lat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  let t = 0;
  if (lenSq > 1e-14) {
    t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  }

  const snapped: GeoPoint = {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t,
  };
  const distMeters = calculateHaversineKm(p, snapped) * 1000;
  return { snapped, t, distMeters };
}

export function projectPointOntoPolyline(
  point: GeoPoint,
  polyline: GeoPoint[]
): PolylineProjection {
  if (polyline.length === 0) {
    return {
      snapped: point,
      distanceFromLineMeters: Infinity,
      distanceAlongMeters: 0,
      remainingMeters: 0,
      segmentBearing: point.heading ?? 0,
    };
  }

  if (polyline.length === 1) {
    const d = calculateHaversineKm(point, polyline[0]) * 1000;
    return {
      snapped: polyline[0],
      distanceFromLineMeters: d,
      distanceAlongMeters: 0,
      remainingMeters: 0,
      segmentBearing: point.heading ?? 0,
    };
  }

  const cumulative: number[] = [0];
  for (let i = 0; i < polyline.length - 1; i++) {
    cumulative.push(cumulative[i] + calculateHaversineKm(polyline[i], polyline[i + 1]) * 1000);
  }
  const totalLen = cumulative[cumulative.length - 1];

  let bestDist = Infinity;
  let bestSnapped = polyline[0];
  let bestAlong = 0;
  let bestBearing = 0;

  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const proj = projectPointOntoSegment(point, a, b);
    if (proj.distMeters < bestDist) {
      bestDist = proj.distMeters;
      bestSnapped = proj.snapped;
      const segLen = cumulative[i + 1] - cumulative[i];
      bestAlong = cumulative[i] + segLen * proj.t;
      bestBearing = calculateBearing(a, b);
    }
  }

  return {
    snapped: bestSnapped,
    distanceFromLineMeters: bestDist,
    distanceAlongMeters: bestAlong,
    remainingMeters: Math.max(0, totalLen - bestAlong),
    segmentBearing: bestBearing,
  };
}

function angleDiffDegrees(a: number, b: number): number {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

function getStepInitialBearing(step: RouteStepDetail): number {
  const geom = step.stepGeometry;
  if (geom.length >= 2) {
    for (let i = 1; i < geom.length; i++) {
      if (calculateHaversineKm(geom[0], geom[i]) * 1000 >= 5) {
        return calculateBearing(geom[0], geom[i]);
      }
    }
    return calculateBearing(geom[0], geom[geom.length - 1]);
  }
  return 0;
}

export function getRouteDetailedSteps(route: RouteData): RouteStepDetail[] {
  if (route.detailedSteps && route.detailedSteps.length > 0) {
    return route.detailedSteps;
  }

  const poly: GeoPoint[] = route.coordinates.map(([lng, lat]) => ({ lat, lng }));
  return route.steps.map((s, idx) => ({
    index: idx,
    instruction: s.instruction,
    roadName: s.name,
    maneuverType: s.maneuverType || 'continue',
    maneuverModifier: s.maneuverModifier,
    maneuverLocation: s.coords || poly[0] || route.destinationCoords,
    stepGeometry: idx === 0 ? poly : [s.coords || route.destinationCoords],
    distanceMeters: s.distance,
    durationSeconds: route.durationSeconds / Math.max(1, route.steps.length),
  }));
}

/**
 * Projects road alerts / scenic spots onto the OSRM route centerline to compute
 * exact routeOffsetMeters from start, keeping only waypoints within maxCorridorMeters (60m).
 */
export function projectAlertsOntoRoute(
  route: RouteData,
  alerts: RoadAlert[],
  maxCorridorMeters = 60
): ScenicWaypointAlert[] {
  const poly: GeoPoint[] = route.coordinates.map(([lng, lat]) => ({ lat, lng }));
  if (poly.length < 2) return [];

  const projected: ScenicWaypointAlert[] = [];
  for (const alert of alerts) {
    const proj = projectPointOntoPolyline(alert.coords, poly);
    if (proj.distanceFromLineMeters <= maxCorridorMeters) {
      projected.push({
        id: alert.id,
        type: alert.type,
        title: alert.title,
        description: alert.description,
        coords: alert.coords,
        routeOffsetMeters: proj.distanceAlongMeters,
        distanceAheadMeters: proj.distanceAlongMeters,
      });
    }
  }

  return projected.sort((a, b) => a.routeOffsetMeters - b.routeOffsetMeters);
}

/**
 * Finds the next active scenic/road alert ahead of the vehicle:
 * - Only triggers when 25m <= deltaMeters <= 300m ahead AND not in passedIds
 * - Auto-dismisses immediately when deltaMeters < 15m (passed or reached)
 */
export function evaluateScenicAlertOnRoute(
  projectedAlerts: ScenicWaypointAlert[],
  currentRouteOffsetMeters: number,
  passedIds: Set<string>
): { activeAlert: ScenicWaypointAlert | null; newlyPassedIds: string[] } {
  const newlyPassedIds: string[] = [];
  let candidate: ScenicWaypointAlert | null = null;

  for (const spot of projectedAlerts) {
    if (passedIds.has(spot.id)) continue;

    const deltaMeters = spot.routeOffsetMeters - currentRouteOffsetMeters;
    if (deltaMeters < 15) {
      // Vehicle has reached or passed this waypoint -> mark permanently passed for this trip
      newlyPassedIds.push(spot.id);
      continue;
    }

    if (deltaMeters >= 25 && deltaMeters <= 300) {
      if (!candidate || deltaMeters < candidate.distanceAheadMeters) {
        candidate = {
          ...spot,
          distanceAheadMeters: Math.round(deltaMeters),
        };
      }
    }
  }

  return { activeAlert: candidate, newlyPassedIds };
}

/**
 * Polyline-Snapped Turn-by-Turn State Machine with Double-Confirmation Step Advancement.
 */
export function computeNavigationProgress(
  route: RouteData,
  rawPosition: GeoPoint,
  prevStepIndex: number
): ActiveNavigationState {
  const steps = getRouteDetailedSteps(route);
  const fullPolyline: GeoPoint[] = route.coordinates.map(([lng, lat]) => ({ lat, lng }));

  const safeIdx = Math.max(0, Math.min(prevStepIndex, steps.length - 1));
  let currentIdx = safeIdx;

  const currentStepObj = steps[currentIdx];
  const nextStepObj = currentIdx + 1 < steps.length ? steps[currentIdx + 1] : null;

  const currProj = projectPointOntoPolyline(rawPosition, currentStepObj.stepGeometry);
  const nextProj = nextStepObj
    ? projectPointOntoPolyline(rawPosition, nextStepObj.stepGeometry)
    : null;

  const vehicleHeading =
    rawPosition.heading != null && Number.isFinite(rawPosition.heading)
      ? rawPosition.heading
      : currProj.segmentBearing;

  // Double-Confirmation Step Advancement:
  // (1) Reached maneuver boundary of step[i] (remaining <= 12m), AND
  // (2) Snapped onto step[i+1] at least 15m past step[i+1].maneuverLocation (or arrive step), AND
  // (3) Vehicle heading aligns within 45 deg of step[i+1] initial bearing
  if (nextStepObj && nextProj) {
    const reachedEndOfCurrent = currProj.remainingMeters <= 12;
    const isArriveStep = nextStepObj.maneuverType === 'arrive';

    if (isArriveStep) {
      const distToDest = calculateHaversineKm(rawPosition, nextStepObj.maneuverLocation) * 1000;
      if (reachedEndOfCurrent && distToDest <= 18) {
        currentIdx = currentIdx + 1;
      }
    } else {
      const enteredNextByMeters = nextProj.distanceAlongMeters >= 15;
      const onNextPolyline = nextProj.distanceFromLineMeters <= Math.max(25, currProj.distanceFromLineMeters + 8);
      const nextInitialBearing = getStepInitialBearing(nextStepObj);
      const bearingAligned = angleDiffDegrees(vehicleHeading, nextInitialBearing) < 45;

      if (reachedEndOfCurrent && enteredNextByMeters && onNextPolyline && bearingAligned) {
        currentIdx = currentIdx + 1;
      }
    }
  }

  const activeStep = steps[currentIdx];
  const upcomingStep = currentIdx + 1 < steps.length ? steps[currentIdx + 1] : null;
  const activeProj =
    currentIdx === safeIdx
      ? currProj
      : projectPointOntoPolyline(rawPosition, activeStep.stepGeometry);

  const fullProj = projectPointOntoPolyline(rawPosition, fullPolyline);

  // Remaining distance & duration from current snapped position to destination
  let remainingTotalDist = activeProj.remainingMeters;
  let remainingTotalDur =
    activeStep.distanceMeters > 0
      ? (activeProj.remainingMeters / activeStep.distanceMeters) * activeStep.durationSeconds
      : activeStep.durationSeconds;

  for (let i = currentIdx + 1; i < steps.length; i++) {
    remainingTotalDist += steps[i].distanceMeters;
    remainingTotalDur += steps[i].durationSeconds;
  }

  const isOffRoute = fullProj.distanceFromLineMeters > 45;

  return {
    currentStepIndex: currentIdx,
    currentStep: activeStep,
    nextStep: upcomingStep,
    distanceToManeuverMeters: Math.round(activeProj.remainingMeters),
    remainingTotalDistanceMeters: Math.round(remainingTotalDist),
    remainingTotalDurationSeconds: Math.round(remainingTotalDur),
    routeOffsetMeters: fullProj.distanceAlongMeters,
    snappedCoords: isOffRoute ? rawPosition : activeProj.snapped,
    headingDegrees:
      rawPosition.heading != null && Number.isFinite(rawPosition.heading)
        ? rawPosition.heading
        : activeProj.segmentBearing,
    isOffRoute,
  };
}
