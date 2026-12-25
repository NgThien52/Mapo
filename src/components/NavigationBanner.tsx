import React from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Camera,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  LocateFixed,
  Navigation,
  RotateCcw,
  Sparkles,
  Sunset,
  X,
} from 'lucide-react';
import type {
  ActiveNavigationState,
  DistanceUnit,
  RouteData,
  ScenicWaypointAlert,
  SurfaceContrastMode,
} from '../types/mapo';
import { formatDistance, formatDuration } from '../services/mapService';

interface NavigationBannerProps {
  route: RouteData | null;
  navState: ActiveNavigationState | null;
  isNavigating: boolean;
  isDemoActive: boolean;
  isNavCameraFollowing: boolean;
  speedKmh: number;
  distanceUnit: DistanceUnit;
  surfaceContrast: SurfaceContrastMode;
  activeScenicAlert: ScenicWaypointAlert | null;
  onStartNavigation: () => void;
  onCancelRoute: () => void;
  onDismissAlert: (alertId: string) => void;
  onRecenterNavCamera: () => void;
  onStopDemo: () => void;
}

function getManeuverIcon(modifier?: string, type?: string, sizeClass = 'w-7 h-7') {
  if (type === 'arrive') return <Flag className={`${sizeClass} text-mapo-accent`} />;
  if (modifier === 'uturn') return <RotateCcw className={`${sizeClass} text-white`} />;
  if (modifier?.includes('left')) return <CornerUpLeft className={`${sizeClass} text-white`} />;
  if (modifier?.includes('right')) return <CornerUpRight className={`${sizeClass} text-white`} />;
  return <ArrowUp className={`${sizeClass} text-white`} />;
}

