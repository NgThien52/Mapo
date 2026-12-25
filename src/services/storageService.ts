import type {
  AppSettings,
  FriendConnection,
  PhotoCheckIn,
  PhotoComment,
  UserIdentity,
} from '../types/mapo';

const DB_NAME = 'mapo_storage_db';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photo_checkins';

const KEY_SETTINGS = 'mapo_settings_v1';
const KEY_PHOTOS_FALLBACK = 'mapo_photos_fallback_v1';
const KEY_COMMENTS = 'mapo_comments_v1';
const KEY_DISTANCE_KM = 'mapo_total_distance_km_v1';
const KEY_USER_IDENTITY = 'mapo_user_identity_v1';
const KEY_REAL_FRIENDS = 'mapo_real_friends_v1';
const KEY_UI_TEXT_SCALE = 'mapo_ui_text_scale';
const KEY_GEOCODING_API = 'mapo_geocoding_settings_v1';

const LEGACY_MOCK_IDS = new Set([
  'photo-hcm-1',
  'photo-hcm-2',
  'photo-hcm-3',
  'photo-dalat-1',
  'photo-vungtau-1',
]);

const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'system',
  mapBaseType: 'default',
  overlays: {
    traffic: false,
    photoPins: true,
    friendRadar: true,
    scenicAlerts: true,
  },
  distanceUnit: 'metric',
  uiTextScale: 'standard',
  geocoding: {
    provider: 'free_hybrid',
    goongApiKey: '',
  },
  soundEnabled: true,
  userName: 'Mapo Explorer',
  userAvatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=MapoExplorer&backgroundColor=b6e3f4',
};

function isLegacyMockPhoto(item: PhotoCheckIn): boolean {
  return LEGACY_MOCK_IDS.has(item.id) || item.id.startsWith('photo-demo-');
}

function normalizePhoto(item: PhotoCheckIn): PhotoCheckIn {
  return {
    ...item,
    mediaType: item.mediaType ?? 'image',
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function saveFallbackToLocalStorage(photos: PhotoCheckIn[]): void {
  try {
    const compact = photos.slice(0, 12).map((p) => ({
      ...p,
      videoDataUrl: p.mediaType === 'video' ? undefined : p.videoDataUrl,
    }));
    localStorage.setItem(KEY_PHOTOS_FALLBACK, JSON.stringify(compact));
  } catch {
    // Ignore quota errors gracefully
  }
}

/**
 * Loads ONLY real user & real-friend check-ins from IndexedDB (filters out any legacy seeded mock entries).
 */
export async function loadStoredPhotos(): Promise<PhotoCheckIn[]> {
  try {
    const db = await openDatabase();
    const list = await new Promise<PhotoCheckIn[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const store = tx.objectStore(STORE_PHOTOS);
      const req = store.getAll();
      req.onsuccess = () => {
        resolve(((req.result as PhotoCheckIn[]) ?? []).map(normalizePhoto));
      };
      req.onerror = () => reject(req.error);
    });

    const realOnly = list.filter((p) => !isLegacyMockPhoto(p));
    if (realOnly.length !== list.length) {
      await saveAllPhotos(realOnly);
    }
    return realOnly.sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    try {
      const raw = localStorage.getItem(KEY_PHOTOS_FALLBACK);
      if (!raw) return [];
      const parsed = (JSON.parse(raw) as PhotoCheckIn[])
        .map(normalizePhoto)
        .filter((p) => !isLegacyMockPhoto(p));
      return parsed.sort((a, b) => b.timestamp - a.timestamp);
    } catch {
      return [];
    }
  }
}

export async function saveAllPhotos(photos: PhotoCheckIn[]): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      const store = tx.objectStore(STORE_PHOTOS);
      store.clear();
      for (const photo of photos) {
        store.put(normalizePhoto(photo));
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    saveFallbackToLocalStorage(photos);
  }
}

export async function upsertPhoto(photo: PhotoCheckIn): Promise<void> {
  const normalized = normalizePhoto(photo);
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      tx.objectStore(STORE_PHOTOS).put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const current = await loadStoredPhotos();
      const merged = [normalized, ...current.filter((p) => p.id !== normalized.id)];
      saveFallbackToLocalStorage(merged);
    } catch {
      // Ignore
    }
  }
}

