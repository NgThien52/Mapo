import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Bell, Camera, CheckCircle2, Sparkles, X } from 'lucide-react';
import { MapCanvas, type CameraTarget } from './components/MapCanvas';
import { TopFloatingBar } from './components/TopFloatingBar';
import { NavigationHUD } from './components/NavigationHUD';
import { BottomDock } from './components/BottomDock';
import { CameraCheckInModal } from './components/CameraCheckInModal';
import { PhotoStoryModal } from './components/PhotoStoryModal';
import { FriendRadarSheet } from './components/FriendRadarSheet';
import { TravelTimelineSheet } from './components/TravelTimelineSheet';
import {
  INITIAL_FRIENDS,
  INITIAL_PHOTOS,
  INITIAL_ROAD_ALERTS,
} from './data/mockSocialData';
import {
  calculateBearing,
  calculateHaversineKm,
  DEFAULT_CENTER,
  fetchRoute,
  getCurrentPosition,
} from './services/mapService';
import {
  loadComments,
  loadSettings,
  loadStoredPhotos,
  loadTotalDistanceKm,
  saveAllPhotos,
  saveComments,
  saveSettings,
  saveTotalDistanceKm,
  upsertPhoto,
} from './services/storageService';
import { DemoEngine, playSoftAlertChime } from './services/demoEngine';
import { initOtaUpdater } from './services/otaService';
import type {
  AppSettings,
  FriendProfile,
  GeoPoint,
  MapStyleMode,
  PhotoCheckIn,
  PhotoComment,
  RoadAlert,
  RouteData,
  SearchPlaceResult,
  ToastNotification,
} from './types/mapo';

