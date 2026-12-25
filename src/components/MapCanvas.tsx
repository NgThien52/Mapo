import 'maplibre-gl/dist/maplibre-gl.css';
import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import type {
  FriendProfile,
  GeoPoint,
  MapBaseType,
  MapOverlaysState,
  MeasureState,
  PhotoCheckIn,
  RoadAlert,
  RouteData,
  UiTextScaleMode,
} from '../types/mapo';
import {
  clearMapTextSizeCache,
  getFallbackOsmStyleSpec,
  getMapStyleSpec,
  getZoomConstraints,
  GOOGLE_TRAFFIC_TILES,
  HIGH_DPI_TILE_CONFIG,
  tuneMapStyleLayers,
} from '../services/mapService';
import { MOOD_META } from '../services/imageProcessor';
import { FALLBACK_PHOTO_URLS } from '../data/mockSocialData';

export interface CameraTarget {
  coords: GeoPoint;
  zoom?: number;
  pitch?: number;
  bearing?: number;
  mode?: 'fly' | 'ease';
  duration?: number;
  id: number;
}

interface MapCanvasProps {
  mapBaseType: MapBaseType;
  resolvedTheme: 'light' | 'dark';
  uiTextScale: UiTextScaleMode;
  overlays: MapOverlaysState;
  measureState: MeasureState;
  userLocation: GeoPoint;
  photos: PhotoCheckIn[];
  friends: FriendProfile[];
  alerts: RoadAlert[];
  route: RouteData | null;
  isNavigating: boolean;
  isNavCameraFollowing: boolean;
  nextTurnManeuver?: { coords: GeoPoint; heading: number } | null;
  cameraTarget: CameraTarget | null;
  onSelectPhoto: (photo: PhotoCheckIn) => void;
  onSelectFriend: (friend: FriendProfile) => void;
  onSelectAlert: (alert: RoadAlert) => void;
  onAddMeasurePoint: (lngLat: [number, number]) => void;
  onUserDragMap?: () => void;
  onNavCameraFree?: () => void;
}

const TRAFFIC_SOURCE_ID = 'mapo-traffic-source';
const TRAFFIC_LAYER_ID = 'mapo-traffic-layer';

const ROUTE_SOURCE_ID = 'mapo-route-source';
const ROUTE_CASING_LAYER_ID = 'mapo-route-casing';
const ROUTE_LINE_LAYER_ID = 'mapo-route-line';

const MEASURE_LINE_SOURCE_ID = 'mapo-measure-line-source';
const MEASURE_LINE_LAYER_ID = 'mapo-measure-line-layer';
const MEASURE_POINTS_SOURCE_ID = 'mapo-measure-points-source';
const MEASURE_POINTS_LAYER_ID = 'mapo-measure-points-layer';

