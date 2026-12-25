import React from 'react';
import { BookOpen, Camera, Crosshair, Users } from 'lucide-react';
import type { GpsFixStatus, SurfaceContrastMode } from '../types/mapo';

interface BottomDockProps {
  surfaceContrast: SurfaceContrastMode;
  friendCount: number;
  photoCount: number;
  gpsStatus: GpsFixStatus;
  isCentered: boolean;
  onOpenFriends: () => void;
  onOpenCamera: () => void;
  onOpenTimeline: () => void;
  onRecenterGps: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  surfaceContrast,
  friendCount,
  photoCount,
  gpsStatus,
  isCentered,
  onOpenFriends,
  onOpenCamera,
  onOpenTimeline,
  onRecenterGps,
}) => {
  const isDarkSurface = surfaceContrast === 'dark-glass';
  const isRefining = gpsStatus === 'locating';

  const dockSurfaceClass = isDarkSurface
    ? 'bg-slate-900/[0.92] backdrop-blur-xl border border-slate-700/80 shadow-[0_12px_36px_rgba(0,0,0,0.5)]'
    : 'bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-2xl';

  const navItemClass = isDarkSurface
    ? 'text-slate-100 hover:text-sky-400'
    : 'text-slate-800 hover:text-mapo-primary';

  const gpsIconColorClass = isCentered
    ? 'text-[#0EA5E9]'
    : isDarkSurface
      ? 'text-slate-300'
      : 'text-slate-600';

  return (
    <>
      {/* Floating GPS Recenter Button (Google Maps-style instant flyTo & live state) */}
      <button
        type="button"
        onClick={onRecenterGps}
        aria-label="Định vị bản thân"
        title={
          isCentered
            ? 'Đang ở vị trí của bạn — Bấm để tinh chỉnh GPS'
            : 'Bay ngay về vị trí của bạn'
        }
        className={`fixed right-3.5 bottom-24 z-20 w-12 h-12 rounded-2xl flex items-center justify-center active:scale-95 transition-all ${gpsIconColorClass} ${
          isDarkSurface
            ? 'bg-slate-900/[0.92] backdrop-blur-xl border border-white/15 shadow-[0_8px_28px_rgba(0,0,0,0.45)] hover:bg-slate-800'
            : 'bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-[0_8px_28px_rgba(15,23,42,0.18)] hover:bg-sky-50'
        } ${isRefining ? 'ring-2 ring-mapo-primary/70 animate-pulse' : ''}`}
      >
        <Crosshair strokeWidth={2.3} className="w-5 h-5" />
      </button>

      {/* Bottom Floating Navigation Dock */}
      <nav
        aria-label="Thanh điều khiển chính"
        className="fixed bottom-0 left-0 right-0 z-20 px-4 safe-bottom pointer-events-none"
      >
        <div
          className={`max-w-sm mx-auto relative flex items-center justify-between px-4 h-16 rounded-3xl pointer-events-auto transition-colors ${dockSurfaceClass}`}
        >
          {/* Friend Radar Button */}
          <button
            type="button"
            onClick={onOpenFriends}
            className={`flex flex-col items-center justify-center gap-0.5 w-24 py-1.5 rounded-2xl active:scale-95 transition-all ${navItemClass}`}
          >
            <div className="relative">
              <Users className="w-5 h-5 stroke-[2.2]" />
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-mapo-primary text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                {friendCount}
              </span>
            </div>
            <span className="text-xs font-semibold">Bạn bè</span>
          </button>

          {/* Center Instant Check-in Camera Button (Locket-inspired) */}
          <button
            type="button"
            onClick={onOpenCamera}
            aria-label="Chụp ảnh hoặc quay video Check-in"
            className={`relative -mt-8 w-[68px] h-[68px] rounded-full bg-gradient-to-tr from-[#0284C7] via-[#0EA5E9] to-cyan-400 text-white shadow-xl shadow-sky-500/45 ring-4 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform ${
              isDarkSurface ? 'ring-slate-900' : 'ring-white'
            }`}
          >
            <span className="absolute inset-1 rounded-full border-2 border-mapo-accent/90 pointer-events-none" />
            <Camera strokeWidth={2.25} className="w-7 h-7 text-white drop-shadow-sm" />
          </button>

          {/* Travel Timeline Button */}
          <button
            type="button"
            onClick={onOpenTimeline}
            className={`flex flex-col items-center justify-center gap-0.5 w-24 py-1.5 rounded-2xl active:scale-95 transition-all ${navItemClass}`}
          >
            <div className="relative">
              <BookOpen className="w-5 h-5 stroke-[2.2]" />
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-mapo-accent text-slate-900 text-[10px] font-extrabold flex items-center justify-center shadow">
                {photoCount}
              </span>
            </div>
            <span className="text-xs font-semibold">Nhật ký</span>
          </button>
        </div>
      </nav>
    </>
  );
};
