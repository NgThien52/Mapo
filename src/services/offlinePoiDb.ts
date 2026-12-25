import type {
  DailyGoongQuotaState,
  DataResolutionTier,
  GeoPoint,
  OfflineCachedPlace,
  SearchPlaceResult,
  WaterfallLookupStats,
} from '../types/mapo';
import { buildSeedOfflinePlaces } from '../data/offlineSeedPois';

const DB_NAME = 'mapo_offline_pois_db';
const DB_VERSION = 1;
const STORE_NAME = 'places';
const MAX_STORED_PLACES = 5000;
const QUOTA_STORAGE_KEY = 'mapo_goong_daily_quota_v1';
const WATERFALL_STATS_KEY = 'mapo_waterfall_stats_v1';
export const GOONG_DAILY_LIMIT = 1000;
export const GOONG_SAFE_CUTOFF = 990;

let dbPromise: Promise<IDBDatabase | null> | null = null;
let ramMirror: Map<string, OfflineCachedPlace> = new Map();
let isInitialized = false;
let initPromise: Promise<void> | null = null;

type QuotaListener = (state: DailyGoongQuotaState) => void;
const quotaListeners = new Set<QuotaListener>();

export function normalizeVietnameseText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function notifyQuotaListeners(state: DailyGoongQuotaState) {
  quotaListeners.forEach((cb) => {
    try {
      cb(state);
    } catch {
      // Ignore subscriber error
    }
  });
}

export function subscribeGoongQuota(cb: QuotaListener): () => void {
  quotaListeners.add(cb);
  return () => {
    quotaListeners.delete(cb);
  };
}