export const NavigationBanner: React.FC<NavigationBannerProps> = ({
  route,
  navState,
  isNavigating,
  isDemoActive,
  isNavCameraFollowing,
  speedKmh,
  distanceUnit,
  surfaceContrast,
  activeScenicAlert,
  onStartNavigation,
  onCancelRoute,
  onDismissAlert,
  onRecenterNavCamera,
  onStopDemo,
}) => {
  // 1. Route Preview Card (before clicking "Bắt đầu dẫn đường")
  if (route && !isNavigating) {
    return (
      <div className="fixed left-3 right-3 bottom-24 z-20 max-w-lg mx-auto animate-slideUp">
        <div className="rounded-3xl bg-white/95 dark:bg-mapo-surfaceDark/95 backdrop-blur-xl shadow-2xl border border-slate-200/90 dark:border-slate-700 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-mapo-primary">
                <Navigation className="w-3.5 h-3.5" />
                <span>Lộ trình đề xuất OSRM</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate mt-0.5">
                {route.destinationName}
              </h3>
              <div className="flex items-center gap-3 mt-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
                <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/70 text-mapo-primary font-bold">
                  {formatDistance(route.distanceMeters, distanceUnit)}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300 font-bold">
                  ⏱ {formatDuration(route.durationSeconds)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelRoute}
              aria-label="Đóng lộ trình"
              className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-4">
            <button
              type="button"
              onClick={onStartNavigation}
              className="col-span-2 py-3 rounded-2xl bg-mapo-primary hover:bg-mapo-primaryHover text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 transition-all active:scale-[0.98]"
            >
              <Navigation className="w-4 h-4 fill-current" />
              <span>Bắt đầu dẫn đường</span>
            </button>
            <button
              type="button"
              onClick={onCancelRoute}
              className="col-span-1 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm transition-colors"
            >
              Hủy
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Active Turn-by-Turn Navigation HUD
  if (!isNavigating || !route) return null;

  const currentStep = navState?.currentStep;
  const nextStep = navState?.nextStep ?? null;
  const distToManeuver = navState?.distanceToManeuverMeters ?? route.distanceMeters;
  const remainingDist = navState?.remainingTotalDistanceMeters ?? route.distanceMeters;
  const remainingDur = navState?.remainingTotalDurationSeconds ?? route.durationSeconds;

  const showThenStrip = Boolean(nextStep && distToManeuver <= 250);
  const isDarkSurface = surfaceContrast === 'dark-glass';

  return (
    <>
      {/* Top Two-Tier Google Maps Turn-by-Turn Banner */}
      <div className="fixed top-0 left-0 right-0 z-30 px-3 safe-top pointer-events-none">
        <div className="max-w-xl mx-auto space-y-2 pointer-events-auto">
          <div className="rounded-3xl overflow-hidden shadow-2xl border border-sky-500/35">
            {/* Primary Turn Card */}
            <div className="bg-slate-900/95 text-white p-3.5 backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-mapo-primary flex items-center justify-center shrink-0 shadow-lg shadow-sky-500/35">
                  {getManeuverIcon(currentStep?.nextManeuverModifier, currentStep?.nextManeuverType)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-extrabold text-mapo-accent tracking-tight leading-none tabular-nums">
                      {formatDistance(distToManeuver, distanceUnit)}
                    </span>
                    {isDemoActive && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-mapo-alert/25 text-orange-300 border border-orange-400/40">
                        <Sparkles className="w-3 h-3" /> DEMO
                      </span>
                    )}
                  </div>
                  <p className="text-base font-bold leading-snug line-clamp-2 mt-1">
                    {currentStep?.nextTurnInstruction || `Đi theo tuyến đến ${route.destinationName}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={isDemoActive ? onStopDemo : onCancelRoute}
                  className="shrink-0 px-3.5 py-2.5 rounded-2xl bg-red-500/20 hover:bg-red-500/35 text-red-300 font-bold text-xs border border-red-400/30 transition-colors"
                >
                  Kết thúc
                </button>
              </div>

              <div className="mt-2.5 pt-2 border-t border-slate-700/80 flex items-center justify-between gap-2 text-xs text-slate-300 font-medium">
                <span className="truncate max-w-[58%]">
                  Đang đi trên{' '}
                  <strong className="text-white">
                    {currentStep?.currentRoadName || route.destinationName}
                  </strong>
                </span>
                <span className="font-bold text-sky-300 tabular-nums shrink-0">
                  {formatDistance(remainingDist, distanceUnit)} • {formatDuration(remainingDur)}
                </span>
              </div>
            </div>

            {/* Secondary "Sau đó" Preview Strip (Google Maps-style when <= 250m to turn) */}
            {showThenStrip && nextStep && (
              <div className="bg-slate-800/95 text-slate-100 px-4 py-2.5 border-t border-slate-700/80 flex items-center gap-2 text-[13px] font-bold animate-fadeIn">
                <span className="text-sky-300 uppercase tracking-wider text-xs font-extrabold shrink-0">
                  Sau đó:
                </span>
                <span className="w-5 h-5 rounded-md bg-slate-700 flex items-center justify-center shrink-0">
                  {getManeuverIcon(
                    nextStep.nextManeuverModifier,
                    nextStep.nextManeuverType,
                    'w-3.5 h-3.5'
                  )}
                </span>
                <span className="truncate text-white">
                  {nextStep.nextTurnInstruction}
                </span>
              </div>
            )}
          </div>

          {/* Dynamic Route-Offset Scenic / Road Alert Banner (auto-dismisses once passed) */}
          {activeScenicAlert && (
            <div className="rounded-2xl bg-gradient-to-r from-mapo-alert to-orange-500 text-white shadow-2xl p-3 flex items-start gap-3 animate-fadeIn border border-white/25 transition-all duration-300">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                {activeScenicAlert.type === 'scenic_spot' ? (
                  <Sunset className="w-5 h-5 text-mapo-accent" />
                ) : activeScenicAlert.type === 'camera' ? (
                  <Camera className="w-5 h-5 text-white" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-mapo-accent" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-100">
                  {activeScenicAlert.type === 'scenic_spot'
                    ? `Gợi ý cảnh đẹp • Phía trước ${formatDistance(activeScenicAlert.distanceAheadMeters, distanceUnit)}`
                    : activeScenicAlert.type === 'camera'
                      ? `Camera phạt nguội • Phía trước ${formatDistance(activeScenicAlert.distanceAheadMeters, distanceUnit)}`
                      : `Cảnh báo giao thông • Phía trước ${formatDistance(activeScenicAlert.distanceAheadMeters, distanceUnit)}`}
                </p>
                <p className="text-sm font-extrabold leading-tight mt-0.5">
                  {activeScenicAlert.title}
                </p>
                <p className="text-xs text-orange-50 mt-0.5 leading-snug">
                  {activeScenicAlert.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDismissAlert(activeScenicAlert.id)}
                aria-label="Ẩn cảnh báo"
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-left Speedometer + Google Maps-style "Về giữa" Re-center Pill */}
      <div className="fixed left-3.5 bottom-24 z-30 flex items-end gap-2.5 pointer-events-none">
        <div className="w-20 h-20 rounded-3xl bg-slate-900/92 backdrop-blur-xl border-2 border-mapo-primary/70 shadow-2xl flex flex-col items-center justify-center text-white">
          <span className="text-2xl font-black leading-none tracking-tight text-sky-300 tabular-nums">
            {Math.round(speedKmh)}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
            km/h
          </span>
        </div>

        {!isNavCameraFollowing && (
          <button
            type="button"
            onClick={onRecenterNavCamera}
            className={`pointer-events-auto h-11 px-4 rounded-2xl font-extrabold text-xs flex items-center gap-2 shadow-xl backdrop-blur-xl active:scale-95 transition-all animate-fadeIn ${
              isDarkSurface
                ? 'bg-slate-900/95 text-white border border-white/15 hover:bg-slate-800'
                : 'bg-white/95 text-slate-900 border border-slate-200/90 hover:bg-sky-50'
            }`}
          >
            <LocateFixed className="w-4 h-4 text-[#0EA5E9]" strokeWidth={2.4} />
            <span>Về giữa</span>
          </button>
        )}
      </div>
    </>
  );
};
