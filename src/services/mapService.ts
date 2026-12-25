import type { StyleSpecification } from 'maplibre-gl';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type {
  DistanceUnit,
  GeoPoint,
  MapBaseType,
  RouteData,
  RouteStep,
  SearchPlaceResult,
} from '../types/mapo';

export const DEFAULT_CENTER: GeoPoint = {
  lat: 10.7769,
  lng: 106.7009,
};

export const GOOGLE_TRAFFIC_TILES = [
  'https://mt0.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&x={x}&y={y}&z={z}',
  'https://mt1.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&x={x}&y={y}&z={z}',
  'https://mt2.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&x={x}&y={y}&z={z}',
  'https://mt3.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&x={x}&y={y}&z={z}',
];

export function getMapStyleSpec(
  baseType: MapBaseType,
  resolvedTheme: 'light' | 'dark'
): string | StyleSpecification {
  if (baseType === 'satellite') {
    return {
      version: 8,
      name: 'Mapo Satellite Hybrid',
      sources: {
        googleSatellite: {
          type: 'raster',
          tiles: [
            'https://mt0.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}',
            'https://mt1.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}',
            'https://mt2.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}',
            'https://mt3.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}',
          ],
          tileSize: 256,
          maxzoom: 20,
          attribution: '© Google Hybrid Satellite',
        },
      },
      layers: [
        {
          id: 'google-satellite-layer',
          type: 'raster',
          source: 'googleSatellite',
          minzoom: 0,
          maxzoom: 20,
        },
      ],
    };
  }

  if (baseType === 'terrain') {
    return {
      version: 8,
      name: 'Mapo Terrain',
      sources: {
        googleTerrain: {
          type: 'raster',
          tiles: [
            'https://mt0.google.com/vt/lyrs=p&hl=vi&x={x}&y={y}&z={z}',
            'https://mt1.google.com/vt/lyrs=p&hl=vi&x={x}&y={y}&z={z}',
            'https://mt2.google.com/vt/lyrs=p&hl=vi&x={x}&y={y}&z={z}',
            'https://mt3.google.com/vt/lyrs=p&hl=vi&x={x}&y={y}&z={z}',
          ],
          tileSize: 256,
          maxzoom: 20,
          attribution: '© Google Terrain',
        },
      },
      layers: [
        {
          id: 'google-terrain-layer',
          type: 'raster',
          source: 'googleTerrain',
          minzoom: 0,
          maxzoom: 20,
        },
      ],
    };
  }

  // Default Vector Style (OpenFreeMap Bright / Fiord)
  return resolvedTheme === 'dark'
    ? 'https://tiles.openfreemap.org/styles/fiord'
    : 'https://tiles.openfreemap.org/styles/bright';
}

export function getFallbackOsmStyleSpec(): StyleSpecification {
  return {
    version: 8,
    name: 'OpenStreetMap Fallback',
    sources: {
      osmRaster: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [
      {
        id: 'osm-raster-layer',
        type: 'raster',
        source: 'osmRaster',
        minzoom: 0,
        maxzoom: 19,
      },
    ],
  };
}

export function calculateHaversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

export function calculatePolylineDistanceMeters(points: [number, number][]): number {
  if (points.length < 2) return 0;
  let totalKm = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [lng1, lat1] = points[i];
    const [lng2, lat2] = points[i + 1];
    totalKm += calculateHaversineKm({ lat: lat1, lng: lng1 }, { lat: lat2, lng: lng2 });
  }
  return totalKm * 1000;
}

export function calculateBearing(a: GeoPoint, b: GeoPoint): number {
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

export function formatDistance(meters: number, unit: DistanceUnit = 'metric'): string {
  if (unit === 'imperial') {
    const feet = meters * 3.28084;
    if (feet < 1000) {
      return `${Math.max(10, Math.round(feet))} ft`;
    }
    const miles = meters / 1609.344;
    return miles >= 10 ? `${miles.toFixed(1)} mi` : `${miles.toFixed(2)} mi`;
  }

  if (meters < 1000) {
    return `${Math.max(1, Math.round(meters))} m`;
  }
  const km = meters / 1000;
  return km >= 10 ? `${km.toFixed(1)} km` : `${km.toFixed(2)} km`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) {
    return `${mins} phút`;
  }
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours} giờ ${rem} phút` : `${hours} giờ`;
}

export async function getCurrentPosition(): Promise<{ coords: GeoPoint; isFallback: boolean }> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await Geolocation.requestPermissions();
      if (perm.location === 'granted' || perm.coarseLocation === 'granted') {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 8000,
        });
        return {
          coords: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            heading: pos.coords.heading ?? undefined,
            speed: pos.coords.speed != null ? Math.max(0, pos.coords.speed * 3.6) : 0,
          },
          isFallback: false,
        };
      }
    } else if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 7000,
          maximumAge: 15000,
        });
      });
      return {
        coords: {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading ?? undefined,
          speed: pos.coords.speed != null ? Math.max(0, pos.coords.speed * 3.6) : 0,
        },
        isFallback: false,
      };
    }
  } catch {
    // Fall back to Ho Chi Minh City center smoothly
  }

  return { coords: { ...DEFAULT_CENTER }, isFallback: true };
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id?: number;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
    osm_value?: string;
  };
}

export async function searchPlaces(
  query: string,
  near: GeoPoint = DEFAULT_CENTER,
  signal?: AbortSignal
): Promise<SearchPlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&lat=${near.lat}&lon=${near.lng}&limit=6`;

  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('Photon API error');
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const features = data.features ?? [];

    return features.map((f, idx) => {
      const p = f.properties;
      const [lng, lat] = f.geometry.coordinates;
      const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || 'Địa điểm';
      const addressParts = [p.street, p.district, p.city || p.state, p.country].filter(Boolean);
      const uniqueAddress = Array.from(new Set(addressParts)).join(', ');
      return {
        id: `photon-${p.osm_id ?? idx}-${lat.toFixed(4)}`,
        name,
        address: uniqueAddress || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        coords: { lat, lng },
        category: p.osm_value,
      };
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') return [];
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(trimmed)}&limit=6&accept-language=vi`;
      const res = await fetch(nomUrl, { signal });
      if (!res.ok) return [];
      const items = (await res.json()) as Array<{
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
        type?: string;
      }>;
      return items.map((item) => {
        const parts = item.display_name.split(',').map((s) => s.trim());
        return {
          id: `nom-${item.place_id}`,
          name: parts[0] || item.display_name,
          address: parts.slice(1, 4).join(', ') || item.display_name,
          coords: { lat: parseFloat(item.lat), lng: parseFloat(item.lon) },
          category: item.type,
        };
      });
    } catch {
      return [];
    }
  }
}

export async function reverseGeocode(coords: GeoPoint): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&zoom=17&accept-language=vi`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: {
        tourism?: string;
        amenity?: string;
        road?: string;
        suburb?: string;
        quarter?: string;
        city_district?: string;
        city?: string;
        town?: string;
        state?: string;
      };
    };

    const addr = data.address;
    if (addr) {
      const primary = addr.tourism || addr.amenity || data.name || addr.road || addr.quarter;
      const area = addr.city_district || addr.suburb || addr.city || addr.town || addr.state;
      const pieces = [primary, area].filter(Boolean);
      if (pieces.length > 0) {
        return Array.from(new Set(pieces)).join(', ');
      }
    }

    if (data.display_name) {
      return data.display_name.split(',').slice(0, 2).join(', ').trim();
    }
  } catch {
    // fallback below
  }
  return `${coords.lat.toFixed(4)}°N, ${coords.lng.toFixed(4)}°E`;
}