export function getDailyGoongQuota(): DailyGoongQuotaState {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(QUOTA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyGoongQuotaState>;
      if (parsed.dateKey === today) {
        return {
          dateKey: today,
          callsToday: typeof parsed.callsToday === 'number' ? parsed.callsToday : 0,
          savedByCacheCount:
            typeof parsed.savedByCacheCount === 'number' ? parsed.savedByCacheCount : 0,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }

  const fresh: DailyGoongQuotaState = {
    dateKey: today,
    callsToday: 0,
    savedByCacheCount: 0,
  };
  try {
    localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore
  }
  return fresh;
}

function saveDailyGoongQuota(next: DailyGoongQuotaState): DailyGoongQuotaState {
  try {
    localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  notifyQuotaListeners(next);
  return next;
}

export function incrementGoongCalls(delta = 1): DailyGoongQuotaState {
  const current = getDailyGoongQuota();
  return saveDailyGoongQuota({
    ...current,
    callsToday: current.callsToday + delta,
  });
}

export function incrementSavedByCache(delta = 1): DailyGoongQuotaState {
  const current = getDailyGoongQuota();
  return saveDailyGoongQuota({
    ...current,
    savedByCacheCount: current.savedByCacheCount + delta,
  });
}

export function canUseGoongQuota(): boolean {
  return getDailyGoongQuota().callsToday < GOONG_SAFE_CUTOFF;
}

export function getWaterfallLookupStats(): WaterfallLookupStats {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(WATERFALL_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WaterfallLookupStats>;
      if (parsed.dateKey === today) {
        return {
          dateKey: today,
          tier1CacheHits:
            typeof parsed.tier1CacheHits === 'number' ? parsed.tier1CacheHits : 0,
          tier2OsmFreeHits:
            typeof parsed.tier2OsmFreeHits === 'number' ? parsed.tier2OsmFreeHits : 0,
          tier3GoongCalls:
            typeof parsed.tier3GoongCalls === 'number' ? parsed.tier3GoongCalls : 0,
        };
      }
    }
  } catch {
    // Ignore
  }
  const fresh: WaterfallLookupStats = {
    dateKey: today,
    tier1CacheHits: 0,
    tier2OsmFreeHits: 0,
    tier3GoongCalls: 0,
  };
  try {
    localStorage.setItem(WATERFALL_STATS_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore
  }
  return fresh;
}

export function recordWaterfallTierHit(tier: DataResolutionTier): WaterfallLookupStats {
  const current = getWaterfallLookupStats();
  const next: WaterfallLookupStats = {
    ...current,
    tier1CacheHits:
      current.tier1CacheHits + (tier === 'tier1_offline_cache' ? 1 : 0),
    tier2OsmFreeHits:
      current.tier2OsmFreeHits + (tier === 'tier2_osm_free' ? 1 : 0),
    tier3GoongCalls:
      current.tier3GoongCalls + (tier === 'tier3_goong_precision' ? 1 : 0),
  };
  try {
    localStorage.setItem(WATERFALL_STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  if (tier === 'tier1_offline_cache' || tier === 'tier2_osm_free') {
    incrementSavedByCache(1);
  } else {
    notifyQuotaListeners(getDailyGoongQuota());
  }
  return next;
}

function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
          store.createIndex('source', 'source', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function loadAllFromDb(db: IDBDatabase): Promise<OfflineCachedPlace[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as OfflineCachedPlace[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function putPlacesToDb(db: IDBDatabase, places: OfflineCachedPlace[]): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const p of places) {
        store.put(p);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function deleteIdsFromDb(db: IDBDatabase, ids: string[]): Promise<void> {
  if (ids.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function ensureRamSeededSync() {
  if (ramMirror.size === 0) {
    const seeds = buildSeedOfflinePlaces(normalizeVietnameseText);
    for (const s of seeds) {
      ramMirror.set(s.id, s);
    }
  }
}

export function initOfflinePoiDb(): Promise<void> {
  ensureRamSeededSync();
  if (isInitialized) return Promise.resolve();
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = await openOfflineDb();
    const seeds = buildSeedOfflinePlaces(normalizeVietnameseText);
    for (const s of seeds) {
      if (!ramMirror.has(s.id)) {
        ramMirror.set(s.id, s);
      }
    }

    if (db) {
      const existing = await loadAllFromDb(db);
      for (const item of existing) {
        ramMirror.set(item.id, item);
      }
      const existingIds = new Set(existing.map((e) => e.id));
      const missingSeeds = seeds.filter((s) => !existingIds.has(s.id));
      if (missingSeeds.length > 0) {
        await putPlacesToDb(db, missingSeeds);
      }
    }

    isInitialized = true;
  })();

  return initPromise;
}

export async function upsertOfflinePlace(
  input: Omit<OfflineCachedPlace, 'normalizedSearchText' | 'updatedAt'> & {
    extraKeywords?: string;
    updatedAt?: number;
  }
): Promise<void> {
  ensureRamSeededSync();
  if (!input.name.trim()) return;
  if (!Number.isFinite(input.coords.lat) || !Number.isFinite(input.coords.lng)) return;

  const entry: OfflineCachedPlace = {
    id: input.id,
    name: input.name.trim(),
    normalizedSearchText: normalizeVietnameseText(
      `${input.name} ${input.fullAddress} ${input.category} ${input.extraKeywords ?? ''}`
    ),
    category: input.category || 'Địa điểm',
    fullAddress: input.fullAddress || '',
    coords: { lat: input.coords.lat, lng: input.coords.lng },
    openingHours: input.openingHours,
    phone: input.phone,
    website: input.website,
    source: input.source,
    updatedAt: input.updatedAt ?? Date.now(),
  };

  ramMirror.set(entry.id, entry);

  // Prune oldest non-seed entries if exceeding MAX_STORED_PLACES
  const idsToDelete: string[] = [];
  if (ramMirror.size > MAX_STORED_PLACES) {
    const nonSeeds = Array.from(ramMirror.values())
      .filter((p) => p.source !== 'seed_offline')
      .sort((a, b) => a.updatedAt - b.updatedAt);
    const excess = ramMirror.size - MAX_STORED_PLACES;
    for (let i = 0; i < Math.min(excess, nonSeeds.length); i++) {
      ramMirror.delete(nonSeeds[i].id);
      idsToDelete.push(nonSeeds[i].id);
    }
  }

  const db = await openOfflineDb();
  if (db) {
    await putPlacesToDb(db, [entry]);
    if (idsToDelete.length > 0) {
      await deleteIdsFromDb(db, idsToDelete);
    }
  }
}

export async function upsertOfflinePlaces(
  inputs: Array<
    Omit<OfflineCachedPlace, 'normalizedSearchText' | 'updatedAt'> & {
      extraKeywords?: string;
    }
  >
): Promise<void> {
  ensureRamSeededSync();
  if (inputs.length === 0) return;

  const now = Date.now();
  const entries: OfflineCachedPlace[] = [];
  for (const input of inputs) {
    if (!input.name.trim()) continue;
    if (!Number.isFinite(input.coords.lat) || !Number.isFinite(input.coords.lng)) continue;
    const entry: OfflineCachedPlace = {
      id: input.id,
      name: input.name.trim(),
      normalizedSearchText: normalizeVietnameseText(
        `${input.name} ${input.fullAddress} ${input.category} ${input.extraKeywords ?? ''}`
      ),
      category: input.category || 'Địa điểm',
      fullAddress: input.fullAddress || '',
      coords: { lat: input.coords.lat, lng: input.coords.lng },
      openingHours: input.openingHours,
      phone: input.phone,
      website: input.website,
      source: input.source,
      updatedAt: now,
    };
    ramMirror.set(entry.id, entry);
    entries.push(entry);
  }

  const db = await openOfflineDb();
  if (db && entries.length > 0) {
    await putPlacesToDb(db, entries);
  }
}

function toSearchPlaceResult(p: OfflineCachedPlace): SearchPlaceResult {
  return {
    id: p.id,
    name: p.name,
    address: p.fullAddress,
    coords: p.coords,
    category: p.category,
    openingHours: p.openingHours,
    phone: p.phone,
    website: p.website,
    precision: 'exact_verified',
    isOfflineCache: true,
    offlineSource: p.source,
    resolutionTier: 'tier1_offline_cache',
  };
}

/**
 * Ultra-fast (< 5ms) accent-insensitive Vietnamese offline search over RAM-mirrored IndexedDB.
 * Uses 0 network requests and 0 API quota.
 */
export function searchOfflinePlaces(
  query: string,
  near?: GeoPoint,
  limit = 6
): SearchPlaceResult[] {
  ensureRamSeededSync();
  const normQuery = normalizeVietnameseText(query);
  if (normQuery.length < 2) return [];

  const tokens = normQuery.split(' ').filter(Boolean);
  const scored: Array<{ place: OfflineCachedPlace; score: number }> = [];

  for (const place of ramMirror.values()) {
    const normName = normalizeVietnameseText(place.name);
    const haystack = place.normalizedSearchText;

    let allTokensMatch = true;
    for (const t of tokens) {
      if (!haystack.includes(t)) {
        allTokensMatch = false;
        break;
      }
    }
    if (!allTokensMatch) continue;

    let score = 0;
    if (normName === normQuery) score += 120;
    else if (normName.startsWith(normQuery)) score += 85;
    else if (normName.includes(normQuery)) score += 60;
    else if (haystack.includes(normQuery)) score += 40;
    else score += 25;

    // Slightly favor user's own cached Goong/OSM lookups over generic seeds
    if (place.source === 'goong_cached') score += 14;
    else if (place.source === 'osm_cached') score += 8;

    if (near) {
      const distKm = haversineMeters(near, place.coords) / 1000;
      score += Math.max(0, 15 - distKm * 0.4);
    }

    scored.push({ place, score });
  }

  scored.sort((a, b) => b.score - a.score || b.place.updatedAt - a.place.updatedAt);
  return scored.slice(0, limit).map((s) => toSearchPlaceResult(s.place));
}

/**
 * Checks if an explicit search query already has a verified exact match in IndexedDB
 * (cached from a previous Goong/OSM search) so submitting costs 0 API calls.
 */
export function findExactCachedSearchResults(
  query: string,
  near?: GeoPoint
): SearchPlaceResult[] {
  ensureRamSeededSync();
  const normQuery = normalizeVietnameseText(query);
  if (normQuery.length < 2) return [];

  const matches: OfflineCachedPlace[] = [];
  for (const place of ramMirror.values()) {
    const normName = normalizeVietnameseText(place.name);
    const normCombined = normalizeVietnameseText(`${place.name} ${place.fullAddress}`);
    if (
      normName === normQuery ||
      (place.source !== 'seed_offline' &&
        (normName.includes(normQuery) || normCombined.includes(normQuery)))
    ) {
      matches.push(place);
    }
  }

  if (matches.length === 0) return [];
  if (near) {
    matches.sort(
      (a, b) => haversineMeters(near, a.coords) - haversineMeters(near, b.coords)
    );
  }
  return matches.slice(0, 6).map(toSearchPlaceResult);
}

/**
 * Checks IndexedDB/RAM mirror for a known place within radiusMeters (default 30m)
 * when tapping on the map. Returns immediately (0ms, 0 API calls).
 */
export function findNearbyOfflinePlace(
  lat: number,
  lng: number,
  radiusMeters = 30
): OfflineCachedPlace | null {
  ensureRamSeededSync();
  const target: GeoPoint = { lat, lng };
  let best: OfflineCachedPlace | null = null;
  let bestDist = Infinity;

  for (const place of ramMirror.values()) {
    // Prefer real cached POIs or landmarks within radiusMeters
    const d = haversineMeters(target, place.coords);
    if (d <= radiusMeters && d < bestDist) {
      bestDist = d;
      best = place;
    }
  }
  return best;
}

export function getOfflineCacheStats(): {
  totalCount: number;
  cachedCount: number;
  seedCount: number;
} {
  ensureRamSeededSync();
  let cachedCount = 0;
  let seedCount = 0;
  for (const p of ramMirror.values()) {
    if (p.source === 'seed_offline') seedCount++;
    else cachedCount++;
  }
  return {
    totalCount: ramMirror.size,
    cachedCount,
    seedCount,
  };
}

export async function clearOfflineCachedPlaces(): Promise<number> {
  ensureRamSeededSync();
  const toDelete: string[] = [];
  for (const [id, p] of ramMirror.entries()) {
    if (p.source !== 'seed_offline') {
      toDelete.push(id);
      ramMirror.delete(id);
    }
  }
  const db = await openOfflineDb();
  if (db && toDelete.length > 0) {
    await deleteIdsFromDb(db, toDelete);
  }
  return toDelete.length;
}
