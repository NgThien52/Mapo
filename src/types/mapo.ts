export interface GeoPoint {
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
}

export type PhotoMood = 'chill' | 'scenic' | 'food' | 'alert';

export interface PhotoCheckIn {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  imageDataUrl: string;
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

export type MapStyleMode = 'light' | 'dark' | 'satellite';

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
  mapStyle: MapStyleMode;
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
