import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type { GeoPoint, UserLocationState } from '../types/mapo';
import { DEFAULT_CENTER } from './mapService';

export const LAST_LOCATION_STORAGE_KEY = 'mapo_last_known_location';

interface CachedLocationPayload {
  lat: number;
  lng: number;
  accuracy?: number;
  updatedAt?: number;
}

export function loadCachedLocation(): UserLocationState {
  try {
    const raw = localStorage.getItem(LAST_LOCATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachedLocationPayload;
      if (
        typeof parsed.lat === 'number' &&
        typeof parsed.lng === 'number' &&
        Number.isFinite(parsed.lat) &&
        Number.isFinite(parsed.lng) &&
        Math.abs(parsed.lat) <= 90 &&
        Math.abs(parsed.lng) <= 180
      ) {
        return {
          coords: { lat: parsed.lat, lng: parsed.lng },
          accuracy: typeof parsed.accuracy === 'number' ? parsed.accuracy : 30,
          status: 'idle',
          isCentered: true,
          updatedAt: parsed.updatedAt ?? Date.now(),
        };
      }
    }
  } catch {
    // Fall back to default center cleanly
  }

  return {
    coords: { ...DEFAULT_CENTER },
    accuracy: 100,
    status: 'idle',
    isCentered: true,
    updatedAt: Date.now(),
  };
}

export function saveCachedLocation(coords: GeoPoint, accuracy = 20): void {
  try {
    const payload: CachedLocationPayload = {
      lat: coords.lat,
      lng: coords.lng,
      accuracy,
      updatedAt: Date.now(),
    };
    localStorage.setItem(LAST_LOCATION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export interface LocationFix {
  coords: GeoPoint;
  accuracy: number;
  updatedAt: number;
}

function normalizePosition(
  latitude: number,
  longitude: number,
  accuracy?: number | null,
  heading?: number | null,
  speedMs?: number | null
): LocationFix {
  const coords: GeoPoint = {
    lat: latitude,
    lng: longitude,
    heading: heading != null && Number.isFinite(heading) ? heading : undefined,
    speed: speedMs != null && Number.isFinite(speedMs) ? Math.max(0, speedMs * 3.6) : 0,
  };
  const acc = accuracy != null && Number.isFinite(accuracy) ? accuracy : 25;
  saveCachedLocation(coords, acc);
  return {
    coords,
    accuracy: acc,
    updatedAt: Date.now(),
  };
}

/**
 * Starts continuous background GPS tracking on both Android (Capacitor) and Web.
 * Returns a clean stop/cleanup function to call on unmount.
 */
export function startBackgroundLocationWatch(
  onFix: (fix: LocationFix) => void,
  onError?: () => void
): () => void {
  let cancelled = false;
  let nativeWatchId: string | null = null;
  let webWatchId: number | null = null;

  if (Capacitor.isNativePlatform()) {
    (async () => {
      try {
        const perm = await Geolocation.requestPermissions();
        if (cancelled) return;
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          onError?.();
          return;
        }
        const id = await Geolocation.watchPosition(
          {
            enableHighAccuracy: true,
            maximumAge: 15000,
            timeout: 8000,
          },
          (position, err) => {
            if (cancelled) return;
            if (err || !position) {
              onError?.();
              return;
            }
            onFix(
              normalizePosition(
                position.coords.latitude,
                position.coords.longitude,
                position.coords.accuracy,
                position.coords.heading,
                position.coords.speed
              )
            );
          }
        );
        if (cancelled) {
          Geolocation.clearWatch({ id }).catch(() => undefined);
        } else {
          nativeWatchId = id;
        }
      } catch {
        if (!cancelled) onError?.();
      }
    })();
  } else if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    webWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (cancelled) return;
        onFix(
          normalizePosition(
            pos.coords.latitude,
            pos.coords.longitude,
            pos.coords.accuracy,
            pos.coords.heading,
            pos.coords.speed
          )
        );
      },
      () => {
        if (!cancelled) onError?.();
      },
      {
        enableHighAccuracy: true,
        maximumAge: 15000,
        timeout: 8000,
      }
    );
  }

  return () => {
    cancelled = true;
    if (nativeWatchId !== null) {
      Geolocation.clearWatch({ id: nativeWatchId }).catch(() => undefined);
      nativeWatchId = null;
    }
    if (webWatchId !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(webWatchId);
      webWatchId = null;
    }
  };
}

/**
 * Fast background GPS refinement: tries high-accuracy first (with 5s cache),
 * then falls back smoothly to network/low-accuracy on laptops without GPS chips.
 */
export async function getFastRefinedPosition(): Promise<LocationFix | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 6000,
      });
      return normalizePosition(
        pos.coords.latitude,
        pos.coords.longitude,
        pos.coords.accuracy,
        pos.coords.heading,
        pos.coords.speed
      );
    } catch {
      try {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          maximumAge: 30000,
          timeout: 4000,
        });
        return normalizePosition(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
          pos.coords.heading,
          pos.coords.speed
        );
      } catch {
        return null;
      }
    }
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return null;
  }

  const requestWebPos = (opts: PositionOptions) =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, opts);
    });

  try {
    const pos = await requestWebPos({
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 6000,
    });
    return normalizePosition(
      pos.coords.latitude,
      pos.coords.longitude,
      pos.coords.accuracy,
      pos.coords.heading,
      pos.coords.speed
    );
  } catch {
    try {
      const pos = await requestWebPos({
        enableHighAccuracy: false,
        maximumAge: 30000,
        timeout: 4000,
      });
      return normalizePosition(
        pos.coords.latitude,
        pos.coords.longitude,
        pos.coords.accuracy,
        pos.coords.heading,
        pos.coords.speed
      );
    } catch {
      return null;
    }
  }
}
