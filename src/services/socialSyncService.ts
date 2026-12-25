import type {
  FriendConnection,
  FriendProfile,
  GeoPoint,
  PhotoCheckIn,
  UserIdentity,
} from '../types/mapo';
import { loadRealFriends, loadUserIdentity, saveRealFriends, saveUserIdentity } from './storageService';

const BROADCAST_CHANNEL_NAME = 'mapo_social_sync_v1';
const LOCAL_DIRECTORY_KEY = 'mapo_local_directory_v1';

const FIREBASE_DB_URL: string | undefined = (
  import.meta.env?.VITE_FIREBASE_DATABASE_URL as string | undefined
)?.replace(/\/+$/, '');

export const AVATAR_PRESETS = [
  'https://api.dicebear.com/9.x/notionists/svg?seed=MapoExplorer&backgroundColor=b6e3f4',
  'https://api.dicebear.com/9.x/notionists/svg?seed=SkyTraveler&backgroundColor=fde68a',
  'https://api.dicebear.com/9.x/notionists/svg?seed=SaigonVibe&backgroundColor=c7d2fe',
  'https://api.dicebear.com/9.x/notionists/svg?seed=DalatPine&backgroundColor=bbf7d0',
  'https://api.dicebear.com/9.x/notionists/svg?seed=SunsetWave&backgroundColor=fecdd3',
  'https://api.dicebear.com/9.x/notionists/svg?seed=CompassPro&backgroundColor=fed7aa',
];

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mapo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MAPO-${suffix}`;
}

export function normalizeFriendCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('MAPO-')) return cleaned;
  if (cleaned.startsWith('MAPO') && cleaned.length === 8) {
    return `MAPO-${cleaned.slice(4)}`;
  }
  if (/^[A-Z0-9]{4}$/.test(cleaned)) {
    return `MAPO-${cleaned}`;
  }
  return cleaned;
}

export function isValidFriendCode(code: string): boolean {
  return /^MAPO-[A-Z0-9]{4,6}$/.test(code);
}

export function getOrCreateUserIdentity(): UserIdentity {
  const existing = loadUserIdentity();
  if (existing) {
    registerInLocalDirectory(existing);
    return existing;
  }

  const friendCode = generateFriendCode();
  const identity: UserIdentity = {
    id: generateUuid(),
    friendCode,
    displayName: 'Mapo Explorer',
    avatarUrl: AVATAR_PRESETS[0],
    shareLiveLocation: true,
    createdAt: Date.now(),
  };
  saveUserIdentity(identity);
  registerInLocalDirectory(identity);
  return identity;
}

export function updateUserIdentity(patch: Partial<UserIdentity>): UserIdentity {
  const current = getOrCreateUserIdentity();
  const next: UserIdentity = {
    ...current,
    ...patch,
  };
  saveUserIdentity(next);
  registerInLocalDirectory(next);
  syncIdentityToFirebase(next);
  return next;
}

export function buildInviteUrl(friendCode: string): string {
  try {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?invite=${encodeURIComponent(friendCode)}`;
  } catch {
    return `https://ngthien52.github.io/Mapo/?invite=${encodeURIComponent(friendCode)}`;
  }
}

export function parseInviteCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('invite');
    if (!invite) return null;
    const normalized = normalizeFriendCode(invite);
    return isValidFriendCode(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export function clearInviteParamFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('invite')) {
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // Ignore
  }
}

interface DirectoryEntry {
  id: string;
  friendCode: string;
  displayName: string;
  avatarUrl: string;
  shareLiveLocation: boolean;
  coords?: GeoPoint;
  speedKmh?: number;
  updatedAt: number;
}

function readLocalDirectory(): Record<string, DirectoryEntry> {
  try {
    const raw = localStorage.getItem(LOCAL_DIRECTORY_KEY);
    return raw ? (JSON.parse(raw) as Record<string, DirectoryEntry>) : {};
  } catch {
    return {};
  }
}

function registerInLocalDirectory(
  identity: UserIdentity,
  coords?: GeoPoint,
  speedKmh = 0
): void {
  try {
    const dir = readLocalDirectory();
    dir[identity.friendCode] = {
      id: identity.id,
      friendCode: identity.friendCode,
      displayName: identity.displayName,
      avatarUrl: identity.avatarUrl,
      shareLiveLocation: identity.shareLiveLocation,
      coords: identity.shareLiveLocation ? coords ?? dir[identity.friendCode]?.coords : undefined,
      speedKmh,
      updatedAt: Date.now(),
    };
    localStorage.setItem(LOCAL_DIRECTORY_KEY, JSON.stringify(dir));
  } catch {
    // Ignore
  }
}

