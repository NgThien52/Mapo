export interface GeoPoint {
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
}

export type GpsFixStatus = 'idle' | 'locating' | 'locked' | 'error';

export interface UserLocationState {
  coords: GeoPoint;
  accuracy: number;
  status: GpsFixStatus;
  isCentered: boolean;
  updatedAt: number;
}

export type PhotoMood = 'chill' | 'scenic' | 'food' | 'alert';

export type PhotoMediaType = 'image' | 'video';

export interface PhotoCheckIn {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  mediaType: PhotoMediaType;
  imageDataUrl: string;
  videoDataUrl?: string;
  durationSeconds?: number;
  caption: string;
  mood: PhotoMood;
  locationName: string;
  coords: GeoPoint;
  timestamp: number;
  likes: number;
  isLiked: boolean;
  reactions: string[];
}

export interface FriendProfile {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  statusText: string;
  batteryLevel: number;
  isMoving: boolean;
  speedKmh: number;
  coords: GeoPoint;
  lastUpdated: string;
  latestPhotoId?: string;
}

export interface UserIdentity {
  id: string;
  friendCode: string;
  displayName: string;
  avatarUrl: string;
  shareLiveLocation: boolean;
  createdAt: number;
}

export interface FriendConnection {
  friendId: string;
  friendCode: string;
  displayName: string;
  avatarUrl: string;
  statusText: string;
  batteryLevel?: number;
  isMoving: boolean;
  speedKmh: number;
  coords?: GeoPoint;
  lastUpdated: number;
  shareLocationEnabled: boolean;
}

export interface FriendRequest {
  id: string;
  fromCode: string;
  fromName: string;
  fromAvatar: string;
  toCode: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
}

export interface RouteStep {
  instruction: string;
  distance: number;
  name: string;
  maneuverType?: string;
  maneuverModifier?: string;
  coords?: GeoPoint;
}

export interface RouteData {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStep[];
  destinationName: string;
  destinationCoords: GeoPoint;
}

export interface RoadAlert {
  id: string;
  type: 'camera' | 'traffic' | 'scenic_spot';
  title: string;
  description: string;
  coords: GeoPoint;
}

export type MapBaseType = 'default' | 'satellite' | 'terrain';

export type MapStylePreset = 'google-cool-light' | 'google-night-dark' | 'satellite' | 'terrain';

export interface MapColorPaletteConfig {
  background: string;
  parkFill: string;
  waterFill: string;
  buildingFill: string;
  roadMinor: string;
  roadMajor: string;
  roadHighway: string;
  roadCasing: string;
  labelPrimary: string;
  labelSecondary: string;
  labelHalo: string;
}

export interface MapZoomConstraints {
  minZoom: number;
  maxZoom: number;
  tileMaxZoom: number;
}

export interface HighDpiTileConfig {
  tileSize: number;
  scale: number;
  maxzoom: number;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type SurfaceContrastMode = 'light-glass' | 'dark-glass';

export type DistanceUnit = 'metric' | 'imperial';

export interface MapOverlaysState {
  traffic: boolean;
  photoPins: boolean;
  friendRadar: boolean;
  scenicAlerts: boolean;
}

export interface MeasureState {
  active: boolean;
  points: [number, number][];
  totalDistanceMeters: number;
}

export interface SearchPlaceResult {
  id: string;
  name: string;
  address: string;
  coords: GeoPoint;
  category?: string;
}

export interface PhotoComment {
  id: string;
  photoId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  timestamp: number;
}

export interface AppSettings {
  themeMode: ThemeMode;
  mapBaseType: MapBaseType;
  overlays: MapOverlaysState;
  distanceUnit: DistanceUnit;
  soundEnabled: boolean;
  userName: string;
  userAvatar: string;
}

export interface ToastNotification {
  id: string;
  title: string;
  subtitle?: string;
  type: 'info' | 'photo' | 'alert' | 'success';
  photoId?: string;
  coords?: GeoPoint;
}
