import type maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type {
  DistanceUnit,
  GeocodingSettings,
  GeoPoint,
  HighDpiTileConfig,
  MapBaseType,
  MapColorPaletteConfig,
  MapLabelScaleConfig,
  MapZoomConstraints,
  ParsedVnAddress,
  RouteData,
  RouteOption,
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
  tileSize: 340,
  scale: 2,
  maxzoom: 19,
};

export function getMapLabelScaleConfig(mode: UiTextScaleMode = 'standard'): MapLabelScaleConfig {
  return mode === 'large'
    ? {
        rasterTileSize: 340,
        roadLabelMultiplier: 1.2,
        poiLabelMultiplier: 1.18,
      }
    : {
        rasterTileSize: 340,
        roadLabelMultiplier: 1.05,
        poiLabelMultiplier: 1.05,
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
  const minPx = isRoad ? 11.5 : 11;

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

export function normalizeVietnameseAddress(text: string): string {
  return text
    .replace(/Hô Chi Minh-Ville/gi, 'TP. Hồ Chí Minh')
    .replace(/Ho Chi Minh City/gi, 'TP. Hồ Chí Minh')
    .replace(/Thành phố Hồ Chí Minh/gi, 'TP. Hồ Chí Minh')
    .replace(/,\s*Vietnam$/i, '')
    .replace(/,\s*Việt Nam$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function parseVietnameseAddressQuery(rawQuery: string): ParsedVnAddress {
  const trimmed = rawQuery.trim();
  const match = trimmed.match(/^(\d+[a-zA-Z]?(?:\/\d+[a-zA-Z]?)*)\s+(.+)$/i);
  if (!match) {
    return {
      rawQuery: trimmed,
      houseNumber: null,
      streetName: trimmed,
      wardOrDistrictHint: '',
    };
  }

  const houseNumber = match[1];
  let rest = match[2].trim();
  rest = rest.replace(/^(?:đường|duong|phố|pho|hẻm|hem|ngõ|ngo)\s+/i, '').trim();

  let streetName = rest;
  let wardOrDistrictHint = '';
  const commaParts = rest.split(',').map((s) => s.trim()).filter(Boolean);
  if (commaParts.length >= 2) {
    streetName = commaParts[0];
    wardOrDistrictHint = commaParts.slice(1).join(', ');
  }

  return {
    rawQuery: trimmed,
    houseNumber,
    streetName,
    wardOrDistrictHint,
  };
}

interface NominatimItem {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  boundingbox?: [string, string, string, string];
  type?: string;
  address?: {
    house_number?: string;
    road?: string;
    quarter?: string;
    suburb?: string;
    neighbourhood?: string;
    city_district?: string;
    district?: string;
    city?: string;
    town?: string;
    state?: string;
  };
}

interface GoongPrediction {
  place_id: string;
  description: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
}

async function fetchGoongAutocomplete(
  query: string,
  near: GeoPoint,
  apiKey: string,
  signal?: AbortSignal
): Promise<SearchPlaceResult[] | null> {
  try {
    const url = `https://rsapi.goong.io/Place/AutoComplete?api_key=${encodeURIComponent(
      apiKey
    )}&input=${encodeURIComponent(query)}&location=${near.lat},${near.lng}&limit=8`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { predictions?: GoongPrediction[]; status?: string };
    if (!data.predictions || data.predictions.length === 0) return null;

    return data.predictions.map((p) => ({
      id: `goong-${p.place_id}`,
      name: p.structured_formatting?.main_text || p.description.split(',')[0],
      address: normalizeVietnameseAddress(
        p.structured_formatting?.secondary_text || p.description
      ),
      coords: { ...near },
      goongPlaceId: p.place_id,
    }));
  } catch {
    return null;
  }
}

export async function resolveGoongPlaceCoords(
  place: SearchPlaceResult,
  apiKey: string
): Promise<SearchPlaceResult> {
  if (!place.goongPlaceId || !apiKey.trim()) return place;
  try {
    const url = `https://rsapi.goong.io/Place/Detail?place_id=${encodeURIComponent(
      place.goongPlaceId
    )}&api_key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url);
    if (!res.ok) return place;
    const data = (await res.json()) as {
      result?: {
        name?: string;
        formatted_address?: string;
        geometry?: { location?: { lat: number; lng: number } };
      };
    };
    const loc = data.result?.geometry?.location;
    if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
      return {
        ...place,
        name: data.result?.name || place.name,
        address: normalizeVietnameseAddress(data.result?.formatted_address || place.address),
        coords: { lat: loc.lat, lng: loc.lng },
      };
    }
  } catch {
    // Fallback gracefully
  }
  return place;
}

function interpolateHouseCoordInBbox(
  baseCoord: GeoPoint,
  bbox: [string, string, string, string] | undefined,
  houseNumber: string
): GeoPoint {
  if (!bbox) return baseCoord;
  const minLat = parseFloat(bbox[0]);
  const maxLat = parseFloat(bbox[1]);
  const minLng = parseFloat(bbox[2]);
  const maxLng = parseFloat(bbox[3]);
  if (
    !Number.isFinite(minLat) ||
    !Number.isFinite(maxLat) ||
    !Number.isFinite(minLng) ||
    !Number.isFinite(maxLng)
  ) {
    return baseCoord;
  }

  const numVal = parseInt(houseNumber.split('/')[0], 10);
  const ratio = Number.isFinite(numVal)
    ? Math.max(0.12, Math.min(0.88, (numVal % 400) / 400))
    : 0.25;

  return {
    lat: minLat + (maxLat - minLat) * ratio,
    lng: minLng + (maxLng - minLng) * ratio,
  };
}

/**
 * Dual-Layer Vietnamese Geocoding:
 * Layer 2 (optional): Goong Maps API when user enters API key in Settings.
 * Layer 1 (free default): Parallel Nominatim VN + Photon + Multi-ward VN House-Number Interpolation.
 */
export async function searchPlaces(
  query: string,
  near: GeoPoint = DEFAULT_CENTER,
  signal?: AbortSignal,
  geocoding?: GeocodingSettings
): Promise<SearchPlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  // Layer 2: Optional Goong Maps Autocomplete
  if (geocoding?.provider === 'goong' && geocoding.goongApiKey.trim()) {
    const goongResults = await fetchGoongAutocomplete(
      trimmed,
      near,
      geocoding.goongApiKey.trim(),
      signal
    );
    if (goongResults && goongResults.length > 0) {
      return goongResults;
    }
  }

  const parsed = parseVietnameseAddressQuery(trimmed);
  const currentCity = 'Hồ Chí Minh';

  const nomDirectUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
    trimmed
  )}&format=jsonv2&addressdetails=1&countrycodes=vn&accept-language=vi&limit=10`;

  const nomStreetUrl = parsed.houseNumber
    ? `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        `${parsed.streetName}, ${parsed.wardOrDistrictHint || currentCity}`
      )}&format=jsonv2&addressdetails=1&countrycodes=vn&accept-language=vi&limit=15`
    : null;

  const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    parsed.houseNumber ? parsed.streetName : trimmed
  )}&lat=${near.lat}&lon=${near.lng}&limit=12`;

  try {
    const [nomDirectRes, nomStreetRes, photonRes] = await Promise.allSettled([
      fetch(nomDirectUrl, { signal }).then((r) => (r.ok ? (r.json() as Promise<NominatimItem[]>) : [])),
      nomStreetUrl
        ? fetch(nomStreetUrl, { signal }).then((r) =>
            r.ok ? (r.json() as Promise<NominatimItem[]>) : []
          )
        : Promise.resolve([] as NominatimItem[]),
      fetch(photonUrl, { signal }).then((r) =>
        r.ok ? (r.json() as Promise<{ features?: PhotonFeature[] }>) : { features: [] }
      ),
    ]);

    if (signal?.aborted) return [];

    const directItems = nomDirectRes.status === 'fulfilled' ? nomDirectRes.value : [];
    const streetItems = nomStreetRes.status === 'fulfilled' ? nomStreetRes.value : [];
    const photonFeatures =
      photonRes.status === 'fulfilled' ? photonRes.value.features ?? [] : [];

    const results: SearchPlaceResult[] = [];
    const seenKeys = new Set<string>();

    // 1. Exact matches from Nominatim direct query
    for (const item of directItems) {
      const lat = parseFloat(item.lat);
      const lng = parseFloat(item.lon);
      const addr = item.address;
      const ward = addr?.suburb || addr?.quarter || addr?.neighbourhood || '';
      const district = addr?.city_district || addr?.district || '';
      const city = addr?.city || addr?.town || addr?.state || '';
      const road = addr?.road || item.name || item.display_name.split(',')[0];
      const name = addr?.house_number ? `${addr.house_number} ${road}` : road;
      const formattedAddr = normalizeVietnameseAddress(
        [ward, district, city].filter(Boolean).join(', ') || item.display_name
      );
      const key = `${name.toLowerCase()}|${ward.toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        results.push({
          id: `nom-${item.place_id}`,
          name,
          address: formattedAddr,
          coords: { lat, lng },
          category: item.type,
          ward,
          isInterpolated: false,
        });
      }
    }

    // 2. Multi-Ward VN House Number Interpolation when user typed a house number (e.g. "100 hậu giang")
    if (parsed.houseNumber) {
      const hasExactHouseMatch = results.some((r) =>
        r.name.toLowerCase().startsWith(`${parsed.houseNumber!.toLowerCase()} `)
      );

      if (!hasExactHouseMatch) {
        const wardGroups = new Map<string, NominatimItem>();

        for (const sItem of [...streetItems, ...directItems]) {
          const road = sItem.address?.road || sItem.name || '';
          if (!road) continue;
          const ward =
            sItem.address?.suburb ||
            sItem.address?.quarter ||
            sItem.address?.neighbourhood ||
            sItem.address?.city_district ||
            'Khu vực trung tâm';
          const wardKey = `${road.toLowerCase()}|${ward.toLowerCase()}`;
          if (!wardGroups.has(wardKey)) {
            wardGroups.set(wardKey, sItem);
          }
        }

        const synthesized: SearchPlaceResult[] = [];
        for (const [, sItem] of wardGroups) {
          const baseCoord: GeoPoint = {
            lat: parseFloat(sItem.lat),
            lng: parseFloat(sItem.lon),
          };
          const interpCoord = interpolateHouseCoordInBbox(
            baseCoord,
            sItem.boundingbox,
            parsed.houseNumber
          );
          const roadTitle = sItem.address?.road || `Đường ${parsed.streetName}`;
          const cleanRoad = /^đường\s+/i.test(roadTitle) ? roadTitle : `Đường ${roadTitle}`;
          const ward = sItem.address?.suburb || sItem.address?.quarter || '';
          const district = sItem.address?.city_district || sItem.address?.district || '';
          const city = sItem.address?.city || sItem.address?.town || sItem.address?.state || 'TP. Hồ Chí Minh';

          synthesized.push({
            id: `vn-interp-${sItem.place_id}-${parsed.houseNumber}`,
            name: `${parsed.houseNumber} ${cleanRoad}`,
            address: normalizeVietnameseAddress(
              [ward, district, city].filter(Boolean).join(', ')
            ),
            coords: interpCoord,
            ward,
            isInterpolated: true,
          });
        }

        // Sort synthesized multi-ward house numbers by distance from user (nearest first!)
        synthesized.sort(
          (a, b) => calculateHaversineKm(near, a.coords) - calculateHaversineKm(near, b.coords)
        );
        results.unshift(...synthesized.slice(0, 5));
      }
    }

    // 3. Append unique Photon suggestions (filtered near Vietnam)
    for (let idx = 0; idx < photonFeatures.length; idx++) {
      const f = photonFeatures[idx];
      const p = f.properties;
      const [lng, lat] = f.geometry.coordinates;
      const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || 'Địa điểm';
      const addressParts = [p.street, p.district, p.city || p.state].filter(Boolean);
      const uniqueAddress = normalizeVietnameseAddress(
        Array.from(new Set(addressParts)).join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      );
      const key = `${name.toLowerCase()}|${uniqueAddress.toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        results.push({
          id: `photon-${p.osm_id ?? idx}-${lat.toFixed(4)}`,
          name,
          address: uniqueAddress,
          coords: { lat, lng },
          category: p.osm_value,
        });
      }
    }

    // Sort results: prioritized synthesized house numbers stay on top, otherwise sort by nearest distance
    const topInterpolated = results.filter((r) => r.isInterpolated);
    const regular = results
      .filter((r) => !r.isInterpolated)
      .sort((a, b) => calculateHaversineKm(near, a.coords) - calculateHaversineKm(near, b.coords));

    return [...topInterpolated, ...regular].slice(0, 10);
  } catch (err) {
    if ((err as Error).name === 'AbortError') return [];
    return [];
  }
}

export const searchPlacesVN = searchPlaces;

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
  destinations?: string;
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

function getRawStepRoadLabel(step: OsrmRawStep | undefined): string {
  if (!step) return '';
  if (step.name && step.name.trim()) return step.name.trim();
  if (step.ref && step.ref.trim()) return step.ref.trim();
  if (step.destinations && step.destinations.trim()) {
    return step.destinations.split(',')[0].trim();
  }
  return '';
}

/**
 * Correctly aligns OSRM leg.steps without off-by-one road name bugs:
 * While driving on steps[k] (currentRoadName = steps[k].name),
 * the upcoming maneuver at the END of steps[k] is steps[k + 1].maneuver
 * turning INTO steps[k + 1].name (nextTurnRoadName).
 */
function parseOsrmSteps(
  rawSteps: OsrmRawStep[],
  destinationName: string
): RouteStepDetail[] {
  // First merge trivial same-road continue/new-name segments so we never announce "Rẽ vào [đường đang đi]"
  const mergedRaw: OsrmRawStep[] = [];
  for (const s of rawSteps) {
    const prev = mergedRaw[mergedRaw.length - 1];
    const prevRoad = getRawStepRoadLabel(prev).toLowerCase();
    const currRoad = getRawStepRoadLabel(s).toLowerCase();
    const isTrivialContinuation =
      prev &&
      s.maneuver.type !== 'arrive' &&
      prev.maneuver.type !== 'depart' &&
      ((s.distance < 20 && prevRoad && prevRoad === currRoad) ||
        ((s.maneuver.type === 'continue' || s.maneuver.type === 'new name') &&
          prevRoad &&
          prevRoad === currRoad));

    if (isTrivialContinuation) {
      prev.distance += s.distance;
      prev.duration += s.duration;
      if (prev.geometry && s.geometry) {
        prev.geometry = {
          coordinates: [...prev.geometry.coordinates, ...s.geometry.coordinates.slice(1)],
        };
      }
    } else {
      mergedRaw.push({
        ...s,
        geometry: s.geometry ? { coordinates: [...s.geometry.coordinates] } : undefined,
      });
    }
  }

  const detailed: RouteStepDetail[] = [];

  for (let k = 0; k < mergedRaw.length; k++) {
    const curr = mergedRaw[k];
    const next = k + 1 < mergedRaw.length ? mergedRaw[k + 1] : null;

    // Skip standalone final arrive step as a driving segment when previous segment already targets arrival
    if (curr.maneuver.type === 'arrive' && detailed.length > 0) {
      break;
    }

    const currentRoadName = getRawStepRoadLabel(curr) || 'Đường hiện tại';
    const stepCoords: GeoPoint[] =
      curr.geometry && curr.geometry.coordinates.length > 0
        ? curr.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }))
        : [{ lat: curr.maneuver.location[1], lng: curr.maneuver.location[0] }];

    const endCoord = stepCoords[stepCoords.length - 1];

    if (!next || next.maneuver.type === 'arrive') {
      const arriveLoc = next
        ? { lng: next.maneuver.location[0], lat: next.maneuver.location[1] }
        : endCoord;
      detailed.push({
        index: detailed.length,
        currentRoadName,
        nextTurnInstruction: `Đến điểm đích: ${destinationName}`,
        nextTurnRoadName: destinationName,
        nextManeuverType: 'arrive',
        nextManeuverModifier: undefined,
        endManeuverLocation: arriveLoc,
        stepGeometry: stepCoords,
        distanceMeters: curr.distance,
        durationSeconds: curr.duration,
      });
    } else {
      // Strictly use steps[k + 1]'s maneuver & road name — NEVER copy steps[k].name!
      const nextTargetRoad = getRawStepRoadLabel(next);
      const nextTurnInstruction = buildVietnameseInstruction(
        next.maneuver.type,
        next.maneuver.modifier,
        nextTargetRoad,
        next.maneuver.exit
      );

      detailed.push({
        index: detailed.length,
        currentRoadName,
        nextTurnInstruction,
        nextTurnRoadName: nextTargetRoad || 'đường phía trước',
        nextManeuverType: next.maneuver.type,
        nextManeuverModifier: next.maneuver.modifier,
        endManeuverLocation: {
          lng: next.maneuver.location[0],
          lat: next.maneuver.location[1],
        },
        stepGeometry: stepCoords,
        distanceMeters: curr.distance,
        durationSeconds: curr.duration,
      });
    }
  }

  return detailed;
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
    const allRawSteps = route.legs.flatMap((leg) => leg.steps);
    const detailedSteps = parseOsrmSteps(allRawSteps, destinationName);

    const steps: RouteStep[] = detailedSteps.map((s) => ({
      instruction: s.nextTurnInstruction,
      distance: s.distanceMeters,
      name: s.nextTurnRoadName,
      maneuverType: s.nextManeuverType,
      maneuverModifier: s.nextManeuverModifier,
      coords: s.endManeuverLocation,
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
        currentRoadName: 'Tuyến đường hiện tại',
        nextTurnInstruction: `Đến điểm đích: ${destinationName}`,
        nextTurnRoadName: destinationName,
        nextManeuverType: 'arrive',
        endManeuverLocation: end,
        stepGeometry: polyPoints,
        distanceMeters,
        durationSeconds,
      },
    ];
    return {
      coordinates: coords,
      distanceMeters,
      durationSeconds,
      steps: detailedSteps.map((s) => ({
        instruction: s.nextTurnInstruction,
        distance: s.distanceMeters,
        name: s.nextTurnRoadName,
        maneuverType: s.nextManeuverType,
        coords: s.endManeuverLocation,
      })),
      detailedSteps,
      destinationName,
      destinationCoords: end,
    };
  }
}

function parseOsrmRouteToOption(
  rawRoute: NonNullable<OsrmResponse['routes']>[number],
  destinationName: string,
  idx: number
): RouteOption {
  const allRawSteps = rawRoute.legs.flatMap((leg) => leg.steps);
  const roadDistanceMap = new Map<string, number>();

  for (const s of allRawSteps) {
    if (s.name && s.name.trim()) {
      roadDistanceMap.set(s.name.trim(), (roadDistanceMap.get(s.name.trim()) ?? 0) + s.distance);
    }
  }

  const topRoads = Array.from(roadDistanceMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name]) => name);
  const summaryStreet =
    topRoads.length > 0 ? `Qua ${topRoads.join(' & ')}` : `Hướng về ${destinationName}`;

  const detailedSteps = parseOsrmSteps(allRawSteps, destinationName);
  return {
    id: `route-opt-${idx}-${Math.round(rawRoute.distance)}`,
    index: idx,
    label: 'Lối đi khác',
    summaryStreet,
    distanceMeters: rawRoute.distance,
    durationSeconds: rawRoute.duration,
    geometry: rawRoute.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
    coordinates: rawRoute.geometry.coordinates,
    steps: detailedSteps,
    isShortest: false,
    isFastest: false,
  };
}

function routesAreTooSimilar(a: RouteOption, b: RouteOption): boolean {
  const distDiffRatio =
    Math.abs(a.distanceMeters - b.distanceMeters) / Math.max(1, Math.min(a.distanceMeters, b.distanceMeters));
  if (distDiffRatio > 0.08) return false;
  const midA = a.geometry[Math.floor(a.geometry.length / 2)];
  const midB = b.geometry[Math.floor(b.geometry.length / 2)];
  if (!midA || !midB) return true;
  return calculateHaversineKm(midA, midB) * 1000 < 55;
}

/**
 * Fetches 2–3 OSRM driving route alternatives (with orthogonal waypoint fallback for short urban trips),
 * sorts shortest route first (index = 0), and labels Shortest / Fastest / Alternative cleanly.
 */
export async function fetchMultipleRoutesOSRM(
  start: GeoPoint,
  end: GeoPoint,
  destinationName: string
): Promise<RouteOption[]> {
  const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?alternatives=true&steps=true&geometries=geojson&overview=full&annotations=distance,duration`;

  const options: RouteOption[] = [];

  try {
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as OsrmResponse;
      if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
        data.routes.slice(0, 3).forEach((r, idx) => {
          options.push(parseOsrmRouteToOption(r, destinationName, idx));
        });
      }
    }
  } catch {
    // Fallback below
  }

  // If OSRM returned only 1 route, request 1 orthogonal-offset (~150m) waypoint route for comparison
  if (options.length === 1) {
    try {
      const midLat = (start.lat + end.lat) / 2;
      const midLng = (start.lng + end.lng) / 2;
      const dLat = end.lat - start.lat;
      const dLng = end.lng - start.lng;
      const norm = Math.hypot(dLat, dLng) || 1;
      const offsetDeg = 0.0014; // ~150m
      const viaLat = midLat + (-dLng / norm) * offsetDeg;
      const viaLng = midLng + (dLat / norm) * offsetDeg;

      const altUrl = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${viaLng},${viaLat};${end.lng},${end.lat}?steps=true&geometries=geojson&overview=full&annotations=distance,duration`;
      const altRes = await fetch(altUrl);
      if (altRes.ok) {
        const altData = (await altRes.json()) as OsrmResponse;
        if (altData.code === 'Ok' && altData.routes && altData.routes[0]) {
          const candidate = parseOsrmRouteToOption(altData.routes[0], destinationName, 1);
          if (
            !routesAreTooSimilar(options[0], candidate) &&
            candidate.distanceMeters <= options[0].distanceMeters * 1.65
          ) {
            options.push(candidate);
          }
        }
      }
    } catch {
      // Ignore optional alternative failure
    }
  }

  if (options.length === 0) {
    const fallback = await fetchRoute(start, end, destinationName);
    options.push({
      id: `route-fallback-0`,
      index: 0,
      label: 'Ngắn nhất',
      summaryStreet: `Hướng về ${destinationName}`,
      distanceMeters: fallback.distanceMeters,
      durationSeconds: fallback.durationSeconds,
      geometry: fallback.coordinates.map(([lng, lat]) => ({ lat, lng })),
      coordinates: fallback.coordinates,
      steps: fallback.detailedSteps ?? [],
      isShortest: true,
      isFastest: true,
    });
  }

  // Sort shortest distance first (index = 0)
  options.sort((a, b) => a.distanceMeters - b.distanceMeters);

  let minDuration = Infinity;
  let fastestIdx = 0;
  options.forEach((opt, i) => {
    if (opt.durationSeconds < minDuration) {
      minDuration = opt.durationSeconds;
      fastestIdx = i;
    }
  });

  return options.slice(0, 3).map((opt, i) => {
    const isShortest = i === 0;
    const isFastest = i === fastestIdx;
    let label = 'Lối đi khác';
    if (isShortest) label = 'Ngắn nhất';
    else if (isFastest) label = 'Nhanh nhất';

    return {
      ...opt,
      index: i,
      id: `route-opt-${i}-${Math.round(opt.distanceMeters)}`,
      isShortest,
      isFastest,
      label,
    };
  });
}

export function routeOptionToRouteData(
  opt: RouteOption,
  destinationName: string,
  destinationCoords: GeoPoint
): RouteData {
  return {
    coordinates: opt.coordinates,
    distanceMeters: opt.distanceMeters,
    durationSeconds: opt.durationSeconds,
    steps: opt.steps.map((s) => ({
      instruction: s.nextTurnInstruction,
      distance: s.distanceMeters,
      name: s.nextTurnRoadName,
      maneuverType: s.nextManeuverType,
      maneuverModifier: s.nextManeuverModifier,
      coords: s.endManeuverLocation,
    })),
    detailedSteps: opt.steps,
    destinationName,
    destinationCoords,
  };
}
