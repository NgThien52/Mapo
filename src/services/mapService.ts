import type maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type {
  DistanceUnit,
  GeocodingSettings,
  GeoPoint,
  HighDpiTileConfig,
  HouseNumberAnchor,
  MapBaseType,
  MapColorPaletteConfig,
  MapLabelScaleConfig,
  MapTapInspectResult,
  MapZoomConstraints,
  ParsedVnAddress,
  PlaceDetailData,
  RouteData,
  RouteOption,
  RouteStep,
  RouteStepDetail,
  SearchPlaceResult,
  SearchTriggerMode,
  UiTextScaleMode,
} from '../types/mapo';
import { detectTargetRegionInQuery } from '../data/vnRegions';
import {
  canUseGoongQuota,
  findExactCachedSearchResults,
  findNearbyOfflinePlace,
  incrementGoongCalls,
  recordWaterfallTierHit,
  searchOfflinePlaces,
  upsertOfflinePlace,
  upsertOfflinePlaces,
} from './offlinePoiDb';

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

/**
 * Tier 3 Last-Resort: Single-call Goong Forward Geocode V2.
 * Returns exact lat/lng + formatted_address in 1 request (saves 50% vs AutoComplete + Detail),
 * then immediately caches into IndexedDB so future lookups cost 0 API calls.
 */
async function fetchGoongForwardGeocodeV2(
  addressQuery: string,
  apiKey: string,
  signal?: AbortSignal,
  rawKeywords?: string
): Promise<SearchPlaceResult[] | null> {
  if (!apiKey.trim() || !canUseGoongQuota()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  try {
    incrementGoongCalls(1);
    recordWaterfallTierHit('tier3_goong_precision');
    const url = `https://rsapi.goong.io/geocode?address=${encodeURIComponent(
      addressQuery
    )}&api_key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url, { signal });
    if (res.status === 429 || !res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{
        place_id?: string;
        name?: string;
        formatted_address?: string;
        geometry?: { location?: { lat: number; lng: number } };
      }>;
    };
    const rawList = data.results ?? [];
    if (rawList.length === 0) return null;

    const mapped: SearchPlaceResult[] = [];
    for (let i = 0; i < Math.min(rawList.length, 5); i++) {
      const item = rawList[i];
      const loc = item.geometry?.location;
      if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) continue;
      const fullAddress = normalizeVietnameseAddress(
        item.formatted_address || addressQuery
      );
      const name =
        item.name?.trim() ||
        fullAddress.split(',')[0]?.trim() ||
        rawKeywords ||
        addressQuery;
      mapped.push({
        id: `goong-geo-${item.place_id || `${loc.lat.toFixed(5)}-${loc.lng.toFixed(5)}`}`,
        name,
        address: fullAddress,
        coords: { lat: loc.lat, lng: loc.lng },
        precision: 'exact_verified',
        precisionNote: 'Định vị chính xác từ Goong Geocode V2',
        resolutionTier: 'tier3_goong_precision',
      });
    }

    if (mapped.length > 0) {
      void upsertOfflinePlaces(
        mapped.map((m) => ({
          id: m.id,
          name: m.name,
          category: 'Địa điểm Goong',
          fullAddress: m.address,
          coords: m.coords,
          source: 'goong_cached' as const,
          extraKeywords: `${rawKeywords ?? ''} ${addressQuery}`.trim(),
        }))
      );
    }

    return mapped;
  } catch {
    return null;
  }
}

export async function resolveGoongPlaceCoords(
  place: SearchPlaceResult,
  apiKey: string
): Promise<SearchPlaceResult> {
  if (!place.goongPlaceId || !apiKey.trim()) return place;
  if (!canUseGoongQuota()) return place;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return place;

  try {
    incrementGoongCalls(1);
    recordWaterfallTierHit('tier3_goong_precision');
    const url = `https://rsapi.goong.io/Place/Detail?place_id=${encodeURIComponent(
      place.goongPlaceId
    )}&api_key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url);
    if (res.status === 429 || !res.ok) return place;
    const data = (await res.json()) as {
      result?: {
        name?: string;
        formatted_address?: string;
        geometry?: { location?: { lat: number; lng: number } };
      };
    };
    const loc = data.result?.geometry?.location;
    if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
      const resolved: SearchPlaceResult = {
        ...place,
        name: data.result?.name || place.name,
        address: normalizeVietnameseAddress(data.result?.formatted_address || place.address),
        coords: { lat: loc.lat, lng: loc.lng },
        goongPlaceId: undefined,
        resolutionTier: 'tier3_goong_precision',
      };
      void upsertOfflinePlace({
        id: resolved.id,
        name: resolved.name,
        category: resolved.category || 'Địa điểm',
        fullAddress: resolved.address,
        coords: resolved.coords,
        source: 'goong_cached',
      });
      return resolved;
    }
  } catch {
    // Fallback gracefully
  }
  return place;
}

