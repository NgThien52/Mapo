import { DEMO_FRIEND_CHECKIN } from '../data/mockSocialData';
import type { GeoPoint, PhotoCheckIn, RoadAlert, RouteData } from '../types/mapo';
import { calculateBearing, calculateHaversineKm, fetchRoute } from './mapService';

export const DEMO_ORIGIN: GeoPoint = {
  lat: 10.7798,
  lng: 106.6990,
};

export const DEMO_DESTINATION: GeoPoint = {
  lat: 10.8038,
  lng: 106.7336,
};

export const DEMO_DESTINATION_NAME = 'Thảo Điền, TP. Thủ Đức';

const FALLBACK_DEMO_COORDS: [number, number][] = [
  [106.6990, 10.7798],
  [106.7014, 10.7809],
  [106.7038, 10.7817],
  [106.7058, 10.7812],
  [106.7082, 10.7824],
  [106.7108, 10.7828],
  [106.7135, 10.7834],
  [106.7164, 10.7859],
  [106.7192, 10.7896],
  [106.7228, 10.7942],
  [106.7267, 10.7988],
  [106.7298, 10.8012],
  [106.7336, 10.8038],
];

function buildCumulativeDistances(coords: [number, number][]): number[] {
  const cum: number[] = [0];
  for (let i = 0; i < coords.length - 1; i++) {
    const a: GeoPoint = { lng: coords[i][0], lat: coords[i][1] };
    const b: GeoPoint = { lng: coords[i + 1][0], lat: coords[i + 1][1] };
    cum.push(cum[i] + calculateHaversineKm(a, b) * 1000);
  }
  return cum;
}

function samplePointAtDistance(
  coords: [number, number][],
  cumulative: number[],
  targetMeters: number
): { point: GeoPoint; heading: number } {
  const total = cumulative[cumulative.length - 1];
  const clamped = Math.max(0, Math.min(total, targetMeters));

  for (let i = 0; i < cumulative.length - 1; i++) {
    if (clamped >= cumulative[i] && clamped <= cumulative[i + 1]) {
      const segLen = Math.max(0.001, cumulative[i + 1] - cumulative[i]);
      const t = (clamped - cumulative[i]) / segLen;
      const a: GeoPoint = { lng: coords[i][0], lat: coords[i][1] };
      const b: GeoPoint = { lng: coords[i + 1][0], lat: coords[i + 1][1] };
      return {
        point: {
          lat: a.lat + (b.lat - a.lat) * t,
          lng: a.lng + (b.lng - a.lng) * t,
        },
        heading: calculateBearing(a, b),
      };
    }
  }

  const last = coords[coords.length - 1];
  const prev = coords[Math.max(0, coords.length - 2)];
  return {
    point: { lng: last[0], lat: last[1] },
    heading: calculateBearing({ lng: prev[0], lat: prev[1] }, { lng: last[0], lat: last[1] }),
  };
}

export function playSoftAlertChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // Ignore autoplay restriction
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([45, 30, 45]);
    } catch {
      // Ignore
    }
  }
}

export interface DemoEngineCallbacks {
  onRouteReady: (route: RouteData, routeScenicAlerts: RoadAlert[]) => void;
  onPositionUpdate: (pos: GeoPoint, speedKmh: number, progress: number) => void;
  onFriendCheckIn?: (photo: PhotoCheckIn) => void;
  onCompleted: () => void;
}

export interface DemoEngineOptions {
  speedMultiplier?: 1 | 2;
  includeFriendCheckInEvent?: boolean;
}

export class DemoEngine {
  private moveIntervalId: number | null = null;
  private friendTimeoutId: number | null = null;
  private running = false;
  private paused = false;
  private speedMultiplier: 1 | 2 = 1;

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  setSpeedMultiplier(multiplier: 1 | 2): void {
    this.speedMultiplier = multiplier;
  }