function buildVietnameseInstruction(type: string, modifier: string | undefined, roadName: string): string {
  const street = roadName ? ` vào ${roadName}` : '';
  const onStreet = roadName ? ` theo ${roadName}` : '';

  switch (type) {
    case 'depart':
      return `Xuất phát${onStreet}`;
    case 'arrive':
      return 'Bạn đã đến điểm đến';
    case 'roundabout':
    case 'rotary':
      return `Vào vòng xuyến và đi ra${street}`;
    case 'merge':
      return `Nhập làn${street}`;
    case 'fork':
      return modifier?.includes('left') ? `Đi theo nhánh trái${street}` : `Đi theo nhánh phải${street}`;
    case 'turn':
    case 'end of road':
    case 'new name':
    case 'continue': {
      switch (modifier) {
        case 'left':
          return `Rẽ trái${street}`;
        case 'slight left':
          return `Chếch sang trái${street}`;
        case 'sharp left':
          return `Rẽ ngoặt trái${street}`;
        case 'right':
          return `Rẽ phải${street}`;
        case 'slight right':
          return `Chếch sang phải${street}`;
        case 'sharp right':
          return `Rẽ ngoặt phải${street}`;
        case 'uturn':
          return `Quay đầu xe${street}`;
        default:
          return `Đi thẳng${onStreet}`;
      }
    }
    default:
      return `Tiếp tục đi thẳng${onStreet}`;
  }
}

interface OsrmResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: {
      coordinates: [number, number][];
    };
    legs: Array<{
      steps: Array<{
        distance: number;
        name: string;
        maneuver: {
          type: string;
          modifier?: string;
          location: [number, number];
        };
      }>;
    }>;
  }>;
}

export async function fetchRoute(
  start: GeoPoint,
  end: GeoPoint,
  destinationName: string
): Promise<RouteData> {
  const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson&steps=true`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM API error');
    const data = (await res.json()) as OsrmResponse;

    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      throw new Error('Không tìm thấy tuyến đường phù hợp');
    }

    const route = data.routes[0];
    const steps: RouteStep[] = [];

    for (const leg of route.legs) {
      for (const s of leg.steps) {
        steps.push({
          instruction: buildVietnameseInstruction(s.maneuver.type, s.maneuver.modifier, s.name),
          distance: s.distance,
          name: s.name || 'Đường hiện tại',
          maneuverType: s.maneuver.type,
          maneuverModifier: s.maneuver.modifier,
          coords: {
            lng: s.maneuver.location[0],
            lat: s.maneuver.location[1],
          },
        });
      }
    }

    return {
      coordinates: route.geometry.coordinates,
      distanceMeters: route.distance,
      durationSeconds: route.duration,
      steps,
      destinationName,
      destinationCoords: end,
    };
  } catch {
    const distKm = calculateHaversineKm(start, end);
    const stepsCount = 24;
    const coords: [number, number][] = [];
    for (let i = 0; i <= stepsCount; i++) {
      const t = i / stepsCount;
      coords.push([
        start.lng + (end.lng - start.lng) * t,
        start.lat + (end.lat - start.lat) * t,
      ]);
    }
    const distanceMeters = Math.max(150, distKm * 1000 * 1.25);
    const durationSeconds = (distanceMeters / 1000 / 32) * 3600;
    return {
      coordinates: coords,
      distanceMeters,
      durationSeconds,
      steps: [
        {
          instruction: `Di chuyển theo hướng về ${destinationName}`,
          distance: distanceMeters,
          name: destinationName,
          maneuverType: 'depart',
          coords: start,
        },
        {
          instruction: `Bạn đã đến ${destinationName}`,
          distance: 0,
          name: destinationName,
          maneuverType: 'arrive',
          coords: end,
        },
      ],
      destinationName,
      destinationCoords: end,
    };
  }
}
