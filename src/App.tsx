import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Bell, Camera, CheckCircle2, Sparkles, X } from 'lucide-react';
import { MapCanvas, type CameraTarget } from './components/MapCanvas';
import { TopFloatingBar } from './components/TopFloatingBar';
import { NavigationBanner } from './components/NavigationBanner';
import { BottomDock } from './components/BottomDock';
import { CameraCheckInModal } from './components/CameraCheckInModal';
import { PhotoStoryModal } from './components/PhotoStoryModal';
import { FriendRadarSheet } from './components/FriendRadarSheet';
import { TravelTimelineSheet } from './components/TravelTimelineSheet';
import { MapLayersSheet } from './components/MapLayersSheet';
import { SettingsModal } from './components/SettingsModal';
import { MeasureToolBar } from './components/MeasureToolBar';
import { FeatureGuideModal } from './components/FeatureGuideModal';
import { ActiveDemoBanner } from './components/ActiveDemoBanner';
import { PlaceDetailSheet } from './components/PlaceDetailSheet';
import { RouteOverviewSheet } from './components/RouteOverviewSheet';
import {
  INITIAL_FRIENDS,
  INITIAL_PHOTOS,
  INITIAL_ROAD_ALERTS,
} from './data/mockSocialData';
import {
  calculateBearing,
  calculateHaversineKm,
  calculatePolylineDistanceMeters,
  fetchMultipleRoutesOSRM,
  fetchRoute,
  inspectMapCoordinate,
  resolveGoongPlaceCoords,
  reverseGeocode,
  routeOptionToRouteData,
} from './services/mapService';
import {
  getFastRefinedPosition,
  loadCachedLocation,
  startBackgroundLocationWatch,
} from './services/locationService';
import { initOfflinePoiDb, upsertOfflinePlace } from './services/offlinePoiDb';
import {
  deleteCheckIn,
  loadComments,
  loadRealFriends,
  loadSettings,
  loadStoredPhotos,
  loadTotalDistanceKm,
  saveComments,
  saveRealFriends,
  saveSettings,
  saveTotalDistanceKm,
  upsertPhoto,
} from './services/storageService';
import {
  addFriendByCode,
  broadcastMyCheckIn,
  broadcastMyPresence,
  clearInviteParamFromUrl,
  friendConnectionToProfile,
  getOrCreateUserIdentity,
  parseInviteCodeFromUrl,
  removeFriendConnection,
  subscribeSocialSync,
  updateUserIdentity,
} from './services/socialSyncService';
import {
  computeNavigationProgress,
  evaluateScenicAlertOnRoute,
  projectAlertsOntoRoute,
} from './services/navigationEngine';
import { DemoEngine, playSoftAlertChime } from './services/demoEngine';
import { initOtaUpdater } from './services/otaService';
import type {
  ActiveNavigationState,
  AppSettings,
  DemoSandboxState,
  DemoScenarioId,
  FriendConnection,
  FriendProfile,
  GeoPoint,
  MapBaseType,
  MapOverlaysState,
  MeasureState,
  PhotoCheckIn,
  PhotoComment,
  PlaceDetailData,
  RoadAlert,
  RouteData,
  RouteOption,
  ScenicWaypointAlert,
  SearchPlaceResult,
  SurfaceContrastMode,
  ToastNotification,
  UiFlowStage,
  UserIdentity,
  UserLocationState,
} from './types/mapo';