export const MapCanvas: React.FC<MapCanvasProps> = ({
  mapBaseType,
  resolvedTheme,
  uiTextScale,
  overlays,
  measureState,
  userLocation,
  photos,
  friends,
  alerts,
  route,
  isNavigating,
  isNavCameraFollowing,
  nextTurnManeuver,
  cameraTarget,
  onSelectPhoto,
  onSelectFriend,
  onSelectAlert,
  onAddMeasurePoint,
  onUserDragMap,
  onNavCameraFree,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const styleKey = `${mapBaseType}:${mapBaseType === 'default' ? resolvedTheme : 'fixed'}`;
  const gradingKey = `${styleKey}:${uiTextScale}`;
  const styleKeyRef = useRef<string>(styleKey);
  const gradingKeyRef = useRef<string>(gradingKey);
  const baseTypeRef = useRef<MapBaseType>(mapBaseType);
  const resolvedThemeRef = useRef<'light' | 'dark'>(resolvedTheme);
  const uiTextScaleRef = useRef<UiTextScaleMode>(uiTextScale);
  const isGradingAppliedRef = useRef<string | null>(null);
  const routeRef = useRef<RouteData | null>(route);
  const overlaysRef = useRef<MapOverlaysState>(overlays);
  const measureRef = useRef<MeasureState>(measureState);
  const onAddMeasurePointRef = useRef(onAddMeasurePoint);
  const onUserDragMapRef = useRef(onUserDragMap);
  const onNavCameraFreeRef = useRef(onNavCameraFree);
  const isNavigatingRef = useRef(isNavigating);
  const fallbackAppliedRef = useRef<boolean>(false);

  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const destMarkerRef = useRef<maplibregl.Marker | null>(null);
  const turnArrowMarkerRef = useRef<maplibregl.Marker | null>(null);
  const photoMarkersRef = useRef<maplibregl.Marker[]>([]);
  const friendMarkersRef = useRef<maplibregl.Marker[]>([]);
  const alertMarkersRef = useRef<maplibregl.Marker[]>([]);

  baseTypeRef.current = mapBaseType;
  resolvedThemeRef.current = resolvedTheme;
  uiTextScaleRef.current = uiTextScale;
  gradingKeyRef.current = gradingKey;
  routeRef.current = route;
  overlaysRef.current = overlays;
  measureRef.current = measureState;
  onAddMeasurePointRef.current = onAddMeasurePoint;
  onUserDragMapRef.current = onUserDragMap;
  onNavCameraFreeRef.current = onNavCameraFree;
  isNavigatingRef.current = isNavigating;

  const syncTrafficLayer = (map: maplibregl.Map, enabled: boolean) => {
    if (!map.isStyleLoaded()) return;

    const hasLayer = Boolean(map.getLayer(TRAFFIC_LAYER_ID));
    if (enabled) {
      if (!map.getSource(TRAFFIC_SOURCE_ID)) {
        map.addSource(TRAFFIC_SOURCE_ID, {
          type: 'raster',
          tiles: GOOGLE_TRAFFIC_TILES,
          tileSize: HIGH_DPI_TILE_CONFIG.tileSize,
          maxzoom: HIGH_DPI_TILE_CONFIG.maxzoom,
        });
      }
      if (!hasLayer) {
        const beforeId = map.getLayer(ROUTE_CASING_LAYER_ID) ? ROUTE_CASING_LAYER_ID : undefined;
        map.addLayer(
          {
            id: TRAFFIC_LAYER_ID,
            type: 'raster',
            source: TRAFFIC_SOURCE_ID,
            paint: {
              'raster-opacity': 0.9,
              'raster-fade-duration': 120,
            },
          },
          beforeId
        );
      } else {
        map.setLayoutProperty(TRAFFIC_LAYER_ID, 'visibility', 'visible');
      }
    } else if (hasLayer) {
      map.setLayoutProperty(TRAFFIC_LAYER_ID, 'visibility', 'none');
    }
  };

  const syncRouteLayer = (map: maplibregl.Map, currentRoute: RouteData | null) => {
    if (!map.isStyleLoaded()) return;

    const geojson: GeoJSON.FeatureCollection = currentRoute
      ? {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: currentRoute.coordinates,
              },
            },
          ],
        }
      : {
          type: 'FeatureCollection',
          features: [],
        };

    const existingSource = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(geojson);
    } else {
      map.addSource(ROUTE_SOURCE_ID, {
        type: 'geojson',
        data: geojson,
      });

      map.addLayer({
        id: ROUTE_CASING_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#0369A1',
          'line-width': 10,
          'line-opacity': 0.9,
        },
      });

      map.addLayer({
        id: ROUTE_LINE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#0EA5E9',
          'line-width': 5.5,
          'line-opacity': 1,
        },
      });
    }
  };

  const syncMeasureLayer = (map: maplibregl.Map, measure: MeasureState) => {
    if (!map.isStyleLoaded()) return;

    const lineGeojson: GeoJSON.FeatureCollection =
      measure.active && measure.points.length >= 2
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: {
                  type: 'LineString',
                  coordinates: measure.points,
                },
              },
            ],
          }
        : { type: 'FeatureCollection', features: [] };

    const pointsGeojson: GeoJSON.FeatureCollection =
      measure.active && measure.points.length > 0
        ? {
            type: 'FeatureCollection',
            features: measure.points.map((coord, idx) => ({
              type: 'Feature',
              properties: { index: idx + 1 },
              geometry: {
                type: 'Point',
                coordinates: coord,
              },
            })),
          }
        : { type: 'FeatureCollection', features: [] };

    const lineSource = map.getSource(MEASURE_LINE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (lineSource) {
      lineSource.setData(lineGeojson);
    } else {
      map.addSource(MEASURE_LINE_SOURCE_ID, {
        type: 'geojson',
        data: lineGeojson,
      });
      map.addLayer({
        id: MEASURE_LINE_LAYER_ID,
        type: 'line',
        source: MEASURE_LINE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#FF5A36',
          'line-width': 4,
          'line-dasharray': [2.2, 1.8],
        },
      });
    }

    const ptsSource = map.getSource(MEASURE_POINTS_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (ptsSource) {
      ptsSource.setData(pointsGeojson);
    } else {
      map.addSource(MEASURE_POINTS_SOURCE_ID, {
        type: 'geojson',
        data: pointsGeojson,
      });
      map.addLayer({
        id: MEASURE_POINTS_LAYER_ID,
        type: 'circle',
        source: MEASURE_POINTS_SOURCE_ID,
        paint: {
          'circle-radius': 6.5,
          'circle-color': '#FFFFFF',
          'circle-stroke-color': '#FF5A36',
          'circle-stroke-width': 3,
        },
      });
    }
  };

  // Initialize MapLibre GL map once with safe WebGL viewport settings
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = new maplibregl.Map({
      container,
      style: getMapStyleSpec(mapBaseType, resolvedTheme),
      center: [userLocation.lng, userLocation.lat],
      zoom: 16,
      minZoom: 2,
      maxZoom: 19,
      antialias: true,
      fadeDuration: 150,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    const applyGradingOnce = () => {
      if (baseTypeRef.current !== 'default' || fallbackAppliedRef.current) return;
      if (isGradingAppliedRef.current === gradingKeyRef.current) return;
      isGradingAppliedRef.current = gradingKeyRef.current;
      tuneMapStyleLayers(map, resolvedThemeRef.current === 'dark', uiTextScaleRef.current);
    };

    map.on('load', () => {
      map.resize();
    });

    map.on('style.load', () => {
      applyGradingOnce();
      syncTrafficLayer(map, overlaysRef.current.traffic);
      syncRouteLayer(map, routeRef.current);
      syncMeasureLayer(map, measureRef.current);
    });

    map.on('styledata', () => {
      if (map.isStyleLoaded()) {
        applyGradingOnce();
      }
    });

    map.on('click', (e) => {
      if (measureRef.current.active) {
        onAddMeasurePointRef.current([e.lngLat.lng, e.lngLat.lat]);
      }
    });

    const handleUserMapGesture = (e: { originalEvent?: Event }) => {
      if (e.originalEvent) {
        onUserDragMapRef.current?.();
        if (isNavigatingRef.current) {
          onNavCameraFreeRef.current?.();
        }
      }
    };

    map.on('dragstart', handleUserMapGesture);
    map.on('wheel', handleUserMapGesture);
    map.on('touchstart', handleUserMapGesture);
    map.on('rotatestart', handleUserMapGesture);

    map.on('error', (e) => {
      const errMsg = e?.error?.message || '';
      if (
        !fallbackAppliedRef.current &&
        baseTypeRef.current === 'default' &&
        (errMsg.includes('openfreemap') ||
          errMsg.includes('Failed to fetch') ||
          errMsg.includes('AJAXError'))
      ) {
        fallbackAppliedRef.current = true;
        map.setStyle(getFallbackOsmStyleSpec(), { diff: false });
      }
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.resize();
          })
        : null;
    resizeObserver?.observe(container);

    mapRef.current = map;

    return () => {
      resizeObserver?.disconnect();
      userMarkerRef.current?.remove();
      destMarkerRef.current?.remove();
      turnArrowMarkerRef.current?.remove();
      photoMarkersRef.current.forEach((m) => m.remove());
      friendMarkersRef.current.forEach((m) => m.remove());
      alertMarkersRef.current.forEach((m) => m.remove());
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch map base style (or Default Light/Dark vector theme) & enforce zoom limits
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const constraints = getZoomConstraints(mapBaseType);
    map.setMinZoom(constraints.minZoom);
    map.setMaxZoom(constraints.maxZoom);
    if (map.getZoom() > constraints.maxZoom) {
      map.easeTo({ zoom: constraints.maxZoom, duration: 350, essential: true });
    }

    if (styleKeyRef.current === styleKey) return;
    styleKeyRef.current = styleKey;
    isGradingAppliedRef.current = null;
    fallbackAppliedRef.current = false;
    clearMapTextSizeCache(map);
    map.setStyle(getMapStyleSpec(mapBaseType, resolvedTheme), { diff: false });
  }, [styleKey, mapBaseType, resolvedTheme]);

  // Re-apply vector text scale immediately when user switches Standard / Large in Settings
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapBaseType !== 'default' || fallbackAppliedRef.current) return;
    if (!map.isStyleLoaded()) return;
    if (isGradingAppliedRef.current === gradingKey) return;
    isGradingAppliedRef.current = gradingKey;
    tuneMapStyleLayers(map, resolvedTheme === 'dark', uiTextScale);
  }, [uiTextScale, gradingKey, mapBaseType, resolvedTheme]);

  // Toggle Google Traffic Overlay dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.isStyleLoaded()) {
      syncTrafficLayer(map, overlays.traffic);
    } else {
      map.once('style.load', () => syncTrafficLayer(map, overlays.traffic));
    }
  }, [overlays.traffic]);

  // Sync Distance Measure Tool layers & cursor
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = measureState.active ? 'crosshair' : '';
    if (map.isStyleLoaded()) {
      syncMeasureLayer(map, measureState);
    } else {
      map.once('style.load', () => syncMeasureLayer(map, measureState));
    }
  }, [measureState]);

  // Update User GPS marker (pulse radar or 3D navigation arrow)
  // Outer rootEl stays clean without transform/position overrides; innerEl renders visuals
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userMarkerRef.current) {
      const rootEl = document.createElement('div');
      const innerEl = document.createElement('div');
      innerEl.className = 'mapo-user-marker';
      innerEl.innerHTML = `<div class="mapo-user-pulse"></div><div class="mapo-user-dot"></div>`;
      rootEl.appendChild(innerEl);

      userMarkerRef.current = new maplibregl.Marker({ element: rootEl, anchor: 'center' })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([userLocation.lng, userLocation.lat]);
    }

    const innerEl = userMarkerRef.current.getElement().firstElementChild as HTMLElement | null;
    if (innerEl) {
      if (isNavigating) {
        const heading = userLocation.heading ?? 0;
        innerEl.innerHTML = `
          <div class="mapo-user-pulse"></div>
          <div class="mapo-user-nav-arrow" style="transform: rotate(${heading}deg)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L19 21L12 17L5 21L12 2Z" />
            </svg>
          </div>
        `;
      } else {
        innerEl.innerHTML = `<div class="mapo-user-pulse"></div><div class="mapo-user-dot"></div>`;
      }
    }

    if (isNavigating && isNavCameraFollowing) {
      map.easeTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 17.5,
        pitch: 50,
        bearing: userLocation.heading ?? map.getBearing(),
        duration: 450,
      });
    }
  }, [userLocation, isNavigating, isNavCameraFollowing]);

  // Render crisp white turn-direction arrow at upcoming maneuver intersection
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    turnArrowMarkerRef.current?.remove();
    turnArrowMarkerRef.current = null;

    if (!isNavigating || !nextTurnManeuver) return;

    const rootEl = document.createElement('div');
    const innerEl = document.createElement('div');
    innerEl.style.cssText =
      'width:30px;height:30px;border-radius:9999px;background:#0369A1;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(3,105,161,0.55);pointer-events:none;';
    innerEl.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="white" style="transform: rotate(${nextTurnManeuver.heading}deg)" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2L19 19L12 15.5L5 19L12 2Z"/>
      </svg>
    `;
    rootEl.appendChild(innerEl);

    turnArrowMarkerRef.current = new maplibregl.Marker({ element: rootEl, anchor: 'center' })
      .setLngLat([nextTurnManeuver.coords.lng, nextTurnManeuver.coords.lat])
      .addTo(map);
  }, [isNavigating, nextTurnManeuver]);

  // Reset pitch/bearing when exiting Navigation mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!isNavigating && map.getPitch() > 5) {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        zoom: Math.min(map.getZoom(), 14.5),
        duration: 600,
      });
    }
  }, [isNavigating]);

  // Handle explicit camera flyTo / easeTo targets (0ms optimistic instant recenter)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraTarget) return;
    if (cameraTarget.mode === 'ease') {
      map.easeTo({
        center: [cameraTarget.coords.lng, cameraTarget.coords.lat],
        zoom: cameraTarget.zoom ?? map.getZoom(),
        pitch: cameraTarget.pitch ?? map.getPitch(),
        bearing: cameraTarget.bearing ?? map.getBearing(),
        duration: cameraTarget.duration ?? 500,
        essential: true,
      });
    } else {
      map.flyTo({
        center: [cameraTarget.coords.lng, cameraTarget.coords.lat],
        zoom: cameraTarget.zoom ?? 15.2,
        pitch: cameraTarget.pitch ?? 0,
        bearing: cameraTarget.bearing ?? 0,
        duration: cameraTarget.duration ?? 800,
        essential: true,
      });
    }
  }, [cameraTarget]);

  // Draw / update OSRM route & destination marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const apply = () => {
      syncRouteLayer(map, route);
    };

    if (map.isStyleLoaded()) {
      apply();
    } else {
      map.once('style.load', apply);
    }

    destMarkerRef.current?.remove();
    destMarkerRef.current = null;

    if (route && route.coordinates.length > 0) {
      const rootEl = document.createElement('div');
      const innerEl = document.createElement('div');
      innerEl.className = 'flex flex-col items-center';
      innerEl.innerHTML = `
        <div style="background:#FF5A36;color:white;font-size:11px;font-weight:700;padding:3px 9px;border-radius:9999px;box-shadow:0 4px 12px rgba(255,90,54,0.45);margin-bottom:4px;white-space:nowrap;max-width:160px;overflow:hidden;text-overflow:ellipsis;">
          ${route.destinationName}
        </div>
        <div style="width:18px;height:18px;border-radius:9999px;background:#FF5A36;border:3px solid white;box-shadow:0 4px 12px rgba(15,23,42,0.4);"></div>
      `;
      rootEl.appendChild(innerEl);
      destMarkerRef.current = new maplibregl.Marker({ element: rootEl, anchor: 'bottom' })
        .setLngLat([route.destinationCoords.lng, route.destinationCoords.lat])
        .addTo(map);

      if (!isNavigating) {
        const bounds = new maplibregl.LngLatBounds();
        route.coordinates.forEach(([lng, lat]) => bounds.extend([lng, lat]));
        map.fitBounds(bounds, {
          padding: { top: 120, bottom: 250, left: 48, right: 48 },
          maxZoom: 15.8,
          duration: 850,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  // Render Locket-style Instant Photo Check-In Markers (controlled by overlays.photoPins)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    photoMarkersRef.current.forEach((m) => m.remove());
    photoMarkersRef.current = [];

    if (!overlays.photoPins) return;

    photos.forEach((photo) => {
      const mood = MOOD_META[photo.mood];
      const rootEl = document.createElement('div');
      const innerEl = document.createElement('div');
      innerEl.className = 'mapo-photo-pin';
      innerEl.setAttribute('aria-label', `${photo.userName} check-in tại ${photo.locationName}`);

      const frame = document.createElement('div');
      frame.className = 'mapo-photo-frame';

      const img = document.createElement('img');
      img.src = photo.imageDataUrl;
      img.alt = photo.locationName;
      img.loading = 'lazy';
      img.onerror = () => {
        img.src = FALLBACK_PHOTO_URLS.saigonSunset;
      };
      frame.appendChild(img);

      const badge = document.createElement('div');
      badge.className = 'mapo-photo-mood';
      if (photo.mediaType === 'video') {
        badge.style.backgroundColor = '#FF5A36';
        badge.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg"><path d="M8 5v14l11-7z"/></svg>`;
      } else {
        badge.style.backgroundColor = mood.color;
        badge.textContent = mood.emoji;
      }

      const tip = document.createElement('div');
      tip.className = 'mapo-photo-tip';

      innerEl.appendChild(badge);
      innerEl.appendChild(frame);
      innerEl.appendChild(tip);

      innerEl.addEventListener('click', (e) => {
        if (measureRef.current.active) return;
        e.stopPropagation();
        onSelectPhoto(photo);
      });

      rootEl.appendChild(innerEl);

      const marker = new maplibregl.Marker({ element: rootEl, anchor: 'bottom' })
        .setLngLat([photo.coords.lng, photo.coords.lat])
        .addTo(map);
      photoMarkersRef.current.push(marker);
    });
  }, [photos, overlays.photoPins, onSelectPhoto]);

  // Render Friend Radar Markers (controlled by overlays.friendRadar)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    friendMarkersRef.current.forEach((m) => m.remove());
    friendMarkersRef.current = [];

    if (!overlays.friendRadar) return;

    friends.forEach((friend) => {
      const rootEl = document.createElement('div');
      const innerEl = document.createElement('div');
      innerEl.className = 'mapo-friend-pin';

      const bubble = document.createElement('div');
      bubble.className = 'mapo-friend-bubble';
      bubble.textContent = `${friend.name} • ${friend.statusText}`;

      const avatarWrap = document.createElement('div');
      avatarWrap.className = `mapo-friend-avatar-wrap ${friend.isMoving ? 'is-moving' : ''}`;

      const img = document.createElement('img');
      img.src = friend.avatar;
      img.alt = friend.name;
      avatarWrap.appendChild(img);

      innerEl.appendChild(bubble);
      innerEl.appendChild(avatarWrap);

      innerEl.addEventListener('click', (e) => {
        if (measureRef.current.active) return;
        e.stopPropagation();
        onSelectFriend(friend);
      });

      rootEl.appendChild(innerEl);

      const marker = new maplibregl.Marker({ element: rootEl, anchor: 'bottom' })
        .setLngLat([friend.coords.lng, friend.coords.lat])
        .addTo(map);
      friendMarkersRef.current.push(marker);
    });
  }, [friends, overlays.friendRadar, onSelectFriend]);

  // Render Road Alert & Scenic Spot Markers (controlled by overlays.scenicAlerts)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    alertMarkersRef.current.forEach((m) => m.remove());
    alertMarkersRef.current = [];

    if (!overlays.scenicAlerts) return;

    alerts.forEach((alert) => {
      const rootEl = document.createElement('div');
      const innerEl = document.createElement('div');
      innerEl.className = 'mapo-alert-pin';
      if (alert.type === 'scenic_spot') {
        innerEl.style.backgroundColor = '#FACC15';
        innerEl.textContent = '🌅';
      } else if (alert.type === 'camera') {
        innerEl.style.backgroundColor = '#FF5A36';
        innerEl.textContent = '📸';
      } else {
        innerEl.style.backgroundColor = '#F97316';
        innerEl.textContent = '🚦';
      }
      innerEl.title = alert.title;

      innerEl.addEventListener('click', (e) => {
        if (measureRef.current.active) return;
        e.stopPropagation();
        onSelectAlert(alert);
      });

      rootEl.appendChild(innerEl);

      const marker = new maplibregl.Marker({ element: rootEl, anchor: 'center' })
        .setLngLat([alert.coords.lng, alert.coords.lat])
        .addTo(map);
      alertMarkersRef.current.push(marker);
    });
  }, [alerts, overlays.scenicAlerts, onSelectAlert]);

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 w-full h-full z-0 ${
        mapBaseType === 'satellite' ? 'mapo-satellite-enhance' : ''
      }`}
      aria-label="Bản đồ du lịch Mapo"
    />
  );
};
