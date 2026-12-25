import React from 'react';
import { FastForward, Pause, Play, Sparkles, X } from 'lucide-react';
import type { DemoSandboxState } from '../types/mapo';
import { DEMO_SCENARIO_LABELS } from '../data/featureGuideData';

interface ActiveDemoBannerProps {
  demoSandbox: DemoSandboxState;
  isNavigating: boolean;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onStopDemo: () => void;
}

export const ActiveDemoBanner: React.FC<ActiveDemoBannerProps> = ({
  demoSandbox,
  isNavigating,
  onTogglePause,
  onToggleSpeed,
  onStopDemo,
}) => {
  if (demoSandbox.activeScenario === 'none') return null;

  const isDriving =
    demoSandbox.activeScenario === 'full_tour' ||
    demoSandbox.activeScenario === 'nav_scenic_drive' ||
    demoSandbox.activeScenario === 'off_route_reroute';

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 z-30 animate-fadeIn pointer-events-auto ${
        isNavigating ? 'bottom-[180px]' : 'top-[72px]'
      }`}
    >
      <div className="flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full bg-slate-900/92 backdrop-blur-xl text-white border border-emerald-400/45 shadow-2xl">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
        <Sparkles className="w-3.5 h-3.5 text-mapo-accent shrink-0" />
        <span className="text-[11px] font-extrabold whitespace-nowrap max-w-[155px] sm:max-w-[220px] truncate mr-1">
          {DEMO_SCENARIO_LABELS[demoSandbox.activeScenario]}
        </span>

        {isDriving && (
          <>
            <button
              type="button"
              onClick={onTogglePause}
              title={demoSandbox.isPaused ? 'Tiếp tục mô phỏng' : 'Tạm dừng mô phỏng'}
              className="h-7 px-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
            >
              {demoSandbox.isPaused ? (
                <Play className="w-3 h-3 fill-current text-emerald-300" />
              ) : (
                <Pause className="w-3 h-3 text-amber-300" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleSpeed}
              title="Đổi tốc độ mô phỏng 1x / 2x"
              className={`h-7 px-2 rounded-full text-[11px] font-black flex items-center gap-0.5 transition-colors ${
                demoSandbox.speedMultiplier === 2
                  ? 'bg-amber-500 text-white'
                  : 'bg-white/15 hover:bg-white/25 text-sky-200'
              }`}
            >
              <FastForward className="w-3 h-3" />
              <span>{demoSandbox.speedMultiplier}x</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onStopDemo}
          title="Tắt Demo & Dọn dữ liệu mẫu"
          className="h-7 px-2.5 rounded-full bg-[#FF5A36] hover:bg-orange-600 text-white text-[11px] font-extrabold flex items-center gap-1 transition-colors"
        >
          <X className="w-3 h-3" />
          <span>Tắt Demo</span>
        </button>
      </div>
    </div>
  );
};