export const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [userIdentity, setUserIdentity] = useState<UserIdentity>(() => getOrCreateUserIdentity());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const [locationState, setLocationState] = useState<UserLocationState>(() => loadCachedLocation());
  const userLocation = locationState.coords;

  // STRICTLY SEPARATED REAL DATA (default 100% clean, zero mock data)
  const [realPhotos, setRealPhotos] = useState<PhotoCheckIn[]>([]);
  const [realFriends, setRealFriends] = useState<FriendConnection[]>(() => loadRealFriends());

  // STRICTLY ISOLATED DEMO SANDBOX STATE (in RAM only, never pollutes IndexedDB/localStorage)
  const [demoSandbox, setDemoSandbox] = useState<DemoSandboxState>({
    activeScenario: 'none',
    isPaused: false,
    speedMultiplier: 1,
    demoFriends: [],
    demoCheckIns: [],
  });
  const isDemoActive = demoSandbox.activeScenario !== 'none';
  const [demoFriends, setDemoFriends] = useState<FriendProfile[]>([]);
  const [demoAlerts, setDemoAlerts] = useState<RoadAlert[]>([]);
  const demoPhotos = demoSandbox.demoCheckIns;

  const [commentsMap, setCommentsMap] = useState<Record<string, PhotoComment[]>>(() =>
    loadComments()
  );
  const [totalDistanceKm, setTotalDistanceKm] = useState<number>(() => loadTotalDistanceKm());

  const [uiFlowStage, setUiFlowStage] = useState<UiFlowStage>('idle');
  const [selectedPlace, setSelectedPlace] = useState<SearchPlaceResult | null>(null);
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
  const [isLoadingRoutes, setIsLoadingRoutes] = useState<boolean>(false);

  const [route, setRoute] = useState<RouteData | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isNavCameraFollowing, setIsNavCameraFollowing] = useState(true);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [navState, setNavState] = useState<ActiveNavigationState | null>(null);
  const [activeScenicAlert, setActiveScenicAlert] = useState<ScenicWaypointAlert | null>(null);

  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);

  // Modals, Sheets & Map Tools state
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isLayersOpen, setIsLayersOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [prefillInviteCode, setPrefillInviteCode] = useState<string | null>(null);

  const [measureState, setMeasureState] = useState<MeasureState>({
    active: false,
    points: [],
    totalDistanceMeters: 0,
  });

  const [toast, setToast] = useState<ToastNotification | null>(null);

  const demoEngineRef = useRef<DemoEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const passedScenicIdsRef = useRef<Set<string>>(new Set());
  const announcedAlertIdRef = useRef<string | null>(null);
  const offRouteSinceRef = useRef<number | null>(null);
  const reroutingRef = useRef<boolean>(false);
  const lastNavPointRef = useRef<GeoPoint | null>(null);
  const currentStepIndexRef = useRef<number>(0);
  const inspectReqIdRef = useRef<number>(0);
  const isNavigatingRef = useRef(isNavigating);
  const isDemoActiveRef = useRef(isDemoActive);
  const isCenteredRef = useRef(locationState.isCentered);
  const userLocationRef = useRef(userLocation);
  const userIdentityRef = useRef(userIdentity);

  isNavigatingRef.current = isNavigating;
  isDemoActiveRef.current = isDemoActive;
  isCenteredRef.current = locationState.isCentered;
  userLocationRef.current = userLocation;
  userIdentityRef.current = userIdentity;

  // Derived display layers (never mix mock into real IndexedDB storage)
  const displayedPhotos = useMemo(
    () => (isDemoActive ? [...demoPhotos, ...realPhotos] : realPhotos),
    [isDemoActive, demoPhotos, realPhotos]
  );

  const realFriendProfiles = useMemo(
    () =>
      realFriends
        .map(friendConnectionToProfile)
        .filter((p): p is FriendProfile => p !== null),
    [realFriends]
  );

  const displayedFriendProfiles = useMemo(
    () => (isDemoActive ? [...demoFriends, ...realFriendProfiles] : realFriendProfiles),
    [isDemoActive, demoFriends, realFriendProfiles]
  );

  const displayedAlerts = useMemo(
    () => (isDemoActive ? demoAlerts : []),
    [isDemoActive, demoAlerts]
  );

  // Project scenic/road alerts onto the active OSRM route centerline (within 60m corridor)
  const projectedRouteAlerts = useMemo(() => {
    if (!route || displayedAlerts.length === 0) return [];
    return projectAlertsOntoRoute(route, displayedAlerts, 60);
  }, [route, displayedAlerts]);

  // Compute next turn arrow position & heading for MapCanvas at the END of currentStep
  const nextTurnManeuver = useMemo(() => {
    if (!isNavigating || !navState) return null;
    const step = navState.currentStep;
    if (!step || step.nextManeuverType === 'arrive') return null;
    const nextGeom = navState.nextStep?.stepGeometry;
    const heading =
      nextGeom && nextGeom.length >= 2
        ? calculateBearing(nextGeom[0], nextGeom[Math.min(1, nextGeom.length - 1)])
        : navState.headingDegrees;
    return {
      coords: step.endManeuverLocation,
      heading,
    };
  }, [isNavigating, navState]);

  const selectedPhoto = displayedPhotos.find((p) => p.id === selectedPhotoId) ?? null;

  // Listen to OS prefers-color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' = useMemo(() => {
    if (settings.themeMode === 'system') {
      return systemPrefersDark ? 'dark' : 'light';
    }
    return settings.themeMode;
  }, [settings.themeMode, systemPrefersDark]);

  const surfaceContrast: SurfaceContrastMode =
    resolvedTheme === 'dark' || settings.mapBaseType === 'satellite' ? 'dark-glass' : 'light-glass';

  // Warm up IndexedDB Offline POI database on boot
  useEffect(() => {
    void initOfflinePoiDb();
  }, []);

  // Sync Tailwind dark class, root text scale & persist settings
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (settings.uiTextScale === 'large') {
      root.classList.add('mapo-text-large');
    } else {
      root.classList.remove('mapo-text-large');
    }
    saveSettings(settings);
  }, [resolvedTheme, settings]);

  const pushToast = useCallback(
    (
      title: string,
      subtitle?: string,
      type: ToastNotification['type'] = 'info',
      extra?: { photoId?: string; coords?: GeoPoint }
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: `toast-${Date.now()}`,
        title,
        subtitle,
        type,
        photoId: extra?.photoId,
        coords: extra?.coords,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4800);
    },
    []
  );

  const flyTo = useCallback(
    (
      coords: GeoPoint,
      zoom = 15.2,
      pitch = 0,
      mode: 'fly' | 'ease' = 'fly',
      duration = 800,
      bearing?: number
    ) => {
      setCameraTarget({
        coords,
        zoom,
        pitch,
        bearing,
        mode,
        duration,
        id: Date.now() + Math.random(),
      });
    },
    []
  );

  // Initial Boot: OTA + Load Real Photos + Detect ?invite=MAPO-XXXX + Background GPS Watch
  useEffect(() => {
    initOtaUpdater();

    let mounted = true;
    let hasAutoCenteredInitialFix = false;

    (async () => {
      const stored = await loadStoredPhotos();
      if (mounted) {
        setRealPhotos(stored);
      }

      const inviteCode = parseInviteCodeFromUrl();
      if (mounted && inviteCode && inviteCode !== userIdentityRef.current.friendCode) {
        setPrefillInviteCode(inviteCode);
        setIsFriendsOpen(true);
        clearInviteParamFromUrl();
        pushToast(`Nhận được mã mời ${inviteCode}`, 'Bấm "Kết bạn" để kết nối ngay!', 'info');
      }
    })();

    const stopWatch = startBackgroundLocationWatch(
      (fix) => {
        if (!mounted || isDemoActiveRef.current) return;

        setLocationState((prev) => {
          const movedKm = calculateHaversineKm(prev.coords, fix.coords);
          const heading =
            fix.coords.heading ??
            (movedKm > 0.005 ? calculateBearing(prev.coords, fix.coords) : prev.coords.heading);

          if (isNavigatingRef.current && movedKm > 0.01 && movedKm < 2) {
            setTotalDistanceKm((d) => {
              const updated = d + movedKm;
              saveTotalDistanceKm(updated);
              return updated;
            });
          }

          return {
            ...prev,
            coords: { ...fix.coords, heading },
            accuracy: fix.accuracy,
            status: 'locked',
            updatedAt: fix.updatedAt,
          };
        });

        broadcastMyPresence(userIdentityRef.current, fix.coords, fix.coords.speed ?? 0);

        if (isNavigatingRef.current) {
          setSpeedKmh(fix.coords.speed ?? 0);
        }

        if (!hasAutoCenteredInitialFix && isCenteredRef.current) {
          hasAutoCenteredInitialFix = true;
          flyTo(fix.coords, 15.2, 0, 'ease', 650);
        }
      },
      () => {
        if (!mounted) return;
        setLocationState((prev) => ({
          ...prev,
          status: prev.status === 'locked' ? 'locked' : 'error',
        }));
      }
    );

    const splashTimer = window.setTimeout(() => {
      if (mounted) setShowSplash(false);
    }, 600);

    return () => {
      mounted = false;
      stopWatch();
      window.clearTimeout(splashTimer);
    };
  }, [flyTo, pushToast]);

  // Real-time Social Sync subscription (Firebase Realtime DB if env set + BroadcastChannel fallback)
  useEffect(() => {
    const unsubscribe = subscribeSocialSync(
      userIdentity,
      (updatedFriend) => {
        setRealFriends((prev) => {
          const exists = prev.some((f) => f.friendCode === updatedFriend.friendCode);
          const next = exists
            ? prev.map((f) => (f.friendCode === updatedFriend.friendCode ? updatedFriend : f))
            : [updatedFriend, ...prev];
          saveRealFriends(next);
          return next;
        });
      },
      (friendPhoto) => {
        setRealPhotos((prev) => {
          if (prev.some((p) => p.id === friendPhoto.id)) return prev;
          const next = [friendPhoto, ...prev];
          upsertPhoto(friendPhoto);
          return next;
        });
        pushToast(
          `${friendPhoto.userName} vừa check-in! 📸`,
          friendPhoto.locationName,
          'photo',
          { photoId: friendPhoto.id, coords: friendPhoto.coords }
        );
      }
    );
    return unsubscribe;
  }, [userIdentity, pushToast]);

  // Cleanup DemoEngine on unmount
  useEffect(() => {
    return () => {
      demoEngineRef.current?.stop();
    };
  }, []);

  const handleStopDemo = useCallback(() => {
    demoEngineRef.current?.stop();
    setDemoSandbox({
      activeScenario: 'none',
      isPaused: false,
      speedMultiplier: 1,
      demoFriends: [],
      demoCheckIns: [],
    });
    setDemoFriends([]);
    setDemoAlerts([]);
    setIsNavigating(false);
    setIsNavCameraFollowing(true);
    setUiFlowStage('idle');
    setSelectedPlace(null);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setRoute(null);
    setNavState(null);
    setActiveScenicAlert(null);
    setSpeedKmh(0);
    currentStepIndexRef.current = 0;
    passedScenicIdsRef.current.clear();
    announcedAlertIdRef.current = null;
    lastNavPointRef.current = null;
    pushToast('Đã tắt Demo & dọn dữ liệu mẫu', 'Bản đồ đã trở về 100% dữ liệu thật của bạn.');
  }, [pushToast]);

  // Android Hardware Back Button & Desktop Escape key handler
  useEffect(() => {
    const handleBackAction = (): boolean => {
      if (isCameraOpen) {
        setIsCameraOpen(false);
        return true;
      }
      if (selectedPhotoId) {
        setSelectedPhotoId(null);
        return true;
      }
      if (isGuideOpen) {
        setIsGuideOpen(false);
        return true;
      }
      if (isSettingsOpen) {
        setIsSettingsOpen(false);
        return true;
      }
      if (isLayersOpen) {
        setIsLayersOpen(false);
        return true;
      }
      if (isFriendsOpen) {
        setIsFriendsOpen(false);
        return true;
      }
      if (isTimelineOpen) {
        setIsTimelineOpen(false);
        return true;
      }
      if (measureState.active) {
        setMeasureState({ active: false, points: [], totalDistanceMeters: 0 });
        return true;
      }
      if (isDemoActive) {
        handleStopDemo();
        return true;
      }
      if (isNavigating) {
        setIsNavigating(false);
        setUiFlowStage(routeOptions.length > 0 ? 'choosing_route' : 'idle');
        return true;
      }
      if (uiFlowStage === 'choosing_route') {
        setRoute(null);
        setRouteOptions([]);
        setUiFlowStage(selectedPlace ? 'viewing_place' : 'idle');
        return true;
      }
      if (uiFlowStage === 'viewing_place' || selectedPlace) {
        setSelectedPlace(null);
        setUiFlowStage('idle');
        return true;
      }
      if (route) {
        setRoute(null);
        return true;
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleBackAction();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let listenerHandle: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('backButton', () => {
        const handled = handleBackAction();
        if (!handled) {
          CapApp.exitApp();
        }
      }).then((h) => {
        listenerHandle = h;
      });
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      listenerHandle?.remove();
    };
  }, [
    isCameraOpen,
    selectedPhotoId,
    isGuideOpen,
    isSettingsOpen,
    isLayersOpen,
    isFriendsOpen,
    isTimelineOpen,
    measureState.active,
    isDemoActive,
    isNavigating,
    uiFlowStage,
    selectedPlace,
    routeOptions.length,
    route,
    handleStopDemo,
  ]);

  // Turn-by-Turn Navigation State Machine + Route-Offset Scenic Auto-Dismiss + Auto Reroute
  useEffect(() => {
    if (!isNavigating || !route) {
      setNavState(null);
      setActiveScenicAlert(null);
      offRouteSinceRef.current = null;
      return;
    }

    const nextNav = computeNavigationProgress(route, userLocation, currentStepIndexRef.current);
    currentStepIndexRef.current = nextNav.currentStepIndex;
    setNavState(nextNav);

    // Evaluate route-offset scenic/road alerts: show at 25-300m ahead, auto-dismiss immediately at < 15m
    const { activeAlert: nextScenic, newlyPassedIds } = evaluateScenicAlertOnRoute(
      projectedRouteAlerts,
      nextNav.routeOffsetMeters,
      passedScenicIdsRef.current
    );

    if (newlyPassedIds.length > 0) {
      newlyPassedIds.forEach((id) => passedScenicIdsRef.current.add(id));
    }

    if (nextScenic) {
      setActiveScenicAlert(nextScenic);
      if (announcedAlertIdRef.current !== nextScenic.id) {
        announcedAlertIdRef.current = nextScenic.id;
        if (settings.soundEnabled) {
          playSoftAlertChime();
        }
      }
    } else {
      setActiveScenicAlert(null);
    }

    // Auto Reroute if off-route > 45m continuously for 3 seconds (real GPS mode only)
    if (!isDemoActive) {
      if (nextNav.isOffRoute) {
        if (offRouteSinceRef.current === null) {
          offRouteSinceRef.current = Date.now();
        } else if (Date.now() - offRouteSinceRef.current >= 3000 && !reroutingRef.current) {
          reroutingRef.current = true;
          offRouteSinceRef.current = null;
          pushToast('Đang tính lại lộ trình...', route.destinationName, 'info');
          fetchRoute(userLocation, route.destinationCoords, route.destinationName)
            .then((recalc) => {
              currentStepIndexRef.current = 0;
              passedScenicIdsRef.current.clear();
              announcedAlertIdRef.current = null;
              setRoute(recalc);
            })
            .finally(() => {
              reroutingRef.current = false;
            });
        }
      } else {
        offRouteSinceRef.current = null;
      }
    }
  }, [isNavigating, route, userLocation, projectedRouteAlerts, settings.soundEnabled, isDemoActive, pushToast]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateIdentity = useCallback((patch: Partial<UserIdentity>) => {
    const next = updateUserIdentity(patch);
    setUserIdentity(next);
    broadcastMyPresence(next, userLocationRef.current, 0);
  }, []);

  const handleAddFriendByCode = useCallback(
    async (code: string) => {
      const res = await addFriendByCode(userIdentityRef.current, code, realFriends);
      if (res.ok && res.friend) {
        setRealFriends((prev) => [res.friend!, ...prev]);
        pushToast(
          `Đã kết bạn với ${res.friend.displayName}!`,
          `Mã: ${res.friend.friendCode}`,
          'success'
        );
      }
      return { ok: res.ok, error: res.error };
    },
    [realFriends, pushToast]
  );

  const handleRemoveFriend = useCallback(
    (friendId: string) => {
      setRealFriends((prev) => removeFriendConnection(friendId, prev));
      pushToast('Đã hủy kết nối bạn bè', undefined, 'info');
    },
    [pushToast]
  );

  const handleSelectBaseType = useCallback((mapBaseType: MapBaseType) => {
    setSettings((prev) => ({ ...prev, mapBaseType }));
  }, []);

  const handleToggleOverlay = useCallback((key: keyof MapOverlaysState) => {
    setSettings((prev) => ({
      ...prev,
      overlays: {
        ...prev.overlays,
        [key]: !prev.overlays[key],
      },
    }));
  }, []);

  // Measure Tool Handlers
  const handleStartMeasure = useCallback(() => {
    setMeasureState((prev) => ({
      active: true,
      points: prev.active ? prev.points : [],
      totalDistanceMeters: prev.active ? prev.totalDistanceMeters : 0,
    }));
    pushToast(
      'Đã bật công cụ đo khoảng cách 📏',
      'Chạm nhiều điểm liên tiếp trên bản đồ để đo.'
    );
  }, [pushToast]);

  const handleAddMeasurePoint = useCallback((lngLat: [number, number]) => {
    setMeasureState((prev) => {
      if (!prev.active) return prev;
      const points = [...prev.points, lngLat];
      return {
        active: true,
        points,
        totalDistanceMeters: calculatePolylineDistanceMeters(points),
      };
    });
  }, []);

  const handleUndoMeasurePoint = useCallback(() => {
    setMeasureState((prev) => {
      const points = prev.points.slice(0, -1);
      return {
        ...prev,
        points,
        totalDistanceMeters: calculatePolylineDistanceMeters(points),
      };
    });
  }, []);

  const handleClearMeasurePoints = useCallback(() => {
    setMeasureState((prev) => ({
      ...prev,
      points: [],
      totalDistanceMeters: 0,
    }));
  }, []);

  const handleCloseMeasure = useCallback(() => {
    setMeasureState({ active: false, points: [], totalDistanceMeters: 0 });
  }, []);

  // Optimistic Instant FlyTo (< 100ms) + Parallel Background GPS Refinement
  const handleRecenterGps = useCallback(() => {
    const immediateCoords = userLocationRef.current;

    flyTo(immediateCoords, 17, 0, 'fly', 750);
    setLocationState((prev) => ({
      ...prev,
      isCentered: true,
      status: 'locating',
    }));

    getFastRefinedPosition().then((fix) => {
      if (!fix) {
        setLocationState((prev) => ({
          ...prev,
          status: prev.status === 'locating' ? 'idle' : prev.status,
        }));
        return;
      }

      const driftMeters = calculateHaversineKm(immediateCoords, fix.coords) * 1000;
      setLocationState((prev) => ({
        ...prev,
        coords: fix.coords,
        accuracy: fix.accuracy,
        status: 'locked',
        updatedAt: fix.updatedAt,
      }));
      broadcastMyPresence(userIdentityRef.current, fix.coords, fix.coords.speed ?? 0);

      if (driftMeters > 10 && isCenteredRef.current) {
        flyTo(fix.coords, 17, 0, 'ease', 500);
      }
    });
  }, [flyTo]);

  const handleUserDragMap = useCallback(() => {
    setLocationState((prev) => (prev.isCentered ? { ...prev, isCentered: false } : prev));
  }, []);

  // Tap-to-Inspect Place anywhere on Default, Satellite, or Terrain map
  const handleMapTapInspect = useCallback(async (coords: GeoPoint) => {
    if (isNavigatingRef.current) return;

    const reqId = ++inspectReqIdRef.current;
    setRoute(null);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setNavState(null);
    setActiveScenicAlert(null);

    setSelectedPlace({
      id: `tap-${reqId}`,
      name: 'Đang tra cứu địa điểm...',
      address: `${coords.lat.toFixed(5)}°N, ${coords.lng.toFixed(5)}°E`,
      coords,
      isLoading: true,
    });
    setUiFlowStage('viewing_place');

    const inspected = await inspectMapCoordinate(
      coords,
      userLocationRef.current,
      settings.geocoding
    );
    if (inspectReqIdRef.current !== reqId) return;

    setSelectedPlace({
      id: `tap-${reqId}`,
      name: inspected.placeName,
      address: inspected.fullAddress,
      coords: inspected.coords,
      category: inspected.categoryLabel,
      openingHours: inspected.openingHours,
      phone: inspected.phone,
      website: inspected.website,
      precision: 'exact_verified',
      resolutionTier: inspected.resolutionTier,
      isLoading: false,
    });
  }, [settings.geocoding]);

  // 0ms Instant POI Selection when tapping a preloaded viewport POI or vector POI
  const handleSelectPoiInstant = useCallback(async (poi: PlaceDetailData) => {
    if (isNavigatingRef.current) return;

    const reqId = ++inspectReqIdRef.current;
    setRoute(null);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setNavState(null);
    setActiveScenicAlert(null);

    const hasAddress = Boolean(poi.fullAddress && poi.fullAddress.trim().length > 4);
    setSelectedPlace({
      id: poi.id,
      name: poi.name,
      address: hasAddress
        ? poi.fullAddress
        : `${poi.coords.lat.toFixed(5)}°N, ${poi.coords.lng.toFixed(5)}°E`,
      coords: poi.coords,
      category: poi.category,
      openingHours: poi.openingHours,
      phone: poi.phone,
      website: poi.website,
      precision: poi.precision,
      resolutionTier: poi.resolutionTier || 'tier2_osm_free',
      isLoading: false,
    });
    setUiFlowStage('viewing_place');

    // Silently enrich administrative ward/district if OSM tags didn't include full address
    if (!hasAddress) {
      const addr = await reverseGeocode(poi.coords);
      if (inspectReqIdRef.current !== reqId) return;
      setSelectedPlace((prev) =>
        prev && prev.id === poi.id ? { ...prev, address: addr } : prev
      );
    }
  }, []);

  // Step 1 of Google Maps flow: Selecting a search result ONLY drops Red Pin & opens PlaceDetailSheet
  const handleSelectPlace = useCallback(
    async (place: SearchPlaceResult) => {
      if (isDemoActive) {
        handleStopDemo();
      }
      const resolved =
        place.goongPlaceId && settings.geocoding.goongApiKey
          ? await resolveGoongPlaceCoords(place, settings.geocoding.goongApiKey)
          : place;

      // Auto-learn selected search place into IndexedDB offline cache
      if (resolved.offlineSource !== 'seed_offline') {
        void upsertOfflinePlace({
          id: resolved.id,
          name: resolved.name,
          category: resolved.category || 'Địa điểm',
          fullAddress: resolved.address,
          coords: resolved.coords,
          openingHours: resolved.openingHours,
          phone: resolved.phone,
          website: resolved.website,
          source: place.goongPlaceId ? 'goong_cached' : 'osm_cached',
        });
      }

      setMeasureState({ active: false, points: [], totalDistanceMeters: 0 });
      setIsNavigating(false);
      setRoute(null);
      setRouteOptions([]);
      setSelectedRouteIndex(0);
      setNavState(null);
      setActiveScenicAlert(null);

      setSelectedPlace(resolved);
      setUiFlowStage('viewing_place');
      flyTo(resolved.coords, resolved.isInterpolated ? 18 : 17.5, 0, 'fly', 850);
    },
    [isDemoActive, handleStopDemo, settings.geocoding.goongApiKey, flyTo]
  );

  // Step 2 of Google Maps flow: Clicking "Đường đi" fetches 2-3 OSRM route alternatives
  const handleRouteToDestination = useCallback(
    async (destCoords: GeoPoint, destName: string) => {
      if (isDemoActive) {
        handleStopDemo();
      }
      setMeasureState({ active: false, points: [], totalDistanceMeters: 0 });
      setIsNavigating(false);
      setIsNavCameraFollowing(true);
      setNavState(null);
      setActiveScenicAlert(null);
      currentStepIndexRef.current = 0;
      passedScenicIdsRef.current.clear();
      announcedAlertIdRef.current = null;
      setIsLoadingRoutes(true);

      try {
        pushToast('Đang tìm các tuyến đường OSRM...', destName, 'info');
        const options = await fetchMultipleRoutesOSRM(userLocation, destCoords, destName);
        setRouteOptions(options);
        setSelectedRouteIndex(0);
        if (options.length > 0) {
          setRoute(routeOptionToRouteData(options[0], destName, destCoords));
          setUiFlowStage('choosing_route');
        }
        setToast(null);
      } finally {
        setIsLoadingRoutes(false);
      }
    },
    [isDemoActive, handleStopDemo, pushToast, userLocation]
  );

  const handleSelectRouteIndex = useCallback(
    (idx: number) => {
      const opt = routeOptions[idx];
      if (!opt) return;
      setSelectedRouteIndex(idx);
      const destName = selectedPlace?.name || route?.destinationName || 'Điểm đến';
      const destCoords = selectedPlace?.coords || route?.destinationCoords || opt.geometry[opt.geometry.length - 1];
      setRoute(routeOptionToRouteData(opt, destName, destCoords));
    },
    [routeOptions, selectedPlace, route]
  );

  const handleStartNavigation = useCallback(() => {
    if (!route) return;
    currentStepIndexRef.current = 0;
    passedScenicIdsRef.current.clear();
    announcedAlertIdRef.current = null;
    setIsNavCameraFollowing(true);
    setUiFlowStage('navigating');
    setIsNavigating(true);
    pushToast('Đã bật chế độ dẫn đường 3D', `Đích đến: ${route.destinationName}`, 'success');
  }, [route, pushToast]);

  const handleCancelRoute = useCallback(() => {
    setIsNavigating(false);
    setIsNavCameraFollowing(true);
    setUiFlowStage('idle');
    setSelectedPlace(null);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setRoute(null);
    setNavState(null);
    setActiveScenicAlert(null);
    setSpeedKmh(0);
    currentStepIndexRef.current = 0;
    passedScenicIdsRef.current.clear();
    announcedAlertIdRef.current = null;
  }, []);

  const handleDismissScenicAlert = useCallback((alertId: string) => {
    passedScenicIdsRef.current.add(alertId);
    setActiveScenicAlert(null);
  }, []);

  const handleRecenterNavCamera = useCallback(() => {
    setIsNavCameraFollowing(true);
    const pos = navState?.snappedCoords ?? userLocationRef.current;
    const heading = navState?.headingDegrees ?? pos.heading ?? 0;
    flyTo(pos, 17.5, 50, 'fly', 700, heading);
  }, [flyTo, navState]);

  const handleStartDemoScenario = useCallback(
    async (scenarioId: DemoScenarioId) => {
      if (scenarioId === 'none') {
        handleStopDemo();
        return;
      }

      demoEngineRef.current?.stop();
      setIsFriendsOpen(false);
      setIsTimelineOpen(false);
      setIsLayersOpen(false);
      setSelectedPhotoId(null);
      setMeasureState({ active: false, points: [], totalDistanceMeters: 0 });
      currentStepIndexRef.current = 0;
      passedScenicIdsRef.current.clear();
      announcedAlertIdRef.current = null;
      lastNavPointRef.current = null;

      if (scenarioId === 'friend_radar_party') {
        setDemoFriends(INITIAL_FRIENDS);
        setDemoAlerts([]);
        setDemoSandbox((prev) => ({
          ...prev,
          activeScenario: 'friend_radar_party',
          isPaused: false,
          demoCheckIns: [],
        }));
        setIsFriendsOpen(true);
        pushToast('Đã bật Radar bạn bè mẫu', '5 bạn bè giả lập đã xuất hiện trên bản đồ (Sandbox).');
        return;
      }

      if (scenarioId === 'locket_checkin_feed') {
        setDemoFriends([]);
        setDemoAlerts([]);
        setDemoSandbox((prev) => ({
          ...prev,
          activeScenario: 'locket_checkin_feed',
          isPaused: false,
          demoCheckIns: INITIAL_PHOTOS,
        }));
        setIsTimelineOpen(true);
        pushToast('Đã nạp bộ kỷ niệm mẫu', 'Bạn có thể thử tạo Share Card ngay trong Nhật ký!');
        return;
      }

      // Driving scenarios: 'full_tour' or 'nav_scenic_drive'
      if (!demoEngineRef.current) {
        demoEngineRef.current = new DemoEngine();
      }

      const isFull = scenarioId === 'full_tour';
      setDemoFriends(isFull ? INITIAL_FRIENDS : []);
      setDemoAlerts(INITIAL_ROAD_ALERTS);
      setDemoSandbox((prev) => ({
        ...prev,
        activeScenario: scenarioId,
        isPaused: false,
        demoCheckIns: isFull ? INITIAL_PHOTOS : [],
      }));
      setIsNavCameraFollowing(true);

      pushToast(
        isFull ? 'Đang khởi chạy Full Tour ✨' : 'Đang mô phỏng Lái Xe & Cảnh Đẹp 🚗',
        'Lộ trình mẫu: Nhà thờ Đức Bà → Cầu Ba Son → Thảo Điền',
        'info'
      );

      await demoEngineRef.current.start(
        {
          onRouteReady: (demoRoute, routeScenicAlerts) => {
            setDemoAlerts([...routeScenicAlerts, ...INITIAL_ROAD_ALERTS]);
            setRoute(demoRoute);
            currentStepIndexRef.current = 0;
            setIsNavCameraFollowing(true);
            setIsNavigating(true);
          },
          onPositionUpdate: (pos, spd) => {
            setLocationState((prev) => ({
              ...prev,
              coords: pos,
              status: 'locked',
              updatedAt: Date.now(),
            }));
            setSpeedKmh(spd);
          },
          onFriendCheckIn: isFull
            ? (newPhoto) => {
                setDemoSandbox((prev) => ({
                  ...prev,
                  demoCheckIns: [newPhoto, ...prev.demoCheckIns],
                }));
                pushToast(
                  `${newPhoto.userName} vừa check-in gần bạn! 📸`,
                  `${newPhoto.locationName} — Bấm để xem ngay`,
                  'photo',
                  { photoId: newPhoto.id, coords: newPhoto.coords }
                );
              }
            : undefined,
          onCompleted: () => {
            setSpeedKmh(0);
            pushToast(
              'Hoàn thành chuyến đi mẫu! 🎉',
              'Bấm "Tắt Demo" để dọn sạch dữ liệu giả lập.',
              'success'
            );
          },
        },
        {
          speedMultiplier: demoSandbox.speedMultiplier,
          includeFriendCheckInEvent: isFull,
        }
      );
    },
    [demoSandbox.speedMultiplier, handleStopDemo, pushToast]
  );

  const handleToggleDemo = useCallback(() => {
    if (isDemoActive) {
      handleStopDemo();
    } else {
      handleStartDemoScenario('full_tour');
    }
  }, [isDemoActive, handleStopDemo, handleStartDemoScenario]);

  const handleToggleDemoPause = useCallback(() => {
    setDemoSandbox((prev) => {
      const nextPaused = !prev.isPaused;
      demoEngineRef.current?.setPaused(nextPaused);
      return { ...prev, isPaused: nextPaused };
    });
  }, []);

  const handleToggleDemoSpeed = useCallback(() => {
    setDemoSandbox((prev) => {
      const nextSpeed: 1 | 2 = prev.speedMultiplier === 1 ? 2 : 1;
      demoEngineRef.current?.setSpeedMultiplier(nextSpeed);
      return { ...prev, speedMultiplier: nextSpeed };
    });
  }, []);

  const handleRunGuideAction = useCallback(
    (featureId: string, scenarioId: DemoScenarioId) => {
      if (featureId === 'guide-layers') {
        setIsLayersOpen(true);
        return;
      }
      if (featureId === 'guide-locket') {
        setIsCameraOpen(true);
        return;
      }
      if (featureId === 'guide-search') {
        handleSelectPlace({
          id: 'guide-landmark-81',
          name: 'Landmark 81',
          address: '720A Điện Biên Phủ, Vinhomes Tân Cảng, Bình Thạnh, TP. Hồ Chí Minh',
          coords: { lat: 10.7949, lng: 106.7218 },
        });
        return;
      }
      if (scenarioId !== 'none') {
        handleStartDemoScenario(scenarioId);
      }
    },
    [flyTo, handleRouteToDestination, handleStartDemoScenario]
  );

  const handleSavePhoto = useCallback(
    async (newPhoto: PhotoCheckIn) => {
      setRealPhotos((prev) => [newPhoto, ...prev]);
      await upsertPhoto(newPhoto);
      broadcastMyCheckIn(userIdentityRef.current, newPhoto);
      flyTo(newPhoto.coords, 15.6);
      pushToast(
        newPhoto.mediaType === 'video'
          ? 'Đã ghim video lên bản đồ! 🎬'
          : 'Đã ghim ảnh lên bản đồ! 📍',
        newPhoto.locationName,
        'photo',
        { photoId: newPhoto.id, coords: newPhoto.coords }
      );
    },
    [flyTo, pushToast]
  );

  const handleDeletePhoto = useCallback(
    async (photoId: string) => {
      setRealPhotos((prev) => prev.filter((p) => p.id !== photoId));
      setDemoSandbox((prev) => ({
        ...prev,
        demoCheckIns: prev.demoCheckIns.filter((p) => p.id !== photoId),
      }));
      setSelectedPhotoId((curr) => (curr === photoId ? null : curr));
      await deleteCheckIn(photoId);
      pushToast('Đã xóa kỷ niệm khỏi bản đồ', 'Ghim check-in và dữ liệu đã được gỡ bỏ.', 'info');
    },
    [pushToast]
  );

  const handleToggleLike = useCallback((photoId: string) => {
    const updateList = (list: PhotoCheckIn[], persist: boolean) =>
      list.map((p) => {
        if (p.id !== photoId) return p;
        const nextLiked = !p.isLiked;
        const updated = {
          ...p,
          isLiked: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
        if (persist) upsertPhoto(updated);
        return updated;
      });

    setRealPhotos((prev) => updateList(prev, true));
    setDemoSandbox((prev) => ({
      ...prev,
      demoCheckIns: updateList(prev.demoCheckIns, false),
    }));
  }, []);

  const handleAddReaction = useCallback((photoId: string, emoji: string) => {
    const updateList = (list: PhotoCheckIn[], persist: boolean) =>
      list.map((p) => {
        if (p.id !== photoId) return p;
        const updated = { ...p, reactions: [...p.reactions, emoji] };
        if (persist) upsertPhoto(updated);
        return updated;
      });

    setRealPhotos((prev) => updateList(prev, true));
    setDemoSandbox((prev) => ({
      ...prev,
      demoCheckIns: updateList(prev.demoCheckIns, false),
    }));
  }, []);

  const handleAddComment = useCallback(
    (photoId: string, text: string) => {
      const newComment: PhotoComment = {
        id: `cmt-${Date.now()}`,
        photoId,
        authorName: userIdentity.displayName,
        authorAvatar: userIdentity.avatarUrl,
        text,
        timestamp: Date.now(),
      };
      setCommentsMap((prev) => {
        const next = {
          ...prev,
          [photoId]: [...(prev[photoId] ?? []), newComment],
        };
        saveComments(next);
        return next;
      });
    },
    [userIdentity.avatarUrl, userIdentity.displayName]
  );

  const handleSelectPhotoPin = useCallback(
    (photo: PhotoCheckIn) => {
      flyTo(photo.coords, 15.4);
      setSelectedPhotoId(photo.id);
    },
    [flyTo]
  );

  const handleSelectFriendPin = useCallback(
    (friend: FriendProfile) => {
      flyTo(friend.coords, 15.2);
      pushToast(`${friend.name} (${friend.handle})`, friend.statusText, 'info');
    },
    [flyTo, pushToast]
  );

  const handleSelectAlertPin = useCallback(
    (alert: RoadAlert) => {
      flyTo(alert.coords, 15.4);
      pushToast(alert.title, alert.description, 'alert');
    },
    [flyTo, pushToast]
  );

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-mapo-bgLight dark:bg-mapo-bgDark">
      {/* Full-Viewport MapLibre GL Canvas */}
      <MapCanvas
        mapBaseType={settings.mapBaseType}
        resolvedTheme={resolvedTheme}
        uiTextScale={settings.uiTextScale}
        distanceUnit={settings.distanceUnit}
        overlays={settings.overlays}
        measureState={measureState}
        userLocation={navState ? { ...navState.snappedCoords, heading: navState.headingDegrees } : userLocation}
        selectedPlace={selectedPlace}
        photos={displayedPhotos}
        friends={displayedFriendProfiles}
        alerts={displayedAlerts}
        route={route}
        routeOptions={routeOptions}
        selectedRouteIndex={selectedRouteIndex}
        isNavigating={isNavigating}
        isNavCameraFollowing={isNavCameraFollowing}
        nextTurnManeuver={nextTurnManeuver}
        cameraTarget={cameraTarget}
        onSelectPhoto={handleSelectPhotoPin}
        onSelectFriend={handleSelectFriendPin}
        onSelectAlert={handleSelectAlertPin}
        onAddMeasurePoint={handleAddMeasurePoint}
        onSelectRouteIndex={handleSelectRouteIndex}
        onMapTapInspect={handleMapTapInspect}
        onSelectPoiInstant={handleSelectPoiInstant}
        onUserDragMap={handleUserDragMap}
        onNavCameraFree={() => setIsNavCameraFollowing(false)}
      />

      {/* Floating Header (Logo, Photon/Nominatim/Goong Search, Guide Pill, Layers Button, Settings Button) */}
      <TopFloatingBar
        mapBaseType={settings.mapBaseType}
        surfaceContrast={surfaceContrast}
        overlays={settings.overlays}
        distanceUnit={settings.distanceUnit}
        geocoding={settings.geocoding}
        userLocation={userLocation}
        activeDemoScenario={demoSandbox.activeScenario}
        isNavigating={isNavigating}
        onSelectPlace={handleSelectPlace}
        onOpenLayers={() => setIsLayersOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenGuide={() => setIsGuideOpen(true)}
      />

      {/* Compact Floating Active Demo Control Banner (Pause/Play, 1x/2x, Stop) */}
      <ActiveDemoBanner
        demoSandbox={demoSandbox}
        isNavigating={isNavigating}
        onTogglePause={handleToggleDemoPause}
        onToggleSpeed={handleToggleDemoSpeed}
        onStopDemo={handleStopDemo}
      />

      {/* Stage 1: Selected Place Detail Sheet (before clicking "Đường đi") */}
      {uiFlowStage === 'viewing_place' && selectedPlace && !isNavigating && (
        <PlaceDetailSheet
          place={selectedPlace}
          userLocation={userLocation}
          distanceUnit={settings.distanceUnit}
          isLoadingRoutes={isLoadingRoutes}
          onClose={() => {
            setSelectedPlace(null);
            setUiFlowStage('idle');
          }}
          onRequestDirections={(place) => handleRouteToDestination(place.coords, place.name)}
          onCheckInHere={() => setIsCameraOpen(true)}
          onOpenGeocodingSettings={() => setIsSettingsOpen(true)}
          onNotify={(title, subtitle) => pushToast(title, subtitle, 'success')}
        />
      )}

      {/* Stage 2: Multi-Route Overview Sheet (2-3 OSRM alternatives) */}
      {uiFlowStage === 'choosing_route' && routeOptions.length > 0 && !isNavigating && (
        <RouteOverviewSheet
          destinationName={selectedPlace?.name || route?.destinationName || 'Điểm đến'}
          routes={routeOptions}
          selectedRouteIndex={selectedRouteIndex}
          distanceUnit={settings.distanceUnit}
          onSelectRoute={handleSelectRouteIndex}
          onStartNavigation={handleStartNavigation}
          onBackToPlace={() => {
            setRoute(null);
            setRouteOptions([]);
            setUiFlowStage(selectedPlace ? 'viewing_place' : 'idle');
          }}
          onCancel={handleCancelRoute}
        />
      )}

      {/* Stage 3: Live 3D Turn-by-Turn Navigation Banner */}
      <NavigationBanner
        route={isNavigating ? route : null}
        navState={navState}
        isNavigating={isNavigating}
        isDemoActive={isDemoActive}
        isNavCameraFollowing={isNavCameraFollowing}
        speedKmh={speedKmh}
        distanceUnit={settings.distanceUnit}
        surfaceContrast={surfaceContrast}
        activeScenicAlert={activeScenicAlert}
        onStartNavigation={handleStartNavigation}
        onCancelRoute={handleCancelRoute}
        onDismissAlert={handleDismissScenicAlert}
        onRecenterNavCamera={handleRecenterNavCamera}
        onStopDemo={handleStopDemo}
      />

      {/* Interactive Distance Measure ToolBar */}
      <MeasureToolBar
        measureState={measureState}
        distanceUnit={settings.distanceUnit}
        onUndoLastPoint={handleUndoMeasurePoint}
        onClearPoints={handleClearMeasurePoints}
        onCloseMeasure={handleCloseMeasure}
      />

      {/* Interactive Toast Banner */}
      {toast && (
        <div
          className={`fixed left-3 right-3 z-40 max-w-md mx-auto animate-fadeIn ${
            isNavigating ? 'top-40' : 'top-[76px]'
          }`}
        >
          <div
            onClick={() => {
              if (toast.photoId) {
                const found = displayedPhotos.find((p) => p.id === toast.photoId);
                if (found) handleSelectPhotoPin(found);
                setToast(null);
              } else if (toast.coords) {
                flyTo(toast.coords, 15.4);
              }
            }}
            className={`rounded-2xl px-3.5 py-3 shadow-2xl backdrop-blur-xl border flex items-center gap-3 ${
              toast.photoId ? 'cursor-pointer' : ''
            } ${
              toast.type === 'alert'
                ? 'bg-mapo-alert/95 text-white border-orange-300/50'
                : toast.type === 'photo'
                  ? 'bg-slate-900/95 text-white border-sky-400/50'
                  : 'bg-white/95 dark:bg-mapo-surfaceDark/95 text-slate-900 dark:text-white border-white/70 dark:border-slate-700'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                toast.type === 'alert'
                  ? 'bg-white/20 text-mapo-accent'
                  : toast.type === 'photo'
                    ? 'bg-mapo-primary text-white'
                    : toast.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-sky-500/15 text-mapo-primary'
              }`}
            >
              {toast.type === 'photo' ? (
                <Camera className="w-4 h-4" />
              ) : toast.type === 'alert' ? (
                <Bell className="w-4 h-4" />
              ) : toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold leading-snug truncate">{toast.title}</p>
              {toast.subtitle && (
                <p
                  className={`text-[11px] mt-0.5 line-clamp-1 ${
                    toast.type === 'alert' || toast.type === 'photo'
                      ? 'text-slate-200'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {toast.subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setToast(null);
              }}
              aria-label="Đóng thông báo"
              className="p-1 opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Floating Dock + GPS Recenter */}
      <BottomDock
        surfaceContrast={surfaceContrast}
        friendCount={isDemoActive ? demoFriends.length + realFriends.length : realFriends.length}
        photoCount={displayedPhotos.length}
        gpsStatus={locationState.status}
        isCentered={locationState.isCentered}
        onOpenFriends={() => setIsFriendsOpen(true)}
        onOpenCamera={() => setIsCameraOpen(true)}
        onOpenTimeline={() => setIsTimelineOpen(true)}
        onRecenterGps={handleRecenterGps}
      />

      {/* Guide & Interactive At-Home Demo Testing Lab Modal */}
      <FeatureGuideModal
        isOpen={isGuideOpen}
        demoSandbox={demoSandbox}
        onClose={() => setIsGuideOpen(false)}
        onRunGuideAction={handleRunGuideAction}
        onStartScenario={handleStartDemoScenario}
        onTogglePause={handleToggleDemoPause}
        onToggleSpeed={handleToggleDemoSpeed}
        onResetDemo={handleStopDemo}
      />

      {/* Google Maps-style Map Layers Sheet */}
      <MapLayersSheet
        isOpen={isLayersOpen}
        mapBaseType={settings.mapBaseType}
        overlays={settings.overlays}
        isMeasuring={measureState.active}
        onClose={() => setIsLayersOpen(false)}
        onSelectBaseType={handleSelectBaseType}
        onToggleOverlay={handleToggleOverlay}
        onStartMeasure={handleStartMeasure}
      />

      {/* App Settings Modal (Profile, Theme, Demo Mode, Distance Unit, OTA) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        userIdentity={userIdentity}
        isDemoActive={isDemoActive}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onUpdateIdentity={handleUpdateIdentity}
        onToggleDemo={handleToggleDemo}
      />

      {/* Locket-style Instant Camera & Video Check-in Modal */}
      <CameraCheckInModal
        isOpen={isCameraOpen}
        userLocation={userLocation}
        userName={userIdentity.displayName}
        userAvatar={userIdentity.avatarUrl}
        onClose={() => setIsCameraOpen(false)}
        onSavePhoto={handleSavePhoto}
      />

      {/* Photo & Video Story Detail Modal */}
      <PhotoStoryModal
        photo={selectedPhoto}
        comments={selectedPhoto ? commentsMap[selectedPhoto.id] ?? [] : []}
        onClose={() => setSelectedPhotoId(null)}
        onToggleLike={handleToggleLike}
        onAddReaction={handleAddReaction}
        onAddComment={handleAddComment}
        onRouteToPhoto={(photo) => handleRouteToDestination(photo.coords, photo.locationName)}
        onDeletePhoto={handleDeletePhoto}
      />

      {/* Real Friend Invite Code & Radar Bottom Sheet */}
      <FriendRadarSheet
        isOpen={isFriendsOpen}
        userIdentity={userIdentity}
        realFriends={realFriends}
        demoFriends={demoFriends}
        isDemoActive={isDemoActive}
        prefillInviteCode={prefillInviteCode}
        userLocation={userLocation}
        onClose={() => setIsFriendsOpen(false)}
        onUpdateIdentity={handleUpdateIdentity}
        onAddFriendByCode={handleAddFriendByCode}
        onRemoveFriend={handleRemoveFriend}
        onFlyToCoords={(coords, label) => {
          flyTo(coords, 15.2);
          pushToast(`Đang xem vị trí của ${label}`);
        }}
        onRouteToCoords={(coords, label) => handleRouteToDestination(coords, label)}
        onMeetupPing={(name) =>
          pushToast(
            `Đã gửi lời mời hẹn gặp tới ${name}! 👋`,
            'Bạn bè sẽ nhận được tọa độ hiện tại của bạn.',
            'success'
          )
        }
        onStartDemoMode={handleToggleDemo}
        onNotify={(title, subtitle) => pushToast(title, subtitle, 'success')}
      />

      {/* Travel Timeline & Share Card Bottom Sheet */}
      <TravelTimelineSheet
        isOpen={isTimelineOpen}
        photos={displayedPhotos}
        totalDistanceKm={totalDistanceKm}
        userName={userIdentity.displayName}
        onClose={() => setIsTimelineOpen(false)}
        onSelectPhoto={handleSelectPhotoPin}
        onDeletePhoto={handleDeletePhoto}
        onNotify={(title, subtitle) => pushToast(title, subtitle, 'success')}
      />

      {/* Smooth Brand Splash Overlay */}
      {showSplash && (
        <div className="fixed inset-0 z-[60] bg-gradient-to-br from-mapo-bgLight via-sky-50 to-sky-100 dark:from-mapo-bgDark dark:to-slate-900 flex flex-col items-center justify-center gap-4 transition-opacity duration-300">
          <div className="w-24 h-24 rounded-[28px] bg-white shadow-2xl shadow-sky-500/25 p-2 flex items-center justify-center animate-bounce">
            <img src="./logo.png" alt="Mapo Logo" className="w-full h-full object-contain" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Mapo
            </h1>
            <p className="text-xs font-semibold text-mapo-primary mt-1">
              Bản đồ Du lịch & Check-in Tức thời
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
