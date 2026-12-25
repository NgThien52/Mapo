import React from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Camera,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Navigation,
  Sparkles,
  Sunset,
  X,
} from 'lucide-react';
import type { RoadAlert, RouteData } from '../types/mapo';
import { formatDistance, formatDuration } from '../services/mapService';

interface NavigationHUDProps {
  route: RouteData | null;
  isNavigating: boolean;
  isDemoActive: boolean;
  speedKmh: number;
  activeStepIndex: number;
  activeAlert: RoadAlert | null;
  onStartNavigation: () => void;
  onCancelRoute: () => void;
  onDismissAlert: () => void;
  onStopDemo: () => void;
}

function getManeuverIcon(modifier?: string, type?: string) {
  if (type === 'arrive') return <Flag className="w-7 h-7 text-mapo-accent" />;
  if (modifier?.includes('left')) return <CornerUpLeft className="w-7 h-7 text-white" />;
  if (modifier?.includes('right')) return <CornerUpRight className="w-7 h-7 text-white" />;
  return <ArrowUp className="w-7 h-7 text-white" />;
}

export const NavigationHUD: React.FC<NavigationHUDProps> = ({
  route,
  isNavigating,
  isDemoActive,
  speedKmh,
  activeStepIndex,
  activeAlert,
  onStartNavigation,
  onCancelRoute,
  onDismissAlert,
  onStopDemo,
}) => {
  // 1. Route Preview Card (before clicking "Bắt đầu dẫn đường")
  if (route && !isNavigating) {
    return (
      <div className="fixed left-3 right-3 bottom-24 z-20 max-w-lg mx-auto animate-slideUp">
        <div className="rounded-3xl bg-white/95 dark:bg-mapo-surfaceDark/95 backdrop-blur-xl shadow-2xl border border-white/70 dark:border-slate-700 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-mapo-primary">
                <Navigation className="w-3.5 h-3.5" />
                <span>Lộ trình đề xuất OSRM</span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                {route.destinationName}
              </h3>
              <div className="flex items-center gap-3 mt-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/70 text-mapo-primary font-bold">
                  {formatDistance(route.distanceMeters)}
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
              className="col-span-2 h-11 rounded-2xl bg-mapo-primary hover:bg-mapo-primaryHover text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 transition-all active:scale-[0.98]"
            >
              <Navigation className="w-4 h-4 fill-current" />
              <span>Bắt đầu dẫn đường</span>
            </button>
            <button
              type="button"
              onClick={onCancelRoute}
              className="col-span-1 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm transition-colors"
            >
              Hủy
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Active Navigation Mode HUD
  if (!isNavigating || !route) return null;

  const currentStep = route.steps[Math.min(activeStepIndex, Math.max(0, route.steps.length - 1))];

  return (
    <>
      {/* Top Turn-by-Turn Instruction Banner */}
      <div className="fixed top-0 left-0 right-0 z-30 px-3 safe-top pointer-events-none">
        <div className="max-w-xl mx-auto space-y-2 pointer-events-auto">
          <div className="rounded-3xl bg-slate-900/95 text-white shadow-2xl border border-sky-500/35 p-3.5 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-mapo-primary flex items-center justify-center shrink-0 shadow-lg shadow-sky-500/35">
                {getManeuverIcon(currentStep?.maneuverModifier, currentStep?.maneuverType)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-mapo-accent uppercase tracking-wide">
                    {currentStep ? formatDistance(currentStep.distance) : formatDistance(route.distanceMeters)}
                  </span>
                  {isDemoActive && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-mapo-alert/25 text-orange-300 border border-orange-400/40">
                      <Sparkles className="w-3 h-3" /> DEMO
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base font-extrabold leading-snug line-clamp-2 mt-0.5">
                  {currentStep?.instruction || `Đi theo tuyến đến ${route.destinationName}`}
                </p>
              </div>
              <button
                type="button"
                onClick={isDemoActive ? onStopDemo : onCancelRoute}
                className="shrink-0 px-3 py-2 rounded-2xl bg-red-500/20 hover:bg-red-500/35 text-red-300 font-bold text-xs border border-red-400/30 transition-colors"
              >
                Kết thúc
              </button>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-slate-700/80 flex items-center justify-between text-xs text-slate-300 font-medium">
              <span className="truncate max-w-[60%]">🎯 {route.destinationName}</span>
              <span className="font-bold text-sky-300">
                {formatDistance(route.distanceMeters)} • {formatDuration(route.durationSeconds)}
              </span>
            </div>
          </div>

          {/* Road Alert Proximity Banner */}
          {activeAlert && (
            <div className="rounded-2xl bg-gradient-to-r from-mapo-alert to-orange-500 text-white shadow-2xl p-3 flex items-start gap-3 animate-fadeIn border border-white/25">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                {activeAlert.type === 'scenic_spot' ? (
                  <Sunset className="w-5 h-5 text-mapo-accent" />
                ) : activeAlert.type === 'camera' ? (
                  <Camera className="w-5 h-5 text-white" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-mapo-accent" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-100">
                  {activeAlert.type === 'scenic_spot'
                    ? 'Gợi ý cảnh đẹp dọc đường'
                    : activeAlert.type === 'camera'
                      ? 'Cảnh báo Camera phạt nguội'
                      : 'Cảnh báo giao thông'}
                </p>
                <p className="text-sm font-extrabold leading-tight mt-0.5">{activeAlert.title}</p>
                <p className="text-xs text-orange-50 mt-0.5 leading-snug">{activeAlert.description}</p>
              </div>
              <button
                type="button"
                onClick={onDismissAlert}
                aria-label="Ẩn cảnh báo"
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-left Speedometer Gauge */}
      <div className="fixed left-3.5 bottom-24 z-30 pointer-events-none">
        <div className="w-20 h-20 rounded-3xl bg-slate-900/92 backdrop-blur-xl border-2 border-mapo-primary/70 shadow-2xl flex flex-col items-center justify-center text-white">
          <span className="text-2xl font-black leading-none tracking-tight text-sky-300 tabular-nums">
            {Math.round(speedKmh)}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
            km/h
          </span>
        </div>
      </div>
    </>
  );
};