export const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [userLocation, setUserLocation] = useState<GeoPoint>(DEFAULT_CENTER);
  const [isLocating, setIsLocating] = useState(false);

  const [photos, setPhotos] = useState<PhotoCheckIn[]>(INITIAL_PHOTOS);
  const [friends] = useState<FriendProfile[]>(INITIAL_FRIENDS);
  const [roadAlerts, setRoadAlerts] = useState<RoadAlert[]>(INITIAL_ROAD_ALERTS);
  const [commentsMap, setCommentsMap] = useState<Record<string, PhotoComment[]>>(() =>
    loadComments()
  );
  const [totalDistanceKm, setTotalDistanceKm] = useState<number>(() => loadTotalDistanceKm());

  const [route, setRoute] = useState<RouteData | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [activeAlert, setActiveAlert] = useState<RoadAlert | null>(null);

  const [isDemoActive, setIsDemoActive] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);

  // Modals & Sheets state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastNotification | null>(null);

  const demoEngineRef = useRef<DemoEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const triggeredAlertsRef = useRef<Set<string>>(new Set());
  const lastNavPointRef = useRef<GeoPoint | null>(null);

  const selectedPhoto = photos.find((p) => p.id === selectedPhotoId) ?? null;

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

  const flyTo = useCallback((coords: GeoPoint, zoom = 15.2, pitch = 0) => {
    setCameraTarget({
      coords,
      zoom,
      pitch,
      id: Date.now() + Math.random(),
    });
  }, []);

  // Sync Dark mode class with mapStyle
  useEffect(() => {
    const root = document.documentElement;
    if (settings.mapStyle === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  // Initial Boot: OTA Updater + IndexedDB load + GPS check + Splash dismiss
  useEffect(() => {
    initOtaUpdater();

    let mounted = true;

    (async () => {
      const stored = await loadStoredPhotos();
      if (mounted && stored && stored.length > 0) {
        setPhotos(stored);
      } else {
        await saveAllPhotos(INITIAL_PHOTOS);
      }

      const gps = await getCurrentPosition();
      if (mounted) {
        setUserLocation(gps.coords);
        if (!gps.isFallback) {
          flyTo(gps.coords, 14.5);
        }
      }
    })();

    const splashTimer = window.setTimeout(() => {
      if (mounted) setShowSplash(false);
    }, 650);

    return () => {
      mounted = false;
      window.clearTimeout(splashTimer);
    };
  }, [flyTo]);

  // Cleanup DemoEngine on unmount
  useEffect(() => {
    return () => {
      demoEngineRef.current?.stop();
    };
  }, []);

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
      if (isFriendsOpen) {
        setIsFriendsOpen(false);
        return true;
      }
      if (isTimelineOpen) {
        setIsTimelineOpen(false);
        return true;
      }
      if (isDemoActive) {
        demoEngineRef.current?.stop();
        setIsDemoActive(false);
        setIsNavigating(false);
        setRoute(null);
        setActiveAlert(null);
        return true;
      }
      if (isNavigating) {
        setIsNavigating(false);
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
  }, [isCameraOpen, selectedPhotoId, isFriendsOpen, isTimelineOpen, isDemoActive, isNavigating, route]);

  // Real GPS Watch when navigating (non-Demo mode)
  useEffect(() => {
    if (!isNavigating || isDemoActive) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextCoords: GeoPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading ?? undefined,
          speed: pos.coords.speed != null ? Math.max(0, pos.coords.speed * 3.6) : 0,
        };

        setUserLocation((prev) => {
          const movedKm = calculateHaversineKm(prev, nextCoords);
          const heading =
            nextCoords.heading ?? (movedKm > 0.005 ? calculateBearing(prev, nextCoords) : prev.heading);
          if (movedKm > 0.01 && movedKm < 2) {
            setTotalDistanceKm((d) => {
              const updated = d + movedKm;
              saveTotalDistanceKm(updated);
              return updated;
            });
          }
          return { ...nextCoords, heading };
        });

        setSpeedKmh(nextCoords.speed ?? 0);
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isNavigating, isDemoActive]);

  // Proximity Road Alert Detection during Navigation
  useEffect(() => {
    if (!isNavigating) return;

    for (const alert of roadAlerts) {
      if (triggeredAlertsRef.current.has(alert.id)) continue;
      const distKm = calculateHaversineKm(userLocation, alert.coords);
      if (distKm <= 0.25) {
        triggeredAlertsRef.current.add(alert.id);
        setActiveAlert(alert);
        playSoftAlertChime();
        break;
      }
    }
  }, [userLocation, isNavigating, roadAlerts]);

  const handleChangeMapStyle = useCallback((mode: MapStyleMode) => {
    setSettings((prev) => ({ ...prev, mapStyle: mode }));
  }, []);

  const handleRecenterGps = useCallback(async () => {
    setIsLocating(true);
    try {
      const gps = await getCurrentPosition();
      setUserLocation(gps.coords);
      flyTo(gps.coords, 15.2);
      if (gps.isFallback) {
        pushToast('Đã định vị mặc định tại TP.HCM', 'Cấp quyền GPS để cập nhật vị trí chính xác hơn.');
      } else {
        pushToast('Đã cập nhật vị trí GPS của bạn', undefined, 'success');
      }
    } finally {
      setIsLocating(false);
    }
  }, [flyTo, pushToast]);

  const handleRouteToDestination = useCallback(
    async (destCoords: GeoPoint, destName: string) => {
      if (isDemoActive) {
        demoEngineRef.current?.stop();
        setIsDemoActive(false);
      }
      setIsNavigating(false);
      setActiveStepIndex(0);
      setActiveAlert(null);
      triggeredAlertsRef.current.clear();

      pushToast('Đang tính toán lộ trình OSRM...', destName, 'info');
      const newRoute = await fetchRoute(userLocation, destCoords, destName);
      setRoute(newRoute);
      setToast(null);
    },
    [isDemoActive, pushToast, userLocation]
  );

  const handleSelectPlace = useCallback(
    (place: SearchPlaceResult) => {
      handleRouteToDestination(place.coords, place.name);
    },
    [handleRouteToDestination]
  );

  const handleStartNavigation = useCallback(() => {
    if (!route) return;
    triggeredAlertsRef.current.clear();
    setActiveStepIndex(0);
    setIsNavigating(true);
    pushToast('Đã bật chế độ dẫn đường 3D', `Đích đến: ${route.destinationName}`, 'success');
  }, [route, pushToast]);

  const handleCancelRoute = useCallback(() => {
    setIsNavigating(false);
    setRoute(null);
    setActiveAlert(null);
    setSpeedKmh(0);
    setActiveStepIndex(0);
  }, []);

  const handleStopDemo = useCallback(() => {
    demoEngineRef.current?.stop();
    setIsDemoActive(false);
    setIsNavigating(false);
    setRoute(null);
    setActiveAlert(null);
    setSpeedKmh(0);
    lastNavPointRef.current = null;
    pushToast('Đã tắt Demo Mode', 'Bạn có thể tự do khám phá bản đồ.');
  }, [pushToast]);

  const handleToggleDemo = useCallback(async () => {
    if (isDemoActive) {
      handleStopDemo();
      return;
    }

    if (!demoEngineRef.current) {
      demoEngineRef.current = new DemoEngine();
    }

    setIsFriendsOpen(false);
    setIsTimelineOpen(false);
    setSelectedPhotoId(null);
    triggeredAlertsRef.current.clear();
    lastNavPointRef.current = null;

    setIsDemoActive(true);
    pushToast(
      'Đang khởi chạy Demo Mode ✨',
      'Lộ trình mẫu: Nhà thờ Đức Bà → Cầu Ba Son → Thảo Điền',
      'info'
    );

    await demoEngineRef.current.start({
      onRouteReady: (demoRoute) => {
        setRoute(demoRoute);
        setActiveStepIndex(0);
        setIsNavigating(true);
      },
      onPositionUpdate: (pos, spd, progress) => {
        setUserLocation(pos);
        setSpeedKmh(spd);

        if (lastNavPointRef.current) {
          const segKm = calculateHaversineKm(lastNavPointRef.current, pos);
          if (segKm > 0 && segKm < 1) {
            setTotalDistanceKm((prev) => {
              const next = prev + segKm;
              saveTotalDistanceKm(next);
              return next;
            });
          }
        }
        lastNavPointRef.current = pos;

        setRoute((currRoute) => {
          if (currRoute && currRoute.steps.length > 0) {
            const idx = Math.min(
              currRoute.steps.length - 1,
              Math.floor(progress * currRoute.steps.length)
            );
            setActiveStepIndex(idx);
          }
          return currRoute;
        });
      },
      onFriendCheckIn: (newPhoto) => {
        setPhotos((prev) => [newPhoto, ...prev]);
        upsertPhoto(newPhoto);
        pushToast(
          `${newPhoto.userName} vừa check-in gần bạn! 📸`,
          `${newPhoto.locationName} — Bấm để xem ngay`,
          'photo',
          { photoId: newPhoto.id, coords: newPhoto.coords }
        );
      },
      onAlertTriggered: (alert) => {
        setRoadAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)]);
        setActiveAlert(alert);
      },
      onCompleted: () => {
        setIsDemoActive(false);
        setSpeedKmh(0);
        pushToast(
          'Hoàn thành chuyến đi mẫu! 🎉',
          'Bạn đã đến Thảo Điền, TP. Thủ Đức.',
          'success'
        );
      },
    });
  }, [isDemoActive, handleStopDemo, pushToast]);

  const handleSavePhoto = useCallback(
    async (newPhoto: PhotoCheckIn) => {
      setPhotos((prev) => [newPhoto, ...prev]);
      await upsertPhoto(newPhoto);
      flyTo(newPhoto.coords, 15.6);
      pushToast(
        'Đã ghim ảnh lên bản đồ! 📍',
        newPhoto.locationName,
        'photo',
        { photoId: newPhoto.id, coords: newPhoto.coords }
      );
    },
    [flyTo, pushToast]
  );

  const handleToggleLike = useCallback((photoId: string) => {
    setPhotos((prev) => {
      const updated = prev.map((p) => {
        if (p.id !== photoId) return p;
        const nextLiked = !p.isLiked;
        return {
          ...p,
          isLiked: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
      });
      const changed = updated.find((p) => p.id === photoId);
      if (changed) upsertPhoto(changed);
      return updated;
    });
  }, []);

  const handleAddReaction = useCallback((photoId: string, emoji: string) => {
    setPhotos((prev) => {
      const updated = prev.map((p) => {
        if (p.id !== photoId) return p;
        return {
          ...p,
          reactions: [...p.reactions, emoji],
        };
      });
      const changed = updated.find((p) => p.id === photoId);
      if (changed) upsertPhoto(changed);
      return updated;
    });
  }, []);

  const handleAddComment = useCallback(
    (photoId: string, text: string) => {
      const newComment: PhotoComment = {
        id: `cmt-${Date.now()}`,
        photoId,
        authorName: settings.userName,
        authorAvatar: settings.userAvatar,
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
    [settings.userAvatar, settings.userName]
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
        mapStyle={settings.mapStyle}
        userLocation={userLocation}
        photos={photos}
        friends={friends}
        alerts={roadAlerts}
        route={route}
        isNavigating={isNavigating}
        cameraTarget={cameraTarget}
        onSelectPhoto={handleSelectPhotoPin}
        onSelectFriend={handleSelectFriendPin}
        onSelectAlert={handleSelectAlertPin}
      />

      {/* Floating Header (Logo, Photon Search, Map Style, Demo Mode) */}
      <TopFloatingBar
        mapStyle={settings.mapStyle}
        onChangeMapStyle={handleChangeMapStyle}
        userLocation={userLocation}
        onSelectPlace={handleSelectPlace}
        isDemoActive={isDemoActive}
        onToggleDemo={handleToggleDemo}
        isNavigating={isNavigating}
      />

      {/* Route Preview Card & Live 3D Navigation HUD */}
      <NavigationHUD
        route={route}
        isNavigating={isNavigating}
        isDemoActive={isDemoActive}
        speedKmh={speedKmh}
        activeStepIndex={activeStepIndex}
        activeAlert={activeAlert}
        onStartNavigation={handleStartNavigation}
        onCancelRoute={handleCancelRoute}
        onDismissAlert={() => setActiveAlert(null)}
        onStopDemo={handleStopDemo}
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
                const found = photos.find((p) => p.id === toast.photoId);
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
        friendCount={friends.length}
        photoCount={photos.length}
        isLocating={isLocating}
        onOpenFriends={() => setIsFriendsOpen(true)}
        onOpenCamera={() => setIsCameraOpen(true)}
        onOpenTimeline={() => setIsTimelineOpen(true)}
        onRecenterGps={handleRecenterGps}
      />

      {/* Locket-style Instant Camera Check-in Modal */}
      <CameraCheckInModal
        isOpen={isCameraOpen}
        userLocation={userLocation}
        userName={settings.userName}
        userAvatar={settings.userAvatar}
        onClose={() => setIsCameraOpen(false)}
        onSavePhoto={handleSavePhoto}
      />

      {/* Photo Story Detail Modal */}
      <PhotoStoryModal
        photo={selectedPhoto}
        comments={selectedPhoto ? commentsMap[selectedPhoto.id] ?? [] : []}
        onClose={() => setSelectedPhotoId(null)}
        onToggleLike={handleToggleLike}
        onAddReaction={handleAddReaction}
        onAddComment={handleAddComment}
        onRouteToPhoto={(photo) => handleRouteToDestination(photo.coords, photo.locationName)}
      />

      {/* Friend Radar Bottom Sheet */}
      <FriendRadarSheet
        isOpen={isFriendsOpen}
        friends={friends}
        userLocation={userLocation}
        onClose={() => setIsFriendsOpen(false)}
        onFlyToFriend={(friend) => {
          flyTo(friend.coords, 15.2);
          pushToast(`Đang xem vị trí của ${friend.name}`, friend.statusText);
        }}
        onRouteToFriend={(friend) =>
          handleRouteToDestination(friend.coords, `Vị trí của ${friend.name}`)
        }
        onMeetupPing={(friend) =>
          pushToast(
            `Đã gửi lời mời hẹn gặp tới ${friend.name}! 👋`,
            'Bạn bè sẽ nhận được tọa độ hiện tại của bạn.',
            'success'
          )
        }
      />

      {/* Travel Timeline & Share Card Bottom Sheet */}
      <TravelTimelineSheet
        isOpen={isTimelineOpen}
        photos={photos}
        totalDistanceKm={totalDistanceKm}
        userName={settings.userName}
        onClose={() => setIsTimelineOpen(false)}
        onSelectPhoto={handleSelectPhotoPin}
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