async function fetchGoongReverseGeocode(
  coords: GeoPoint,
  apiKey: string
): Promise<{
  placeName: string;
  fullAddress: string;
  coords: GeoPoint;
} | null> {
  if (!apiKey.trim() || !canUseGoongQuota()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  try {
    incrementGoongCalls(1);
    recordWaterfallTierHit('tier3_goong_precision');
    const url = `https://rsapi.goong.io/Geocode?latlng=${coords.lat.toFixed(6)},${coords.lng.toFixed(
      6
    )}&api_key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url);
    if (res.status === 429 || !res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{
        name?: string;
        formatted_address?: string;
        geometry?: { location?: { lat: number; lng: number } };
      }>;
    };
    const top = data.results?.[0];
    if (!top) return null;

    const loc = top.geometry?.location;
    const resolvedCoords: GeoPoint =
      loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)
        ? { lat: loc.lat, lng: loc.lng }
        : coords;
    const fullAddress = normalizeVietnameseAddress(
      top.formatted_address || `${coords.lat.toFixed(5)}°N, ${coords.lng.toFixed(5)}°E`
    );
    const placeName = top.name?.trim() || fullAddress.split(',')[0]?.trim() || 'Địa điểm đã ghim';

    void upsertOfflinePlace({
      id: `goong-rev-${resolvedCoords.lat.toFixed(5)}-${resolvedCoords.lng.toFixed(5)}`,
      name: placeName,
      category: 'Địa điểm Goong',
      fullAddress,
      coords: resolvedCoords,
      source: 'goong_cached',
    });

    return {
      placeName,
      fullAddress,
      coords: resolvedCoords,
    };
  } catch {
    return null;
  }
}

// In-memory cache for Overpass house-number anchors by street & 15km cell
const overpassAnchorCache = new Map<string, HouseNumberAnchor[]>();

interface OverpassElement {
  type: 'node' | 'way';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function escapeOverpassRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractLeadingNumber(houseRaw: string): number {
  const m = houseRaw.trim().match(/^(\d+)/);
  return m ? parseInt(m[1], 10) : NaN;
}

/**
 * Layer 2 (100% Free): Queries real OSM nodes/ways with addr:housenumber on the target street
 * within a 15km bounding box via Overpass API (5s timeout + RAM cache).
 */
export async function queryOverpassHouseAnchors(
  streetName: string,
  near: GeoPoint,
  signal?: AbortSignal
): Promise<HouseNumberAnchor[]> {
  const cleanStreet = streetName.trim();
  if (cleanStreet.length < 2) return [];

  const cellKey = `${cleanStreet.toLowerCase()}|${near.lat.toFixed(1)},${near.lng.toFixed(1)}`;
  const cached = overpassAnchorCache.get(cellKey);
  if (cached) return cached;

  const deltaDeg = 0.135; // ~15 km radius
  const south = (near.lat - deltaDeg).toFixed(4);
  const north = (near.lat + deltaDeg).toFixed(4);
  const west = (near.lng - deltaDeg).toFixed(4);
  const east = (near.lng + deltaDeg).toFixed(4);
  const regexStreet = escapeOverpassRegex(cleanStreet);

  const ql = `[out:json][timeout:5];(node["addr:street"~"${regexStreet}",i]["addr:housenumber"](${south},${west},${north},${east});way["addr:street"~"${regexStreet}",i]["addr:housenumber"](${south},${west},${north},${east}););out center 100;`;

  const timeoutCtrl = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutCtrl.abort(), 5200);
  const onParentAbort = () => timeoutCtrl.abort();
  signal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(ql)}`,
      signal: timeoutCtrl.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { elements?: OverpassElement[] };
    const anchors: HouseNumberAnchor[] = [];

    for (const el of data.elements ?? []) {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      const rawNum = el.tags?.['addr:housenumber'];
      const st = el.tags?.['addr:street'] || cleanStreet;
      if (lat == null || lng == null || !rawNum) continue;

      const numericValue = extractLeadingNumber(rawNum);
      if (!Number.isFinite(numericValue)) continue;

      anchors.push({
        houseNumberRaw: rawNum.trim(),
        numericValue,
        streetName: st,
        ward: el.tags?.['addr:suburb'] || el.tags?.['addr:quarter'] || el.tags?.['addr:district'],
        coords: { lat, lng },
      });
    }

    overpassAnchorCache.set(cellKey, anchors);
    return anchors;
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

/**
 * Matches exact/near-exact (±6) real OSM house anchors or performs strict bracketed linear
 * interpolation between 2 adjacent real anchors (gap <= 120 numbers AND distance < 600m).
 * Never guesses from distant numbers (e.g., never pins #100 near #1031).
 */
export function interpolateBetweenRealAnchors(
  anchors: HouseNumberAnchor[],
  houseNumberRaw: string,
  fallbackStreetName: string,
  regionCityName?: string
): SearchPlaceResult | null {
  const targetNum = extractLeadingNumber(houseNumberRaw);
  if (!Number.isFinite(targetNum) || anchors.length === 0) return null;

  const sorted = [...anchors].sort((a, b) => a.numericValue - b.numericValue);

  // Case 1: Exact or near-exact match within ±6 house numbers
  let closestExact: HouseNumberAnchor | null = null;
  let closestDiff = Infinity;
  for (const a of sorted) {
    const diff = Math.abs(a.numericValue - targetNum);
    if (diff <= 6 && diff < closestDiff) {
      closestDiff = diff;
      closestExact = a;
    }
  }

  if (closestExact) {
    const roadTitle = /^đường\s+/i.test(closestExact.streetName)
      ? closestExact.streetName
      : `Đường ${closestExact.streetName || fallbackStreetName}`;
    return {
      id: `overpass-exact-${closestExact.numericValue}-${closestExact.coords.lat.toFixed(5)}`,
      name: `${houseNumberRaw} ${roadTitle}`,
      address: normalizeVietnameseAddress(
        [closestExact.ward, regionCityName].filter(Boolean).join(', ') || roadTitle
      ),
      coords: closestExact.coords,
      ward: closestExact.ward,
      isInterpolated: false,
      precision: 'exact_verified',
      precisionNote:
        closestDiff === 0
          ? 'Khớp chính xác mốc số nhà OSM'
          : `Khớp gần mốc số nhà thật #${closestExact.houseNumberRaw}`,
    };
  }

  // Case 2: Strict linear interpolation between 2 real adjacent anchors (preferring same parity)
  const targetParity = targetNum % 2;
  const sameParity = sorted.filter((a) => a.numericValue % 2 === targetParity);
  const pools = sameParity.length >= 2 ? [sameParity, sorted] : [sorted];

  for (const pool of pools) {
    let lower: HouseNumberAnchor | null = null;
    let upper: HouseNumberAnchor | null = null;

    for (const a of pool) {
      if (a.numericValue <= targetNum) {
        lower = a;
      } else if (a.numericValue >= targetNum && !upper) {
        upper = a;
        break;
      }
    }

    if (lower && upper && upper.numericValue > lower.numericValue) {
      const numGap = upper.numericValue - lower.numericValue;
      const geoDistMeters = calculateHaversineKm(lower.coords, upper.coords) * 1000;

      if (numGap <= 120 && geoDistMeters < 600) {
        const t = (targetNum - lower.numericValue) / numGap;
        const coords: GeoPoint = {
          lat: lower.coords.lat + t * (upper.coords.lat - lower.coords.lat),
          lng: lower.coords.lng + t * (upper.coords.lng - lower.coords.lng),
        };
        const roadTitle = /^đường\s+/i.test(lower.streetName)
          ? lower.streetName
          : `Đường ${lower.streetName || fallbackStreetName}`;
        return {
          id: `overpass-interp-${targetNum}-${coords.lat.toFixed(5)}`,
          name: `${houseNumberRaw} ${roadTitle}`,
          address: normalizeVietnameseAddress(
            [lower.ward || upper.ward, regionCityName].filter(Boolean).join(', ') || roadTitle
          ),
          coords,
          ward: lower.ward || upper.ward,
          isInterpolated: true,
          precision: 'interpolated_anchored',
          precisionNote: `Ước tính giữa số ${lower.houseNumberRaw} và ${upper.houseNumberRaw}`,
        };
      }
    }
  }

  // Case 3: No nearby real anchors exist — refuse to fabricate a false pin
  return null;
}

/**
 * 3-Tier Waterfall Geocoding (Free Tools First -> Goong API Last Resort):
 * - Tier 1 (0ms, 0 API): Local IndexedDB Offline Cache & Seed POIs.
 * - Tier 2 (Free Unlimited): OSM Overpass house-number anchors + Nominatim + Photon (63 provinces).
 * - Tier 3 (Last Resort — 1 single request): Goong Forward Geocode V2 ONLY when Tier 1 & 2 cannot
 *   produce a precise match (e.g., missing house number -> street_only or empty results) AND user
 *   configured a Goong API key. Auto-caches result into IndexedDB for 0-call reuse.
 */
export async function searchPlaces(
  query: string,
  near: GeoPoint = DEFAULT_CENTER,
  signal?: AbortSignal,
  geocoding?: GeocodingSettings,
  triggerMode: SearchTriggerMode = 'explicit_submit'
): Promise<SearchPlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  // Typing Mode: Tier 1 Offline Instant only (0ms, 0 API calls)
  if (triggerMode === 'offline_instant') {
    return searchOfflinePlaces(trimmed, near, 8);
  }

  // Tier 1: Exact match in IndexedDB Offline Cache (0ms, 0 Goong calls)
  const exactCached = findExactCachedSearchResults(trimmed, near);
  if (exactCached.length > 0) {
    recordWaterfallTierHit('tier1_offline_cache');
    return exactCached;
  }

  // Offline auto-fallback when device has no internet
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return searchOfflinePlaces(trimmed, near, 10);
  }

  // Tier 2: FREE Nationwide OSM Overpass + Nominatim + Photon (ALWAYS RUNS BEFORE GOONG)
  const { region: detectedRegion, strippedQuery } = detectTargetRegionInQuery(trimmed, near);
  const searchAnchor = detectedRegion ? detectedRegion.center : near;

  const parsed = parseVietnameseAddressQuery(detectedRegion ? strippedQuery : trimmed);
  const regionSuffix = detectedRegion ? detectedRegion.canonicalCityName : '';

  const nomDirectQuery = detectedRegion
    ? `${strippedQuery}, ${detectedRegion.canonicalCityName}, Việt Nam`
    : trimmed;

  const nomDirectUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
    nomDirectQuery
  )}&format=jsonv2&addressdetails=1&countrycodes=vn&accept-language=vi&limit=12`;

  const nomStreetQuery = parsed.houseNumber
    ? regionSuffix
      ? `Đường ${parsed.streetName}, ${regionSuffix}, Việt Nam`
      : `${parsed.streetName}, ${parsed.wardOrDistrictHint || 'Việt Nam'}`
    : null;

  const nomStreetUrl = nomStreetQuery
    ? `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        nomStreetQuery
      )}&format=jsonv2&addressdetails=1&countrycodes=vn&accept-language=vi&limit=12`
    : null;

  const photonQuery = detectedRegion
    ? `${parsed.houseNumber ? parsed.streetName : strippedQuery} ${detectedRegion.canonicalCityName}`
    : parsed.houseNumber
      ? parsed.streetName
      : trimmed;

  const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    photonQuery
  )}&lat=${searchAnchor.lat}&lon=${searchAnchor.lng}&limit=10`;

  try {
    const [overpassRes, nomDirectRes, nomStreetRes, photonRes] = await Promise.allSettled([
      parsed.houseNumber
        ? queryOverpassHouseAnchors(parsed.streetName, searchAnchor, signal)
        : Promise.resolve([] as HouseNumberAnchor[]),
      fetch(nomDirectUrl, { signal }).then((r) =>
        r.ok ? (r.json() as Promise<NominatimItem[]>) : []
      ),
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

    const anchors = overpassRes.status === 'fulfilled' ? overpassRes.value : [];
    const directItems = nomDirectRes.status === 'fulfilled' ? nomDirectRes.value : [];
    const streetItems = nomStreetRes.status === 'fulfilled' ? nomStreetRes.value : [];
    const photonFeatures =
      photonRes.status === 'fulfilled' ? photonRes.value.features ?? [] : [];

    const results: SearchPlaceResult[] = [];
    const seenKeys = new Set<string>();

    // Tier 2: Real-Anchored Overpass House Number match or strict bracketed interpolation
    let anchoredMatch: SearchPlaceResult | null = null;
    if (parsed.houseNumber && anchors.length > 0) {
      anchoredMatch = interpolateBetweenRealAnchors(
        anchors,
        parsed.houseNumber,
        parsed.streetName,
        detectedRegion?.canonicalCityName
      );
      if (anchoredMatch) {
        results.push(anchoredMatch);
        seenKeys.add(`${anchoredMatch.name.toLowerCase()}|${(anchoredMatch.ward || '').toLowerCase()}`);
      }
    }

    // Tier 3a: Exact Nominatim direct results
    for (const item of directItems) {
      const lat = parseFloat(item.lat);
      const lng = parseFloat(item.lon);
      const addr = item.address;
      const ward = addr?.suburb || addr?.quarter || addr?.neighbourhood || '';
      const district = addr?.city_district || addr?.district || '';
      const city = addr?.city || addr?.town || addr?.state || '';
      const road = addr?.road || item.name || item.display_name.split(',')[0];
      const hasRealHouse = Boolean(addr?.house_number);
      const name = hasRealHouse ? `${addr!.house_number} ${road}` : road;
      const formattedAddr = normalizeVietnameseAddress(
        [ward, district, city].filter(Boolean).join(', ') || item.display_name
      );
      const key = `${name.toLowerCase()}|${ward.toLowerCase()}|${city.toLowerCase()}`;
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
          precision:
            hasRealHouse || !parsed.houseNumber ? 'exact_verified' : 'street_only',
          precisionNote:
            !hasRealHouse && parsed.houseNumber && !anchoredMatch
              ? `Chưa có dữ liệu số nhà ${parsed.houseNumber} trên bản đồ mở — Chọn đoạn đường hoặc thêm Goong API Key trong Cài đặt`
              : undefined,
        });
      }
    }

    // Tier 3b: Honest multi-ward street segments when house number wasn't found in Overpass/Nominatim
    if (parsed.houseNumber && !anchoredMatch) {
      const wardGroups = new Map<string, NominatimItem>();
      for (const sItem of streetItems) {
        const road = sItem.address?.road || sItem.name || '';
        if (!road) continue;
        const ward =
          sItem.address?.suburb ||
          sItem.address?.quarter ||
          sItem.address?.neighbourhood ||
          sItem.address?.city_district ||
          '';
        const city = sItem.address?.city || sItem.address?.town || sItem.address?.state || '';
        const key = `${road.toLowerCase()}|${ward.toLowerCase()}|${city.toLowerCase()}`;
        if (!wardGroups.has(key) && !seenKeys.has(key)) {
          wardGroups.set(key, sItem);
        }
      }

      for (const [key, sItem] of wardGroups) {
        seenKeys.add(key);
        const road = sItem.address?.road || sItem.name || parsed.streetName;
        const ward = sItem.address?.suburb || sItem.address?.quarter || '';
        const district = sItem.address?.city_district || sItem.address?.district || '';
        const city =
          sItem.address?.city ||
          sItem.address?.town ||
          sItem.address?.state ||
          detectedRegion?.canonicalCityName ||
          '';
        results.push({
          id: `street-${sItem.place_id}`,
          name: road,
          address: normalizeVietnameseAddress([ward, district, city].filter(Boolean).join(', ')),
          coords: { lat: parseFloat(sItem.lat), lng: parseFloat(sItem.lon) },
          ward,
          isInterpolated: false,
          precision: 'street_only',
          precisionNote: `Chưa có dữ liệu số nhà ${parsed.houseNumber} trên bản đồ mở — Chọn đoạn đường hoặc thêm Goong API Key trong Cài đặt`,
        });
      }
    }

    // Tier 3c: Photon suggestions
    for (let idx = 0; idx < photonFeatures.length; idx++) {
      const f = photonFeatures[idx];
      const p = f.properties;
      const [lng, lat] = f.geometry.coordinates;
      const hasRealHouse = Boolean(p.housenumber);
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
          precision: hasRealHouse || !parsed.houseNumber ? 'exact_verified' : 'street_only',
          precisionNote:
            !hasRealHouse && parsed.houseNumber && !anchoredMatch
              ? `Chưa có dữ liệu số nhà ${parsed.houseNumber} trên bản đồ mở`
              : undefined,
        });
      }
    }

    // Sort by proximity to searchAnchor (target province center if specified, else user GPS)
    const pinnedTop = anchoredMatch ? [anchoredMatch] : [];
    const rest = results
      .filter((r) => !anchoredMatch || r.id !== anchoredMatch.id)
      .sort(
        (a, b) =>
          calculateHaversineKm(searchAnchor, a.coords) -
          calculateHaversineKm(searchAnchor, b.coords)
      );

    const tier2Results: SearchPlaceResult[] = [...pinnedTop, ...rest].slice(0, 10).map((r) => ({
      ...r,
      resolutionTier: 'tier2_osm_free',
    }));

    // Evaluate Tier 2 quality: did FREE OSM produce a precise enough match?
    const hasPreciseTier2Match = parsed.houseNumber
      ? tier2Results.some(
          (r) => r.precision === 'exact_verified' || r.precision === 'interpolated_anchored'
        )
      : tier2Results.length > 0;

    if (hasPreciseTier2Match) {
      // STOP AT TIER 2 (0 Goong calls!) and auto-cache top results into IndexedDB
      recordWaterfallTierHit('tier2_osm_free');
      const toCache = tier2Results
        .filter((r) => r.precision !== 'street_only')
        .slice(0, 4)
        .map((r) => ({
          id: r.id,
          name: r.name,
          category: r.category || 'Địa điểm',
          fullAddress: r.address,
          coords: r.coords,
          source: 'osm_cached' as const,
          extraKeywords: trimmed,
        }));
      if (toCache.length > 0) {
        void upsertOfflinePlaces(toCache);
      }
      return tier2Results;
    }

    // Tier 3 (LAST RESORT): Goong Forward Geocode V2 (1 single request!)
    // Only fires when Tier 1 & Tier 2 failed to find an exact/anchored match AND key is configured
    const goongKey = geocoding?.goongApiKey?.trim() || '';
    if (goongKey && canUseGoongQuota()) {
      const fullQueryWithRegion = detectedRegion
        ? `${strippedQuery}, ${detectedRegion.canonicalCityName}, Việt Nam`
        : `${trimmed}, Việt Nam`;
      const goongResults = await fetchGoongForwardGeocodeV2(
        fullQueryWithRegion,
        goongKey,
        signal,
        trimmed
      );
      if (goongResults && goongResults.length > 0) {
        // Put Goong's precise result #1 at the top, keep secondary OSM options below
        return [...goongResults, ...tier2Results].slice(0, 10);
      }
    }

    if (tier2Results.length > 0) {
      recordWaterfallTierHit('tier2_osm_free');
    }
    return tier2Results;
  } catch (err) {
    if ((err as Error).name === 'AbortError') return [];
    return searchOfflinePlaces(trimmed, near, 8);
  }
}