async function syncIdentityToFirebase(
  identity: UserIdentity,
  coords?: GeoPoint,
  speedKmh = 0
): Promise<void> {
  if (!FIREBASE_DB_URL) return;
  try {
    const payload: DirectoryEntry = {
      id: identity.id,
      friendCode: identity.friendCode,
      displayName: identity.displayName,
      avatarUrl: identity.avatarUrl,
      shareLiveLocation: identity.shareLiveLocation,
      coords: identity.shareLiveLocation ? coords : undefined,
      speedKmh,
      updatedAt: Date.now(),
    };
    await fetch(`${FIREBASE_DB_URL}/mapo_users/${encodeURIComponent(identity.friendCode)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Offline-first: ignore transient Firebase errors
  }
}

async function lookupUserByCode(code: string): Promise<DirectoryEntry | null> {
  // 1. Try Firebase Realtime Database if configured via VITE_FIREBASE_DATABASE_URL
  if (FIREBASE_DB_URL) {
    try {
      const res = await fetch(
        `${FIREBASE_DB_URL}/mapo_users/${encodeURIComponent(code)}.json`
      );
      if (res.ok) {
        const remote = (await res.json()) as DirectoryEntry | null;
        if (remote && remote.friendCode) {
          return remote;
        }
      }
    } catch {
      // Fall through to local directory
    }
  }

  // 2. Check local directory (same browser/device tabs)
  const dir = readLocalDirectory();
  return dir[code] ?? null;
}

export async function addFriendByCode(
  me: UserIdentity,
  rawCode: string,
  existingFriends: FriendConnection[]
): Promise<{ ok: boolean; friend?: FriendConnection; error?: string }> {
  const code = normalizeFriendCode(rawCode);
  if (!isValidFriendCode(code)) {
    return {
      ok: false,
      error: 'Mã kết bạn không hợp lệ. Định dạng đúng là MAPO-XXXX (ví dụ MAPO-7391).',
    };
  }

  if (code === me.friendCode) {
    return {
      ok: false,
      error: 'Đây là mã kết bạn của chính bạn. Hãy nhập mã của bạn bè!',
    };
  }

  if (existingFriends.some((f) => f.friendCode === code)) {
    return {
      ok: false,
      error: `Bạn đã kết nối với ${code} rồi.`,
    };
  }

  const found = await lookupUserByCode(code);

  const newFriend: FriendConnection = found
    ? {
        friendId: found.id,
        friendCode: found.friendCode,
        displayName: found.displayName,
        avatarUrl: found.avatarUrl,
        statusText: found.shareLiveLocation
          ? 'Đang chia sẻ vị trí trực tiếp'
          : 'Đã kết bạn • Chưa chia sẻ vị trí',
        isMoving: (found.speedKmh ?? 0) > 3,
        speedKmh: Math.round(found.speedKmh ?? 0),
        coords: found.shareLiveLocation ? found.coords : undefined,
        lastUpdated: found.updatedAt || Date.now(),
        shareLocationEnabled: found.shareLiveLocation,
      }
    : {
        friendId: `friend-${code.toLowerCase()}`,
        friendCode: code,
        displayName: `Bạn ${code}`,
        avatarUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(code)}&backgroundColor=bae6fd`,
        statusText: 'Đã gửi kết nối • Chờ bạn bè trực tuyến',
        isMoving: false,
        speedKmh: 0,
        coords: undefined,
        lastUpdated: Date.now(),
        shareLocationEnabled: false,
      };

  const nextList = [newFriend, ...existingFriends];
  saveRealFriends(nextList);

  // Notify other tabs via BroadcastChannel
  postChannelMessage({
    type: 'FRIEND_CONNECT',
    from: me,
    toCode: code,
  });

  return { ok: true, friend: newFriend };
}

export function removeFriendConnection(
  friendId: string,
  existingFriends: FriendConnection[]
): FriendConnection[] {
  const next = existingFriends.filter((f) => f.friendId !== friendId);
  saveRealFriends(next);
  return next;
}

type SyncChannelMessage =
  | {
      type: 'PRESENCE';
      identity: UserIdentity;
      coords?: GeoPoint;
      speedKmh: number;
    }
  | {
      type: 'CHECKIN';
      fromCode: string;
      photo: PhotoCheckIn;
    }
  | {
      type: 'FRIEND_CONNECT';
      from: UserIdentity;
      toCode: string;
    };

function postChannelMessage(msg: SyncChannelMessage): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.postMessage(msg);
      ch.close();
    }
  } catch {
    // Ignore unsupported environments
  }
}

