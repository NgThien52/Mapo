import type { AppSettings, PhotoCheckIn, PhotoComment } from '../types/mapo';

const DB_NAME = 'mapo_storage_db';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photo_checkins';

const KEY_SETTINGS = 'mapo_settings_v1';
const KEY_PHOTOS_FALLBACK = 'mapo_photos_fallback_v1';
const KEY_COMMENTS = 'mapo_comments_v1';
const KEY_DISTANCE_KM = 'mapo_total_distance_km_v1';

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
  soundEnabled: true,
  userName: 'Bạn (Mapo Explorer)',
  userAvatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=MapoExplorer&backgroundColor=b6e3f4',
};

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
    // Strip large videoDataUrl blobs from localStorage fallback to prevent QuotaExceededError
    const compact = photos.slice(0, 12).map((p) => ({
      ...p,
      videoDataUrl: p.mediaType === 'video' ? undefined : p.videoDataUrl,
    }));
    localStorage.setItem(KEY_PHOTOS_FALLBACK, JSON.stringify(compact));
  } catch {
    // Ignore quota errors gracefully
  }
}

export async function loadStoredPhotos(): Promise<PhotoCheckIn[] | null> {
  try {
    const db = await openDatabase();
    return await new Promise<PhotoCheckIn[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const store = tx.objectStore(STORE_PHOTOS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = ((req.result as PhotoCheckIn[]) ?? []).map(normalizePhoto);
        if (list.length === 0) {
          resolve(null);
        } else {
          resolve(list.sort((a, b) => b.timestamp - a.timestamp));
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(KEY_PHOTOS_FALLBACK);
      if (!raw) return null;
      const parsed = (JSON.parse(raw) as PhotoCheckIn[]).map(normalizePhoto);
      return parsed.length > 0 ? parsed : null;
    } catch {
      return null;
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
      const merged = [normalized, ...(current ?? []).filter((p) => p.id !== normalized.id)];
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

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      themeMode,
      mapBaseType,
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
    const val = raw ? parseFloat(raw) : 148.6;
    return Number.isFinite(val) ? val : 148.6;
  } catch {
    return 148.6;
  }
}

export function saveTotalDistanceKm(km: number): void {
  try {
    localStorage.setItem(KEY_DISTANCE_KM, km.toFixed(2));
  } catch {
    // Ignore
  }
}
