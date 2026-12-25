import React from 'react';
import { ArrowLeft, Check, Navigation, Route, X } from 'lucide-react';
import type { DistanceUnit, RouteOption } from '../types/mapo';
import { formatDistance, formatDuration } from '../services/mapService';

interface RouteOverviewSheetProps {
  destinationName: string;
  routes: RouteOption[];
  selectedRouteIndex: number;
  distanceUnit: DistanceUnit;
  onSelectRoute: (index: number) => void;
  onStartNavigation: () => void;
  onBackToPlace: () => void;
  onCancel: () => void;
}

export const RouteOverviewSheet: React.FC<RouteOverviewSheetProps> = ({
  destinationName,
  routes,
  selectedRouteIndex,
  distanceUnit,
  onSelectRoute,
  onStartNavigation,
  onBackToPlace,
  onCancel,
}) => {
  if (routes.length === 0) return null;

  const activeRoute = routes[selectedRouteIndex] ?? routes[0];

  return (
    <div className="fixed left-3 right-3 bottom-24 z-30 max-w-lg mx-auto animate-slideUp">
      <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl border border-slate-200/90 dark:border-slate-700 p-4 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToPlace}
              aria-label="Quay lại địa điểm"
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-mapo-primary flex items-center gap-1">
                <Route className="w-3.5 h-3.5" />
                <span>Chọn tuyến đường ({routes.length} phương án)</span>
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {destinationName}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Hủy lộ trình"
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Route Alternatives List */}
        <div className="space-y-2 max-h-48 overflow-y-auto mapo-scroll pr-0.5">
          {routes.map((opt) => {
            const selected = opt.index === selectedRouteIndex;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectRoute(opt.index)}
                className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 ${
                  selected
                    ? 'bg-sky-50/90 dark:bg-sky-950/60 border-[#0EA5E9] ring-1 ring-[#0EA5E9]/40 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/75 border-slate-200/80 dark:border-slate-700 hover:border-sky-300'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-sm font-extrabold tabular-nums ${
                        selected ? 'text-[#0284C7] dark:text-sky-300' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatDistance(opt.distanceMeters, distanceUnit)}
                    </span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      • {formatDuration(opt.durationSeconds)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                        opt.isShortest
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                          : opt.isFastest
                            ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300'
                            : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-1">
                    {opt.summaryStreet}
                  </p>
                </div>

                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    selected
                      ? 'bg-[#0EA5E9] text-white'
                      : 'border-2 border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Start Navigation CTA */}
        <button
          type="button"
          onClick={onStartNavigation}
          className="w-full py-3 rounded-2xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 active:scale-[0.98] transition-all"
        >
          <Navigation className="w-4 h-4 fill-current" />
          <span>
            Bắt đầu dẫn đường ({formatDistance(activeRoute.distanceMeters, distanceUnit)})
          </span>
        </button>
      </div>
    </div>
  );
};
