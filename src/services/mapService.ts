import type maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type {
  DistanceUnit,
  GeoPoint,
  HighDpiTileConfig,
  MapBaseType,
  MapColorPaletteConfig,
  MapLabelScaleConfig,
  MapZoomConstraints,
  RouteData,
  RouteStep,
  RouteStepDetail,
  SearchPlaceResult,
  UiTextScaleMode,
} from '../types/mapo';

export const DEFAULT_CENTER: GeoPoint = {
  lat: 10.7769,
  lng: 106.7009,
};

export const HIGH_DPI_TILE_CONFIG: HighDpiTileConfig = {
  tileSize: 512,
  scale: 2,
  maxzoom: 19,
};

export function getMapLabelScaleConfig(mode: UiTextScaleMode = 'standard'): MapLabelScaleConfig {
  return mode === 'large'
    ? {
        rasterTileSize: 512,
        roadLabelMultiplier: 1.45,
        poiLabelMultiplier: 1.4,
      }
    : {
        rasterTileSize: 512,
        roadLabelMultiplier: 1.28,
        poiLabelMultiplier: 1.22,
      };
}

export function getZoomConstraints(_baseType: MapBaseType): MapZoomConstraints {
  return {
    minZoom: 2,
    maxZoom: 19,
    tileMaxZoom: HIGH_DPI_TILE_CONFIG.maxzoom,
  };
}

export const GOOGLE_TRAFFIC_TILES = [
  'https://mt0.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&scale=2&x={x}&y={y}&z={z}',
  'https://mt1.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&scale=2&x={x}&y={y}&z={z}',
  'https://mt2.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&scale=2&x={x}&y={y}&z={z}',
  'https://mt3.google.com/vt/lyrs=h@159000000,traffic|seconds_into_week:-1&hl=vi&scale=2&x={x}&y={y}&z={z}',
];

export function getMapStyleSpec(
  baseType: MapBaseType,
  resolvedTheme: 'light' | 'dark'
): string | StyleSpecification {
  if (baseType === 'satellite') {
    return {
      version: 8,
      name: 'Mapo Satellite Hybrid Retina',
      sources: {
        googleSatellite: {
          type: 'raster',
          tiles: [
            'https://mt0.google.com/vt/lyrs=y&hl=vi&scale=2&x={x}&y={y}&z={z}',
            'https://mt1.google.com/vt/lyrs=y&hl=vi&scale=2&x={x}&y={y}&z={z}',
            'https://mt2.google.com/vt/lyrs=y&hl=vi&scale=2&x={x}&y={y}&z={z}',
            'https://mt3.google.com/vt/lyrs=y&hl=vi&scale=2&x={x}&y={y}&z={z}',
          ],
          tileSize: HIGH_DPI_TILE_CONFIG.tileSize,
          maxzoom: HIGH_DPI_TILE_CONFIG.maxzoom,
          attribution: '© Google Hybrid Satellite',
        },
      },
      layers: [
        {
          id: 'google-satellite-layer',
          type: 'raster',
          source: 'googleSatellite',
          minzoom: 0,
          maxzoom: 22,
        },
      ],
    };
  }

  if (baseType === 'terrain') {
    return {
      version: 8,
      name: 'Mapo Terrain Retina',
      sources: {
        googleTerrain: {
          type: 'raster',
          tiles: [
            'https://mt0.google.com/vt/lyrs=p&hl=vi&scale=2&x={x}&y={y}&z={z}',
            'https://mt1.google.com/vt/lyrs=p&hl=vi&scale=2&x={x}&y={y}&z={z}',
            'https://mt2.google.com/vt/lyrs=p&hl=vi&scale=2&x={x}&y={y}&z={z}',
            'https://mt3.google.com/vt/lyrs=p&hl=vi&scale=2&x={x}&y={y}&z={z}',
          ],
          tileSize: HIGH_DPI_TILE_CONFIG.tileSize,
          maxzoom: HIGH_DPI_TILE_CONFIG.maxzoom,
          attribution: '© Google Terrain',
        },
      },
      layers: [
        {
          id: 'google-terrain-layer',
          type: 'raster',
          source: 'googleTerrain',
          minzoom: 0,
          maxzoom: 22,
        },
      ],
    };
  }

  // Default Vector Style (OpenFreeMap Liberty for Light, Dark for Dark — graded by tuneMapStyleLayers)
  return resolvedTheme === 'dark'
    ? 'https://tiles.openfreemap.org/styles/dark'
    : 'https://tiles.openfreemap.org/styles/liberty';
}