  async start(callbacks: DemoEngineCallbacks, options: DemoEngineOptions = {}): Promise<void> {
    this.stop();
    this.running = true;
    this.paused = false;
    this.speedMultiplier = options.speedMultiplier ?? 1;

    let route: RouteData;
    try {
      route = await fetchRoute(DEMO_ORIGIN, DEMO_DESTINATION, DEMO_DESTINATION_NAME);
      if (route.coordinates.length < 4) {
        route = {
          ...route,
          coordinates: FALLBACK_DEMO_COORDS,
        };
      }
    } catch {
      route = {
        coordinates: FALLBACK_DEMO_COORDS,
        distanceMeters: 5400,
        durationSeconds: 780,
        steps: [
          {
            instruction: 'Xuất phát từ Nhà thờ Đức Bà về hướng Cầu Ba Son',
            distance: 1400,
            name: 'Đường Lê Duẩn',
            coords: DEMO_ORIGIN,
          },
          {
            instruction: 'Qua Cầu Ba Son vào khu đô thị Thủ Thiêm',
            distance: 2100,
            name: 'Cầu Ba Son',
            coords: { lat: 10.7824, lng: 106.7082 },
          },
          {
            instruction: 'Rẽ phải vào đường Xuân Thủy, Thảo Điền',
            distance: 1900,
            name: 'Đường Xuân Thủy',
            coords: DEMO_DESTINATION,
          },
        ],
        destinationName: DEMO_DESTINATION_NAME,
        destinationCoords: DEMO_DESTINATION,
      };
    }

    if (!this.running) return;

    const coords = route.coordinates;
    const cumulative = buildCumulativeDistances(coords);
    const totalLengthMeters = cumulative[cumulative.length - 1];

    // Place 2 scenic spots directly ON the OSRM route centerline (~20% and ~58% along route)
    const scenicOffset1 = Math.min(totalLengthMeters * 0.28, Math.max(380, totalLengthMeters * 0.18));
    const scenicOffset2 = Math.min(totalLengthMeters * 0.72, Math.max(scenicOffset1 + 650, totalLengthMeters * 0.56));

    const sample1 = samplePointAtDistance(coords, cumulative, scenicOffset1);
    const sample2 = samplePointAtDistance(coords, cumulative, scenicOffset2);

    const routeScenicAlerts: RoadAlert[] = [
      {
        id: `alert-demo-sunset-1-${Date.now()}`,
        type: 'scenic_spot',
        title: 'Góc ngắm hoàng hôn Cầu Ba Son',
        description: 'Góc nhìn toàn cảnh sông Sài Gòn & trung tâm Quận 1 cực chill để check-in!',
        coords: sample1.point,
      },
      {
        id: `alert-demo-sunset-2-${Date.now()}`,
        type: 'scenic_spot',
        title: 'Góc chụp skyline Landmark 81 cực nét',
        description: 'Đoạn đường thoáng rộng hướng thẳng về tòa tháp cao nhất Việt Nam.',
        coords: sample2.point,
      },
    ];

    const maneuverPoints: GeoPoint[] = (route.detailedSteps ?? [])
      .filter((s) => s.maneuverType !== 'depart')
      .map((s) => s.maneuverLocation);

    callbacks.onRouteReady(route, routeScenicAlerts);

    let traveledMeters = 0;
    const tickMs = 200;

    const startSample = samplePointAtDistance(coords, cumulative, 0);
    callbacks.onPositionUpdate(
      { ...startSample.point, heading: startSample.heading, speed: 32 },
      32,
      0
    );

    this.moveIntervalId = window.setInterval(() => {
      if (!this.running || this.paused) return;

      const currentSample = samplePointAtDistance(coords, cumulative, traveledMeters);

      let nearIntersection = false;
      for (const mp of maneuverPoints) {
        if (calculateHaversineKm(currentSample.point, mp) * 1000 <= 80) {
          nearIntersection = true;
          break;
        }
      }

      const baseSpeed = nearIntersection ? 25 : 37 + Math.sin(traveledMeters * 0.015) * 4;
      const speedKmh = Math.round(baseSpeed);

      const stepMeters = ((speedKmh / 3.6) * (tickMs / 1000)) * 2.1 * this.speedMultiplier;
      traveledMeters += stepMeters;

      if (traveledMeters >= totalLengthMeters) {
        const endSample = samplePointAtDistance(coords, cumulative, totalLengthMeters);
        callbacks.onPositionUpdate(
          { ...endSample.point, heading: endSample.heading, speed: 0 },
          0,
          1
        );
        this.stop();
        callbacks.onCompleted();
        return;
      }

      const nextSample = samplePointAtDistance(coords, cumulative, traveledMeters);
      callbacks.onPositionUpdate(
        {
          ...nextSample.point,
          heading: nextSample.heading,
          speed: speedKmh,
        },
        speedKmh,
        traveledMeters / Math.max(1, totalLengthMeters)
      );
    }, tickMs);

    if (options.includeFriendCheckInEvent !== false && callbacks.onFriendCheckIn) {
      this.friendTimeoutId = window.setTimeout(() => {
        if (!this.running) return;
        playSoftAlertChime();
        callbacks.onFriendCheckIn?.({
          ...DEMO_FRIEND_CHECKIN,
          id: `photo-demo-${Date.now()}`,
          timestamp: Date.now(),
        });
      }, 4500);
    }
  }

  stop(): void {
    this.running = false;
    this.paused = false;
    if (this.moveIntervalId !== null) {
      clearInterval(this.moveIntervalId);
      this.moveIntervalId = null;
    }
    if (this.friendTimeoutId !== null) {
      clearTimeout(this.friendTimeoutId);
      this.friendTimeoutId = null;
    }
  }
}