export const searchPlacesWaterfall = searchPlaces;

export function translateOsmCategory(tags?: Record<string, string>): string {
  if (!tags) return 'Vị trí đã ghim';
  const amenity = tags.amenity;
  const tourism = tags.tourism;
  const shop = tags.shop;
  const leisure = tags.leisure;
  const sport = tags.sport;
  const office = tags.office;
  const healthcare = tags.healthcare;
  const building = tags.building;
  const craft = tags.craft;

  if (leisure === 'fitness_centre' || sport === 'fitness' || sport === 'gym') {
    return 'Phòng tập gym • Thể hình';
  }
  if (leisure === 'park' || leisure === 'garden') {
    return 'Công viên • Không gian xanh';
  }
  if (
    leisure === 'sports_centre' ||
    leisure === 'pitch' ||
    leisure === 'swimming_pool' ||
    Boolean(sport)
  ) {
    return 'Trung tâm thể thao';
  }
  if (shop === 'hairdresser' || shop === 'beauty' || shop === 'cosmetics') {
    return 'Salon tóc • Làm đẹp';
  }
  if (shop === 'convenience' || shop === 'supermarket' || shop === 'mall') {
    return 'Cửa hàng tiện lợi • Siêu thị';
  }
  if (amenity === 'restaurant' || amenity === 'fast_food' || amenity === 'food_court') {
    return 'Nhà hàng • Quán ăn';
  }
  if (amenity === 'cafe' || amenity === 'bar' || amenity === 'pub') {
    return 'Quán cà phê';
  }
  if (
    amenity === 'pharmacy' ||
    amenity === 'hospital' ||
    amenity === 'clinic' ||
    amenity === 'dentist' ||
    healthcare
  ) {
    return 'Nhà thuốc • Y tế';
  }
  if (
    amenity === 'school' ||
    amenity === 'kindergarten' ||
    amenity === 'university' ||
    amenity === 'college'
  ) {
    return 'Trường học • Cơ sở giáo dục';
  }
  if (amenity === 'bank' || amenity === 'atm') return 'Ngân hàng';
  if (amenity === 'fuel') return 'Trạm xăng';
  if (amenity === 'parking') return 'Bãi đỗ xe';
  if (
    tourism === 'hotel' ||
    tourism === 'hostel' ||
    tourism === 'guest_house' ||
    tourism === 'resort'
  ) {
    return 'Khách sạn';
  }
  if (tourism === 'attraction' || tourism === 'museum' || tourism === 'viewpoint') {
    return 'Điểm tham quan';
  }
  if (building === 'apartments' || building === 'residential') {
    return 'Chung cư • Khu căn hộ';
  }
  if (shop) return 'Cửa hàng • Mua sắm';
  if (craft) return 'Cơ sở dịch vụ • Sửa chữa';
  if (office || building === 'office' || building === 'commercial') {
    return 'Tòa nhà văn phòng • Công ty';
  }
  if (tags.highway === 'bus_stop') return 'Trạm xe buýt';
  if (building && building !== 'yes') return 'Tòa nhà';
  return 'Địa điểm';
}