export const LIGHT_MAP_PALETTE: MapColorPaletteConfig = {
  background: '#F1F3F4',
  parkFill: '#CEEAD6',
  waterFill: '#AADAFF',
  buildingFill: '#E8EAED',
  roadMinor: '#FFFFFF',
  roadMajor: '#F8FAFC',
  roadHighway: '#FEF3C7',
  roadCasing: '#CBD5E1',
  labelPrimary: '#3C4043',
  labelSecondary: '#5F6368',
  labelHalo: '#FFFFFF',
};

export const DARK_MAP_PALETTE: MapColorPaletteConfig = {
  background: '#172033',
  parkFill: '#16332E',
  waterFill: '#0F2942',
  buildingFill: '#1E293B',
  roadMinor: '#2B384E',
  roadMajor: '#3B4D6B',
  roadHighway: '#475E82',
  roadCasing: '#1E293B',
  labelPrimary: '#F1F5F9',
  labelSecondary: '#CBD5E1',
  labelHalo: '#0F172A',
};

function safeSetPaint(
  map: maplibregl.Map,
  layerId: string,
  prop: string,
  value: unknown
): void {
  try {
    map.setPaintProperty(layerId, prop, value);
  } catch {
    // Ignore properties not supported on a specific layer
  }
}

// Cache original symbol text-size per map instance so toggling standard <-> large never compounds
const originalTextSizeCache = new WeakMap<maplibregl.Map, Map<string, unknown>>();

function boostVectorTextSize(
  map: maplibregl.Map,
  layerId: string,
  isRoad: boolean,
  scaleConfig: MapLabelScaleConfig
): void {
  let cache = originalTextSizeCache.get(map);
  if (!cache) {
    cache = new Map<string, unknown>();
    originalTextSizeCache.set(map, cache);
  }

  let baseSize: unknown;
  if (cache.has(layerId)) {
    baseSize = cache.get(layerId);
  } else {
    try {
      baseSize = map.getLayoutProperty(layerId, 'text-size');
      cache.set(layerId, baseSize);
    } catch {
      return;
    }
  }

  const multiplier = isRoad ? scaleConfig.roadLabelMultiplier : scaleConfig.poiLabelMultiplier;
  const minPx = isRoad ? 12.5 : 12;

  try {
    if (typeof baseSize === 'number') {
      map.setLayoutProperty(layerId, 'text-size', Math.max(minPx, Math.round(baseSize * multiplier * 10) / 10));
    } else if (Array.isArray(baseSize)) {
      map.setLayoutProperty(layerId, 'text-size', ['max', minPx, ['*', ['to-number', baseSize, 12], multiplier]]);
    } else if (baseSize && typeof baseSize === 'object' && 'stops' in (baseSize as Record<string, unknown>)) {
      const legacy = baseSize as { base?: number; stops: Array<[number, number]> };
      const scaledStops = legacy.stops.map(([z, sz]) => [
        z,
        Math.max(minPx, Math.round(sz * multiplier * 10) / 10),
      ]);
      map.setLayoutProperty(layerId, 'text-size', { ...legacy, stops: scaledStops });
    } else {
      map.setLayoutProperty(layerId, 'text-size', Math.max(minPx, Math.round(12 * multiplier)));
    }
  } catch {
    // Ignore layers without text-size support
  }
}

export function clearMapTextSizeCache(map: maplibregl.Map): void {
  originalTextSizeCache.delete(map);
}

/**
 * Real-time Google Maps-calibrated color grading & typography scaling for OpenFreeMap vector layers.
 */