export async function deleteCheckIn(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      tx.objectStore(STORE_PHOTOS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback below
  }

  try {
    const raw = localStorage.getItem(KEY_PHOTOS_FALLBACK);
    if (raw) {
      const parsed = JSON.parse(raw) as PhotoCheckIn[];
      const filtered = parsed.filter((p) => p.id !== id);
      localStorage.setItem(KEY_PHOTOS_FALLBACK, JSON.stringify(filtered));
    }
  } catch {
    // Ignore
  }
}

export function loadUserIdentity(): UserIdentity | null {
  try {
    const raw = localStorage.getItem(KEY_USER_IDENTITY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserIdentity>;
    if (!parsed.id || !parsed.friendCode) return null;
    return {
      id: parsed.id,
      friendCode: parsed.friendCode,
      displayName: parsed.displayName || 'Mapo Explorer',
      avatarUrl:
        parsed.avatarUrl ||
        'https://api.dicebear.com/9.x/notionists/svg?seed=MapoExplorer&backgroundColor=b6e3f4',
      shareLiveLocation: parsed.shareLiveLocation ?? true,
      createdAt: parsed.createdAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveUserIdentity(identity: UserIdentity): void {
  try {
    localStorage.setItem(KEY_USER_IDENTITY, JSON.stringify(identity));
  } catch {
    // Ignore
  }
}

export function loadRealFriends(): FriendConnection[] {
  try {
    const raw = localStorage.getItem(KEY_REAL_FRIENDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FriendConnection[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRealFriends(friends: FriendConnection[]): void {
  try {
    localStorage.setItem(KEY_REAL_FRIENDS, JSON.stringify(friends));
  } catch {
    // Ignore
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings> & { mapStyle?: string };

    let themeMode = parsed.themeMode ?? DEFAULT_SETTINGS.themeMode;
    let mapBaseType = parsed.mapBaseType ?? DEFAULT_SETTINGS.mapBaseType;
    if (!parsed.themeMode && parsed.mapStyle === 'dark') {
      themeMode = 'dark';
    }
    if (!parsed.mapBaseType && parsed.mapStyle === 'satellite') {
      mapBaseType = 'satellite';
    }

    const storedTextScale = localStorage.getItem(KEY_UI_TEXT_SCALE);
    const uiTextScale =
      parsed.uiTextScale === 'large' || storedTextScale === 'large' ? 'large' : 'standard';

    let geocoding = { ...DEFAULT_SETTINGS.geocoding, ...(parsed.geocoding ?? {}) };
    try {
      const geoRaw = localStorage.getItem(KEY_GEOCODING_API);
      if (geoRaw) {
        geocoding = { ...geocoding, ...(JSON.parse(geoRaw) as Partial<AppSettings['geocoding']>) };
      }
    } catch {
      // Ignore
    }

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      themeMode,
      mapBaseType,
      uiTextScale,
      geocoding,
      overlays: {
        ...DEFAULT_SETTINGS.overlays,
        ...(parsed.overlays ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
    localStorage.setItem(KEY_UI_TEXT_SCALE, settings.uiTextScale);
    localStorage.setItem(KEY_GEOCODING_API, JSON.stringify(settings.geocoding));
  } catch {
    // Ignore
  }
}

export function loadComments(): Record<string, PhotoComment[]> {
  try {
    const raw = localStorage.getItem(KEY_COMMENTS);
    return raw ? (JSON.parse(raw) as Record<string, PhotoComment[]>) : {};
  } catch {
    return {};
  }
}

export function saveComments(comments: Record<string, PhotoComment[]>): void {
  try {
    localStorage.setItem(KEY_COMMENTS, JSON.stringify(comments));
  } catch {
    // Ignore
  }
}

export function loadTotalDistanceKm(): number {
  try {
    const raw = localStorage.getItem(KEY_DISTANCE_KM);
    const val = raw ? parseFloat(raw) : 0;
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

export function saveTotalDistanceKm(km: number): void {
  try {
    localStorage.setItem(KEY_DISTANCE_KM, km.toFixed(2));
  } catch {
    // Ignore
  }
}