export function broadcastMyPresence(
  me: UserIdentity,
  coords: GeoPoint | undefined,
  speedKmh = 0
): void {
  registerInLocalDirectory(me, coords, speedKmh);
  syncIdentityToFirebase(me, coords, speedKmh);
  postChannelMessage({
    type: 'PRESENCE',
    identity: me,
    coords: me.shareLiveLocation ? coords : undefined,
    speedKmh,
  });
}

export function broadcastMyCheckIn(me: UserIdentity, photo: PhotoCheckIn): void {
  postChannelMessage({
    type: 'CHECKIN',
    fromCode: me.friendCode,
    photo,
  });
}

export function subscribeSocialSync(
  me: UserIdentity,
  onFriendUpdated: (friend: FriendConnection) => void,
  onFriendCheckIn: (photo: PhotoCheckIn) => void
): () => void {
  let channel: BroadcastChannel | null = null;
  let pollTimer: number | null = null;

  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.onmessage = (ev: MessageEvent<SyncChannelMessage>) => {
      const msg = ev.data;
      if (!msg) return;

      const currentFriends = loadRealFriends();

      if (msg.type === 'PRESENCE' && msg.identity.friendCode !== me.friendCode) {
        const matched = currentFriends.find((f) => f.friendCode === msg.identity.friendCode);
        if (matched) {
          const updated: FriendConnection = {
            ...matched,
            displayName: msg.identity.displayName,
            avatarUrl: msg.identity.avatarUrl,
            shareLocationEnabled: msg.identity.shareLiveLocation,
            coords: msg.identity.shareLiveLocation ? msg.coords : undefined,
            speedKmh: Math.round(msg.speedKmh),
            isMoving: msg.speedKmh > 3,
            statusText: msg.identity.shareLiveLocation
              ? msg.speedKmh > 3
                ? `Đang di chuyển ${Math.round(msg.speedKmh)} km/h`
                : 'Đang trực tuyến trên Mapo'
              : 'Đã tắt chia sẻ vị trí',
            lastUpdated: Date.now(),
          };
          onFriendUpdated(updated);
        }
      } else if (msg.type === 'CHECKIN' && msg.fromCode !== me.friendCode) {
        const isFriend = currentFriends.some((f) => f.friendCode === msg.fromCode);
        if (isFriend) {
          onFriendCheckIn(msg.photo);
        }
      } else if (msg.type === 'FRIEND_CONNECT' && msg.toCode === me.friendCode) {
        if (!currentFriends.some((f) => f.friendCode === msg.from.friendCode)) {
          const newConn: FriendConnection = {
            friendId: msg.from.id,
            friendCode: msg.from.friendCode,
            displayName: msg.from.displayName,
            avatarUrl: msg.from.avatarUrl,
            statusText: 'Vừa kết bạn với bạn qua mã mời',
            isMoving: false,
            speedKmh: 0,
            lastUpdated: Date.now(),
            shareLocationEnabled: msg.from.shareLiveLocation,
          };
          onFriendUpdated(newConn);
        }
      }
    };
  }

  // Optional Firebase polling when VITE_FIREBASE_DATABASE_URL is configured
  if (FIREBASE_DB_URL) {
    pollTimer = window.setInterval(async () => {
      const currentFriends = loadRealFriends();
      for (const friend of currentFriends) {
        const remote = await lookupUserByCode(friend.friendCode);
        if (remote && remote.updatedAt > friend.lastUpdated) {
          onFriendUpdated({
            ...friend,
            displayName: remote.displayName,
            avatarUrl: remote.avatarUrl,
            shareLocationEnabled: remote.shareLiveLocation,
            coords: remote.shareLiveLocation ? remote.coords : undefined,
            speedKmh: Math.round(remote.speedKmh ?? 0),
            isMoving: (remote.speedKmh ?? 0) > 3,
            statusText: remote.shareLiveLocation
              ? 'Đang chia sẻ vị trí trực tiếp'
              : 'Đã tắt chia sẻ vị trí',
            lastUpdated: remote.updatedAt,
          });
        }
      }
    }, 15000);
  }

  return () => {
    channel?.close();
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
    }
  };
}

function formatTimeAgo(ts: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return `${Math.floor(hrs / 24)} ngày trước`;
}

export function friendConnectionToProfile(conn: FriendConnection): FriendProfile | null {
  if (!conn.shareLocationEnabled || !conn.coords) return null;
  return {
    id: conn.friendId,
    name: conn.displayName,
    handle: conn.friendCode,
    avatar: conn.avatarUrl,
    statusText: conn.statusText,
    batteryLevel: conn.batteryLevel ?? 100,
    isMoving: conn.isMoving,
    speedKmh: conn.speedKmh,
    coords: conn.coords,
    lastUpdated: formatTimeAgo(conn.lastUpdated),
  };
}