export function tuneMapStyleLayers(
  map: maplibregl.Map,
  isDark: boolean,
  textScaleMode: UiTextScaleMode = 'standard'
): boolean {
  const style = map.getStyle();
  if (!style || !Array.isArray(style.layers) || style.layers.length === 0) {
    return false;
  }

  const palette = isDark ? DARK_MAP_PALETTE : LIGHT_MAP_PALETTE;
  const labelScale = getMapLabelScaleConfig(textScaleMode);

  for (const layer of style.layers) {
    const id = layer.id.toLowerCase();

    // Never touch Mapo custom overlays (OSRM route, measure tool, traffic)
    if (id.startsWith('mapo-')) continue;

    if (layer.type === 'background') {
      safeSetPaint(map, layer.id, 'background-color', palette.background);
      continue;
    }

    if (layer.type === 'fill') {
      if (id.includes('water') || id.includes('ocean') || id.includes('lake') || id.includes('river')) {
        safeSetPaint(map, layer.id, 'fill-color', palette.waterFill);
      } else if (
        id.includes('park') ||
        id.includes('grass') ||
        id.includes('wood') ||
        id.includes('forest') ||
        id.includes('green') ||
        id.includes('garden') ||
        id.includes('meadow') ||
        id.includes('wetland')
      ) {
        safeSetPaint(map, layer.id, 'fill-color', palette.parkFill);
      } else if (id.includes('building')) {
        safeSetPaint(map, layer.id, 'fill-color', palette.buildingFill);
        safeSetPaint(map, layer.id, 'fill-opacity', isDark ? 0.85 : 0.75);
      } else if (
        id.includes('landcover') ||
        id.includes('landuse') ||
        id.includes('residential') ||
        id.includes('commercial') ||
        id.includes('industrial') ||
        id.includes('suburb') ||
        id.includes('sand') ||
        id.includes('glacier') ||
        id.includes('aerodrome')
      ) {
        safeSetPaint(map, layer.id, 'fill-color', palette.background);
      }
      continue;
    }

    if (layer.type === 'fill-extrusion' && id.includes('building')) {
      safeSetPaint(map, layer.id, 'fill-extrusion-color', palette.buildingFill);
      safeSetPaint(map, layer.id, 'fill-extrusion-opacity', isDark ? 0.82 : 0.75);
      continue;
    }

    if (layer.type === 'line') {
      if (id.includes('waterway') || id.includes('river') || id.includes('canal') || id.includes('stream')) {
        safeSetPaint(map, layer.id, 'line-color', palette.waterFill);
        continue;
      }

      const isRoadLayer =
        id.includes('road') ||
        id.includes('highway') ||
        id.includes('motorway') ||
        id.includes('trunk') ||
        id.includes('primary') ||
        id.includes('secondary') ||
        id.includes('tertiary') ||
        id.includes('street') ||
        id.includes('minor') ||
        id.includes('service') ||
        id.includes('bridge') ||
        id.includes('tunnel') ||
        id.includes('link');

      if (!isRoadLayer) continue;

      const isCasing = id.includes('casing') || id.includes('outline');
      const isHighway = id.includes('motorway') || id.includes('trunk');
      const isMajor = id.includes('primary') || id.includes('secondary') || id.includes('tertiary');

      if (isCasing) {
        if (isHighway) {
          safeSetPaint(map, layer.id, 'line-color', isDark ? '#1E293B' : '#FCD34D');
        } else if (isMajor) {
          safeSetPaint(map, layer.id, 'line-color', palette.roadCasing);
        } else {
          safeSetPaint(map, layer.id, 'line-color', isDark ? '#172033' : '#DADCE0');
        }
      } else {
        if (isHighway) {
          safeSetPaint(map, layer.id, 'line-color', palette.roadHighway);
        } else if (isMajor) {
          safeSetPaint(map, layer.id, 'line-color', palette.roadMajor);
        } else {
          safeSetPaint(map, layer.id, 'line-color', palette.roadMinor);
        }
      }
      continue;
    }

    if (layer.type === 'symbol') {
      const isSecondary =
        id.includes('poi') ||
        id.includes('housenumber') ||
        id.includes('water') ||
        id.includes('park') ||
        id.includes('minor');
      const isRoadLabel =
        id.includes('road') ||
        id.includes('street') ||
        id.includes('highway') ||
        id.includes('motorway') ||
        id.includes('path');

      safeSetPaint(
        map,
        layer.id,
        'text-color',
        isSecondary ? palette.labelSecondary : palette.labelPrimary
      );
      safeSetPaint(map, layer.id, 'text-halo-color', palette.labelHalo);
      safeSetPaint(map, layer.id, 'text-halo-width', 1.8);
      safeSetPaint(map, layer.id, 'text-halo-blur', 0.3);

      boostVectorTextSize(map, layer.id, isRoadLabel, labelScale);
    }
  }

  return true;
}

export const applyMapColorGrading = tuneMapStyleLayers;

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

