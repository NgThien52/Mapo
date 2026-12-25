import React from 'react';
import { Ruler, Trash2, Undo2, X } from 'lucide-react';
import type { DistanceUnit, MeasureState } from '../types/mapo';
import { formatDistance } from '../services/mapService';

interface MeasureToolBarProps {
  measureState: MeasureState;
  distanceUnit: DistanceUnit;
  onUndoLastPoint: () => void;
  onClearPoints: () => void;
  onCloseMeasure: () => void;
}

export const MeasureToolBar: React.FC<MeasureToolBarProps> = ({
  measureState,
  distanceUnit,
  onUndoLastPoint,
  onClearPoints,
  onCloseMeasure,
}) => {
  if (!measureState.active) return null;

  const count = measureState.points.length;

  return (
    <div className="fixed left-3 right-3 bottom-24 z-30 max-w-md mx-auto animate-slideUp">
      <div className="rounded-3xl bg-white/95 dark:bg-mapo-surfaceDark/95 backdrop-blur-xl shadow-2xl border border-sky-200 dark:border-sky-800/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-mapo-primary text-white flex items-center justify-center shrink-0 shadow-md shadow-sky-500/30">
              <Ruler className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-mapo-primary">
                Đo khoảng cách ({count} điểm)
              </p>
              <p className="text-lg font-black text-slate-900 dark:text-white leading-tight tabular-nums">
                {count >= 2
                  ? formatDistance(measureState.totalDistanceMeters, distanceUnit)
                  : 'Chạm bản đồ để đặt điểm'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMeasure}
            aria-label="Đóng công cụ đo"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-3">
          <button
            type="button"
            disabled={count === 0}
            onClick={onUndoLastPoint}
            className="h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Hoàn tác</span>
          </button>
          <button
            type="button"
            disabled={count === 0}
            onClick={onClearPoints}
            className="h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa điểm</span>
          </button>
          <button
            type="button"
            onClick={onCloseMeasure}
            className="h-9 rounded-xl bg-mapo-primary hover:bg-mapo-primaryHover text-white font-extrabold text-xs flex items-center justify-center gap-1 shadow-sm"
          >
            <span>Đóng</span>
          </button>
        </div>
      </div>
    </div>
  );
};
