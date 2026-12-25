import React from 'react';
import { BookOpen, Camera, Crosshair, Loader2, Users } from 'lucide-react';

interface BottomDockProps {
  friendCount: number;
  photoCount: number;
  isLocating: boolean;
  onOpenFriends: () => void;
  onOpenCamera: () => void;
  onOpenTimeline: () => void;
  onRecenterGps: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  friendCount,
  photoCount,
  isLocating,
  onOpenFriends,
  onOpenCamera,
  onOpenTimeline,
  onRecenterGps,
}) => {
  return (
    <>
      {/* Floating GPS Recenter Button */}
      <button
        type="button"
        onClick={onRecenterGps}
        aria-label="Định vị của tôi"
        title="Định vị của tôi (GPS)"
        className="fixed right-3.5 bottom-24 z-20 w-12 h-12 rounded-2xl bg-white/95 dark:bg-mapo-surfaceDark/95 backdrop-blur-md shadow-glass border border-white/70 dark:border-slate-700 flex items-center justify-center text-mapo-primary hover:bg-sky-50 dark:hover:bg-slate-800 active:scale-95 transition-all"
      >
        {isLocating ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <Crosshair className="w-5 h-5" />
        )}
      </button>

      {/* Bottom Floating Navigation Dock */}
      <nav
        aria-label="Thanh điều khiển chính"
        className="fixed bottom-0 left-0 right-0 z-20 px-4 safe-bottom pointer-events-none"
      >
        <div className="max-w-sm mx-auto relative flex items-center justify-between px-4 h-16 rounded-3xl bg-white/94 dark:bg-mapo-surfaceDark/94 backdrop-blur-xl shadow-2xl border border-white/70 dark:border-slate-700/80 pointer-events-auto">
          {/* Friend Radar Button */}
          <button
            type="button"
            onClick={onOpenFriends}
            className="flex flex-col items-center justify-center gap-0.5 w-24 py-1.5 rounded-2xl text-slate-600 dark:text-slate-300 hover:text-mapo-primary dark:hover:text-sky-400 active:scale-95 transition-all"
          >
            <div className="relative">
              <Users className="w-5 h-5" />
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-mapo-primary text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                {friendCount}
              </span>
            </div>
            <span className="text-[11px] font-bold">Bạn bè</span>
          </button>

          {/* Center Instant Check-in Camera Button (Locket-inspired) */}
          <button
            type="button"
            onClick={onOpenCamera}
            aria-label="Chụp ảnh Check-in tức thời"
            className="relative -mt-8 w-[68px] h-[68px] rounded-full bg-gradient-to-tr from-mapo-primary via-sky-500 to-cyan-400 text-white shadow-xl shadow-sky-500/45 ring-4 ring-white dark:ring-mapo-surfaceDark flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
          >
            <span className="absolute inset-1 rounded-full border-2 border-mapo-accent/90 pointer-events-none" />
            <Camera className="w-7 h-7 drop-shadow-sm" />
          </button>

          {/* Travel Timeline Button */}
          <button
            type="button"
            onClick={onOpenTimeline}
            className="flex flex-col items-center justify-center gap-0.5 w-24 py-1.5 rounded-2xl text-slate-600 dark:text-slate-300 hover:text-mapo-primary dark:hover:text-sky-400 active:scale-95 transition-all"
          >
            <div className="relative">
              <BookOpen className="w-5 h-5" />
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-mapo-accent text-slate-900 text-[10px] font-extrabold flex items-center justify-center shadow">
                {photoCount}
              </span>
            </div>
            <span className="text-[11px] font-bold">Nhật ký</span>
          </button>
        </div>
      </nav>
    </>
  );
};