function buildVietnameseInstruction(
  type: string,
  modifier: string | undefined,
  roadName: string,
  exit?: number
): string {
  const street = roadName ? ` vào ${roadName}` : '';
  const onStreet = roadName ? ` trên ${roadName}` : '';

  switch (type) {
    case 'depart':
      return roadName ? `Xuất phát theo ${roadName}` : 'Xuất phát theo tuyến đường';
    case 'arrive':
      return roadName ? `Đến điểm đến tại ${roadName}` : 'Bạn đã đến điểm đến';
    case 'roundabout':
    case 'rotary':
      return exit
        ? `Vào vòng xuyến, đi theo lối ra thứ ${exit}${street}`
        : `Vào vòng xuyến và đi ra${street}`;
    case 'merge':
      return `Nhập làn${street}`;
    case 'fork':
      return modifier?.includes('left')
        ? `Đi theo nhánh trái${street}`
        : `Đi theo nhánh phải${street}`;
    case 'off ramp':
    case 'on ramp':
      return modifier?.includes('left')
        ? `Rẽ nhánh trái${street}`
        : `Rẽ nhánh phải${street}`;
    case 'new name':
    case 'continue':
      return `Đi thẳng tiếp tục${onStreet}`;
    case 'turn':
    case 'end of road': {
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

interface OsrmRawStep {
  distance: number;
  duration: number;
  name: string;
  ref?: string;
  geometry?: {
    coordinates: [number, number][];
  };
  maneuver: {
    type: string;
    modifier?: string;
    exit?: number;
    location: [number, number];
  };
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
      steps: OsrmRawStep[];
    }>;
  }>;
}

export async function fetchRoute(
  start: GeoPoint,
  end: GeoPoint,
  destinationName: string
): Promise<RouteData> {
  const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson&steps=true&annotations=distance,duration`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM API error');
    const data = (await res.json()) as OsrmResponse;

    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      throw new Error('Không tìm thấy tuyến đường phù hợp');
    }

    const route = data.routes[0];
    const rawDetailed: RouteStepDetail[] = [];
    let lastValidRoadName = '';

    for (const leg of route.legs) {
      for (const s of leg.steps) {
        const resolvedName =
          (s.name && s.name.trim()) ||
          (s.ref && s.ref.trim()) ||
          lastValidRoadName ||
          destinationName;
        if (resolvedName) {
          lastValidRoadName = resolvedName;
        }

        const stepCoords: GeoPoint[] =
          s.geometry && s.geometry.coordinates.length > 0
            ? s.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }))
            : [{ lat: s.maneuver.location[1], lng: s.maneuver.location[0] }];

        const detail: RouteStepDetail = {
          index: rawDetailed.length,
          instruction: buildVietnameseInstruction(
            s.maneuver.type,
            s.maneuver.modifier,
            resolvedName,
            s.maneuver.exit
          ),
          roadName: resolvedName,
          maneuverType: s.maneuver.type,
          maneuverModifier: s.maneuver.modifier,
          maneuverLocation: {
            lng: s.maneuver.location[0],
            lat: s.maneuver.location[1],
          },
          stepGeometry: stepCoords,
          distanceMeters: s.distance,
          durationSeconds: s.duration,
        };

        // Merge ultra-short (< 20m) same-road connector steps to avoid banner flickering
        const prev = rawDetailed[rawDetailed.length - 1];
        if (
          prev &&
          s.maneuver.type !== 'arrive' &&
          prev.maneuverType !== 'depart' &&
          s.distance < 20 &&
          prev.roadName.toLowerCase() === detail.roadName.toLowerCase()
        ) {
          prev.distanceMeters += detail.distanceMeters;
          prev.durationSeconds += detail.durationSeconds;
          prev.stepGeometry = [...prev.stepGeometry, ...detail.stepGeometry.slice(1)];
        } else {
          rawDetailed.push(detail);
        }
      }
    }

    const detailedSteps = rawDetailed.map((step, idx) => ({ ...step, index: idx }));
    const steps: RouteStep[] = detailedSteps.map((s) => ({
      instruction: s.instruction,
      distance: s.distanceMeters,
      name: s.roadName,
      maneuverType: s.maneuverType,
      maneuverModifier: s.maneuverModifier,
      coords: s.maneuverLocation,
    }));

    return {
      coordinates: route.geometry.coordinates,
      distanceMeters: route.distance,
      durationSeconds: route.duration,
      steps,
      detailedSteps,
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
    const polyPoints: GeoPoint[] = coords.map(([lng, lat]) => ({ lat, lng }));
    const detailedSteps: RouteStepDetail[] = [
      {
        index: 0,
        instruction: `Di chuyển theo hướng về ${destinationName}`,
        roadName: destinationName,
        maneuverType: 'depart',
        maneuverLocation: start,
        stepGeometry: polyPoints,
        distanceMeters,
        durationSeconds,
      },
      {
        index: 1,
        instruction: `Đến điểm đến tại ${destinationName}`,
        roadName: destinationName,
        maneuverType: 'arrive',
        maneuverLocation: end,
        stepGeometry: [end],
        distanceMeters: 0,
        durationSeconds: 0,
      },
    ];
    return {
      coordinates: coords,
      distanceMeters,
      durationSeconds,
      steps: detailedSteps.map((s) => ({
        instruction: s.instruction,
        distance: s.distanceMeters,
        name: s.roadName,
        maneuverType: s.maneuverType,
        coords: s.maneuverLocation,
      })),
      detailedSteps,
      destinationName,
      destinationCoords: end,
    };
  }
}
