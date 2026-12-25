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

export interface RouteStepDetail {
  index: number;
  currentRoadName: string;
  nextTurnInstruction: string;
  nextTurnRoadName: string;
  nextManeuverType: string;
  nextManeuverModifier?: string;
  endManeuverLocation: GeoPoint;
  stepGeometry: GeoPoint[];
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteData {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStep[];
  detailedSteps?: RouteStepDetail[];
  destinationName: string;
  destinationCoords: GeoPoint;
}

export interface ActiveNavigationState {
  currentStepIndex: number;
  currentStep: RouteStepDetail;
  nextStep: RouteStepDetail | null;
  distanceToManeuverMeters: number;
  remainingTotalDistanceMeters: number;
  remainingTotalDurationSeconds: number;
  routeOffsetMeters: number;
  snappedCoords: GeoPoint;
  headingDegrees: number;
  isOffRoute: boolean;
}

export interface ScenicWaypointAlert {
  id: string;
  type: 'camera' | 'traffic' | 'scenic_spot';
  title: string;
  description: string;
  coords: GeoPoint;
  routeOffsetMeters: number;
  distanceAheadMeters: number;
}

export interface NavigationCameraState {
  isFollowing: boolean;
  userZoomLevel: number;
}

export type DemoScenarioId =
  | 'none'
  | 'full_tour'
  | 'nav_scenic_drive'
  | 'friend_radar_party'
  | 'locket_checkin_feed'
  | 'off_route_reroute';

export interface FeatureGuideItem {
  id: string;
  badge: string;
  title: string;
  summary: string;
  howToUseSteps: string[];
  demoScenarioId: DemoScenarioId;
  demoButtonLabel: string;
  accentColor: string;
}

export interface DemoSandboxState {
  activeScenario: DemoScenarioId;
  isPaused: boolean;
  speedMultiplier: 1 | 2;
  demoFriends: FriendConnection[];
  demoCheckIns: PhotoCheckIn[];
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

export type UiTextScaleMode = 'standard' | 'large';

export interface MapLabelScaleConfig {
  rasterTileSize: number;
  roadLabelMultiplier: number;
  poiLabelMultiplier: number;
}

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

export type UiFlowStage = 'idle' | 'viewing_place' | 'choosing_route' | 'navigating';

export interface RouteOption {
  id: string;
  index: number;
  label: string;
  summaryStreet: string;
  distanceMeters: number;
  durationSeconds: number;
  geometry: GeoPoint[];
  coordinates: [number, number][];
  steps: RouteStepDetail[];
  isShortest: boolean;
  isFastest: boolean;
}

export interface ParsedVnAddress {
  rawQuery: string;
  houseNumber: string | null;
  streetName: string;
  wardOrDistrictHint: string;
}

export interface GeocodingSettings {
  provider: 'free_hybrid' | 'goong';
  goongApiKey: string;
}

export type AddressMatchPrecision =
  | 'exact_verified'
  | 'interpolated_anchored'
  | 'street_only';

export interface HouseNumberAnchor {
  houseNumberRaw: string;
  numericValue: number;
  streetName: string;
  ward?: string;
  coords: GeoPoint;
}

export interface DetectedRegionHint {
  matchedKeyword: string;
  canonicalCityName: string;
  center: GeoPoint;
  isRemoteRegion: boolean;
}

export interface MapTapInspectResult {
  coords: GeoPoint;
  placeName: string;
  categoryLabel: string;
  fullAddress: string;
  distanceFromUserMeters: number;
  openingHours?: string;
  phone?: string;
  website?: string;
  resolutionTier?: DataResolutionTier;
  isLoading?: boolean;
}

export interface PlaceDetailData {
  id: string;
  name: string;
  category: string;
  fullAddress: string;
  coords: GeoPoint;
  distanceMeters: number;
  openingHours?: string;
  phone?: string;
  website?: string;
  precision: AddressMatchPrecision;
  resolutionTier?: DataResolutionTier;
  isLoading?: boolean;
}

export interface OfflineCachedPlace {
  id: string;
  name: string;
  normalizedSearchText: string;
  category: string;
  fullAddress: string;
  coords: GeoPoint;
  openingHours?: string;
  phone?: string;
  website?: string;
  source: 'seed_offline' | 'goong_cached' | 'osm_cached';
  updatedAt: number;
}

export interface DailyGoongQuotaState {
  dateKey: string;
  callsToday: number;
  savedByCacheCount: number;
}

export type DataResolutionTier =
  | 'tier1_offline_cache'
  | 'tier2_osm_free'
  | 'tier3_goong_precision';

export type WaterfallSourceTag = 'offline_cache' | 'osm_free' | 'goong_fallback';

export interface WaterfallLookupStats {
  dateKey: string;
  tier1CacheHits: number;
  tier2OsmFreeHits: number;
  tier3GoongCalls: number;
}

export type SearchTriggerMode = 'offline_instant' | 'explicit_submit';

export interface SearchPlaceResult {
  id: string;
  name: string;
  address: string;
  coords: GeoPoint;
  category?: string;
  openingHours?: string;
  phone?: string;
  website?: string;
  isInterpolated?: boolean;
  precision?: AddressMatchPrecision;
  precisionNote?: string;
  goongPlaceId?: string;
  ward?: string;
  isLoading?: boolean;
  isOfflineCache?: boolean;
  offlineSource?: 'seed_offline' | 'goong_cached' | 'osm_cached';
  resolutionTier?: DataResolutionTier;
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
  uiTextScale: UiTextScaleMode;
  geocoding: GeocodingSettings;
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