function extractOsmContactMeta(tags?: Record<string, string>) {
  if (!tags) return {};
  const openingHours = tags.opening_hours?.trim() || undefined;
  const phone = (tags.phone || tags['contact:phone'] || tags['contact:mobile'])?.trim() || undefined;
  let website =
    (tags.website || tags['contact:website'] || tags['contact:facebook'])?.trim() || undefined;
  if (website && !/^https?:\/\//i.test(website)) {
    website = `https://${website}`;
  }
  return { openingHours, phone, website };
}

function buildAddressFromOsmTags(tags?: Record<string, string>): string {
  if (!tags) return '';
  const houseRoad = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim();
  const rest = [
    tags['addr:suburb'] || tags['addr:quarter'],
    tags['addr:district'] || tags['addr:city_district'],
    tags['addr:city'] || tags['addr:province'],
  ].filter(Boolean);
  return normalizeVietnameseAddress([houseRoad, ...rest].filter(Boolean).join(', '));
}

// Viewport POI cache keyed by ~1km rounded bbox cell
const viewportPoiCache = new Map<string, PlaceDetailData[]>();

export async function fetchViewportPois(
  bounds: { south: number; west: number; north: number; east: number },
  userLocation: GeoPoint,
  signal?: AbortSignal
): Promise<PlaceDetailData[]> {
  const cellKey = `${bounds.south.toFixed(2)},${bounds.west.toFixed(2)},${bounds.north.toFixed(2)},${bounds.east.toFixed(2)}`;
  const cached = viewportPoiCache.get(cellKey);
  if (cached) {
    return cached.map((p) => ({
      ...p,
      distanceMeters: Math.round(calculateHaversineKm(userLocation, p.coords) * 1000),
    }));
  }

  const s = bounds.south.toFixed(5);
  const w = bounds.west.toFixed(5);
  const n = bounds.north.toFixed(5);
  const e = bounds.east.toFixed(5);

  const ql = `[out:json][timeout:6];(node["name"][!"highway"][!"boundary"][!"waterway"][!"railway"](${s},${w},${n},${e});way["name"][!"highway"][!"boundary"][!"waterway"][!"railway"](${s},${w},${n},${e}););out center 220;`;

  const timeoutCtrl = new AbortController();
  const tid = window.setTimeout(() => timeoutCtrl.abort(), 6200);
  const onAbort = () => timeoutCtrl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(ql)}`,
      signal: timeoutCtrl.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { elements?: OverpassElement[] };

    const list: PlaceDetailData[] = [];
    const seen = new Set<string>();

    for (const el of data.elements ?? []) {
      const name = el.tags?.name?.trim();
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (!name || lat == null || lng == null) continue;

      const dedupKey = `${name.toLowerCase()}|${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const coords: GeoPoint = { lat, lng };
      const contact = extractOsmContactMeta(el.tags);
      list.push({
        id: `poi-${el.type}-${el.id}`,
        name,
        category: translateOsmCategory(el.tags),
        fullAddress: buildAddressFromOsmTags(el.tags),
        coords,
        distanceMeters: Math.round(calculateHaversineKm(userLocation, coords) * 1000),
        openingHours: contact.openingHours,
        phone: contact.phone,
        website: contact.website,
        precision: 'exact_verified',
      });
    }

    viewportPoiCache.set(cellKey, list);

    // Silently enrich IndexedDB offline cache with named POIs discovered in viewport
    if (list.length > 0) {
      void upsertOfflinePlaces(
        list.slice(0, 40).map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          fullAddress: p.fullAddress,
          coords: p.coords,
          openingHours: p.openingHours,
          phone: p.phone,
          website: p.website,
          source: 'osm_cached' as const,
        }))
      );
    }

    return list;
  } catch {
    return [];
  } finally {
    window.clearTimeout(tid);
    signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Waterfall Tap-to-Inspect Place (Free Tools First -> Goong Last Resort):
 * - Tier 1 (0ms, 0 API): Checks IndexedDB Offline POI Cache within 30m.
 * - Tier 2 (Free Unlimited): Overpass around:40m for ALL named OSM nodes/ways + Nominatim Reverse.
 *   If a named POI is found -> STOP AT TIER 2, cache in IndexedDB, 0 Goong calls.
 * - Tier 3 (Last Resort — 1 call): ONLY if Tier 2 found NO named POI (generic street/ward only)
 *   AND user configured Goong API Key -> calls Goong Reverse Geocode V2 & caches in IndexedDB.
 */
export async function inspectMapCoordinate(
  coords: GeoPoint,
  userLocation: GeoPoint,
  geocoding?: GeocodingSettings
): Promise<MapTapInspectResult> {
  const distanceFromUserMeters = Math.round(calculateHaversineKm(userLocation, coords) * 1000);

  // Tier 1: Check local IndexedDB offline cache within 30m (0ms, 0 API calls!)
  const offlineHit = findNearbyOfflinePlace(coords.lat, coords.lng, 30);
  if (offlineHit) {
    recordWaterfallTierHit('tier1_offline_cache');
    return {
      coords: offlineHit.coords,
      placeName: offlineHit.name,
      categoryLabel: offlineHit.category || 'Địa điểm Offline',
      fullAddress:
        offlineHit.fullAddress ||
        `${offlineHit.coords.lat.toFixed(5)}°N, ${offlineHit.coords.lng.toFixed(5)}°E`,
      distanceFromUserMeters: Math.round(
        calculateHaversineKm(userLocation, offlineHit.coords) * 1000
      ),
      openingHours: offlineHit.openingHours,
      phone: offlineHit.phone,
      website: offlineHit.website,
      resolutionTier: 'tier1_offline_cache',
    };
  }

  // Offline graceful fallback when no internet
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      coords,
      placeName: 'Vị trí đã ghim (Ngoại tuyến)',
      categoryLabel: 'Tọa độ GPS Offline',
      fullAddress: `${coords.lat.toFixed(5)}°N, ${coords.lng.toFixed(5)}°E`,
      distanceFromUserMeters,
      resolutionTier: 'tier1_offline_cache',
    };
  }

  // Tier 2: FREE Overpass around:40m + Nominatim Reverse (ALWAYS RUNS BEFORE GOONG)
  const overpassQl = `[out:json][timeout:5];(node["name"][!"highway"][!"boundary"](around:40,${coords.lat.toFixed(6)},${coords.lng.toFixed(6)});way["name"][!"highway"][!"boundary"](around:40,${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}););out center 15;`;
  const nomReverseUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}&zoom=18&addressdetails=1&accept-language=vi`;

  const overCtrl = new AbortController();
  const overTimeout = window.setTimeout(() => overCtrl.abort(), 5200);

  try {
    const [overRes, nomRes] = await Promise.allSettled([
      fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(overpassQl)}`,
        signal: overCtrl.signal,
      }).then((r) => (r.ok ? (r.json() as Promise<{ elements?: OverpassElement[] }>) : { elements: [] })),
      fetch(nomReverseUrl).then((r) =>
        r.ok
          ? (r.json() as Promise<{
              name?: string;
              display_name?: string;
              address?: {
                house_number?: string;
                road?: string;
                tourism?: string;
                amenity?: string;
                building?: string;
                suburb?: string;
                quarter?: string;
                neighbourhood?: string;
                city_district?: string;
                district?: string;
                city?: string;
                town?: string;
                state?: string;
              };
            }>)
          : null
      ),
    ]);

    // 1. Find nearest named POI within 40m from Overpass
    let bestPoi: {
      name: string;
      category: string;
      coords: GeoPoint;
      distMeters: number;
      poiHouseRoad: string;
      poiFullAddress: string;
      openingHours?: string;
      phone?: string;
      website?: string;
    } | null = null;
    if (overRes.status === 'fulfilled') {
      for (const el of overRes.value.elements ?? []) {
        const name = el.tags?.name?.trim();
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        if (!name || lat == null || lng == null) continue;
        const d = calculateHaversineKm(coords, { lat, lng }) * 1000;
        if (d <= 40 && (!bestPoi || d < bestPoi.distMeters)) {
          const contact = extractOsmContactMeta(el.tags);
          const poiHouseRoad = [el.tags?.['addr:housenumber'], el.tags?.['addr:street']]
            .filter(Boolean)
            .join(' ')
            .trim();
          bestPoi = {
            name,
            category: translateOsmCategory(el.tags),
            coords: { lat, lng },
            distMeters: d,
            poiHouseRoad,
            poiFullAddress: buildAddressFromOsmTags(el.tags),
            openingHours: contact.openingHours,
            phone: contact.phone,
            website: contact.website,
          };
        }
      }
    }

    // 2. Parse Nominatim Reverse Vietnamese administrative address
    const nomData = nomRes.status === 'fulfilled' ? nomRes.value : null;
    const addr = nomData?.address;
    const houseRoad = [addr?.house_number, addr?.road].filter(Boolean).join(' ').trim();
    const adminParts = [
      addr?.suburb || addr?.quarter || addr?.neighbourhood,
      addr?.city_district || addr?.district,
      addr?.city || addr?.town || addr?.state,
    ].filter(Boolean);

    const fullAddress = normalizeVietnameseAddress(
      [houseRoad, ...adminParts].filter(Boolean).join(', ') ||
        nomData?.display_name ||
        `${coords.lat.toFixed(5)}°N, ${coords.lng.toFixed(5)}°E`
    );

    if (bestPoi) {
      // STOP AT TIER 2 (0 Goong calls!) — found named POI on OSM
      const mergedAddress = bestPoi.poiHouseRoad
        ? normalizeVietnameseAddress([bestPoi.poiHouseRoad, ...adminParts].filter(Boolean).join(', '))
        : bestPoi.poiFullAddress || fullAddress;

      recordWaterfallTierHit('tier2_osm_free');
      void upsertOfflinePlace({
        id: `osm-tap-${bestPoi.coords.lat.toFixed(5)}-${bestPoi.coords.lng.toFixed(5)}`,
        name: bestPoi.name,
        category: bestPoi.category,
        fullAddress: mergedAddress,
        coords: bestPoi.coords,
        openingHours: bestPoi.openingHours,
        phone: bestPoi.phone,
        website: bestPoi.website,
        source: 'osm_cached',
      });

      return {
        coords: bestPoi.coords,
        placeName: bestPoi.name,
        categoryLabel: bestPoi.category,
        fullAddress: mergedAddress,
        distanceFromUserMeters: Math.round(calculateHaversineKm(userLocation, bestPoi.coords) * 1000),
        openingHours: bestPoi.openingHours,
        phone: bestPoi.phone,
        website: bestPoi.website,
        resolutionTier: 'tier2_osm_free',
      };
    }

    // Tier 3 (LAST RESORT): No named POI found in OSM -> call Goong Reverse Geocode V2 if key exists
    const goongKey = geocoding?.goongApiKey?.trim() || '';
    if (goongKey && canUseGoongQuota()) {
      const goongRev = await fetchGoongReverseGeocode(coords, goongKey);
      if (goongRev) {
        return {
          coords: goongRev.coords,
          placeName: goongRev.placeName,
          categoryLabel: 'Địa điểm Goong',
          fullAddress: goongRev.fullAddress,
          distanceFromUserMeters: Math.round(
            calculateHaversineKm(userLocation, goongRev.coords) * 1000
          ),
          resolutionTier: 'tier3_goong_precision',
        };
      }
    }

    recordWaterfallTierHit('tier2_osm_free');
    const fallbackName =
      addr?.tourism ||
      addr?.amenity ||
      addr?.building ||
      nomData?.name ||
      houseRoad ||
      adminParts[0] ||
      'Vị trí đã ghim';

    return {
      coords,
      placeName: fallbackName,
      categoryLabel: houseRoad ? 'Địa chỉ đường phố' : 'Vị trí đã ghim',
      fullAddress,
      distanceFromUserMeters,
      resolutionTier: 'tier2_osm_free',
    };
  } catch {
    return {
      coords,
      placeName: 'Vị trí đã ghim',
      categoryLabel: 'Tọa độ GPS',
      fullAddress: `${coords.lat.toFixed(5)}°N, ${coords.lng.toFixed(5)}°E`,
      distanceFromUserMeters,
      resolutionTier: 'tier2_osm_free',
    };
  } finally {
    window.clearTimeout(overTimeout);
  }
}

export const inspectCoordinateWaterfall = inspectMapCoordinate;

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
