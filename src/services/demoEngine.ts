import { DEMO_FRIEND_CHECKIN } from '../data/mockSocialData';
import type { GeoPoint, PhotoCheckIn, RoadAlert, RouteData } from '../types/mapo';
import { calculateBearing, fetchRoute } from './mapService';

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

function densifyPolyline(coords: [number, number][], segmentsPerEdge = 12): [number, number][] {
  if (coords.length < 2) return coords;
  const result: [number, number][] = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const [lng1, lat1] = coords[i];
    const [lng2, lat2] = coords[i + 1];
    for (let s = 0; s < segmentsPerEdge; s++) {
      const t = s / segmentsPerEdge;
      result.push([lng1 + (lng2 - lng1) * t, lat1 + (lat2 - lat1) * t]);
    }
  }
  result.push(coords[coords.length - 1]);
  return result;
}

export function playSoftAlertChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
  onRouteReady: (route: RouteData) => void;
  onPositionUpdate: (pos: GeoPoint, speedKmh: number, progress: number) => void;
  onFriendCheckIn: (photo: PhotoCheckIn) => void;
  onAlertTriggered: (alert: RoadAlert) => void;
  onCompleted: () => void;
}

export class DemoEngine {
  private moveIntervalId: number | null = null;
  private friendTimeoutId: number | null = null;
  private alertTimeoutId: number | null = null;
  private running = false;

  async start(callbacks: DemoEngineCallbacks): Promise<void> {
    this.stop();
    this.running = true;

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

    callbacks.onRouteReady(route);

    const smoothPath = densifyPolyline(route.coordinates, 10);
    let idx = 0;
    const total = smoothPath.length;

    // Emit initial point
    const first = smoothPath[0];
    const second = smoothPath[Math.min(1, total - 1)];
    const initialHeading = calculateBearing(
      { lat: first[1], lng: first[0] },
      { lat: second[1], lng: second[0] }
    );
    callbacks.onPositionUpdate(
      { lat: first[1], lng: first[0], heading: initialHeading, speed: 38 },
      38,
      0
    );

    // Move marker smoothly along OSRM route
    this.moveIntervalId = window.setInterval(() => {
      if (!this.running) return;
      idx += 1;
      if (idx >= total) {
        this.stop();
        callbacks.onCompleted();
        return;
      }

      const prev = smoothPath[idx - 1];
      const curr = smoothPath[idx];
      const heading = calculateBearing(
        { lat: prev[1], lng: prev[0] },
        { lat: curr[1], lng: curr[0] }
      );

      // Realistic speed curve between 35 and 52 km/h
      const wave = Math.sin(idx * 0.22) * 6 + Math.cos(idx * 0.09) * 2.5;
      const speedKmh = Math.round(Math.min(52, Math.max(35, 43.5 + wave)));
      const progress = idx / (total - 1);

      callbacks.onPositionUpdate(
        {
          lat: curr[1],
          lng: curr[0],
          heading,
          speed: speedKmh,
        },
        speedKmh,
        progress
      );
    }, 180);

    // At 4 seconds: Friend posts a new check-in photo nearby
    this.friendTimeoutId = window.setTimeout(() => {
      if (!this.running) return;
      playSoftAlertChime();
      callbacks.onFriendCheckIn({
        ...DEMO_FRIEND_CHECKIN,
        id: `photo-demo-${Date.now()}`,
        timestamp: Date.now(),
      });
    }, 4000);

    // At 8 seconds: Sunset scenic spot alert 200m ahead
    this.alertTimeoutId = window.setTimeout(() => {
      if (!this.running) return;
      playSoftAlertChime();
      callbacks.onAlertTriggered({
        id: `alert-demo-sunset-${Date.now()}`,
        type: 'scenic_spot',
        title: 'Phía trước 200m có góc ngắm hoàng hôn đẹp',
        description: 'Góc nhìn toàn cảnh sông Sài Gòn & Cầu Ba Son cực đẹp để check-in nhanh!',
        coords: { lat: 10.7826, lng: 106.7112 },
      });
    }, 8000);
  }

  stop(): void {
    this.running = false;
    if (this.moveIntervalId !== null) {
      clearInterval(this.moveIntervalId);
      this.moveIntervalId = null;
    }
    if (this.friendTimeoutId !== null) {
      clearTimeout(this.friendTimeoutId);
      this.friendTimeoutId = null;
    }
    if (this.alertTimeoutId !== null) {
      clearTimeout(this.alertTimeoutId);
      this.alertTimeoutId = null;
    }
  }
}
