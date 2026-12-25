import React, { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Monitor,
  Moon,
  RefreshCw,
  Ruler,
  Settings,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppSettings, DistanceUnit, ThemeMode } from '../types/mapo';
import { APP_VERSION, checkOtaUpdateManual } from '../services/otaService';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  isDemoActive: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleDemo: () => void;
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: React.ReactNode }> = [
  { id: 'light', label: 'Sáng', icon: <Sun className="w-4 h-4" /> },
  { id: 'dark', label: 'Tối', icon: <Moon className="w-4 h-4" /> },
  { id: 'system', label: 'Hệ thống', icon: <Monitor className="w-4 h-4" /> },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  isDemoActive,
  onClose,
  onUpdateSettings,
  onToggleDemo,
}) => {
  const [isCheckingOta, setIsCheckingOta] = useState(false);
  const [otaMessage, setOtaMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheckOta = async () => {
    setIsCheckingOta(true);
    setOtaMessage(null);
    try {
      const res = await checkOtaUpdateManual(false);
      setOtaMessage(res.message);
    } finally {
      setIsCheckingOta(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[86dvh] rounded-t-[32px] sm:rounded-[32px] bg-white dark:bg-mapo-surfaceDark shadow-2xl border border-white/60 dark:border-slate-700 flex flex-col animate-slideUp safe-bottom overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Handle */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-sky-400 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                Cài đặt Mapo
              </h2>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Giao diện, mô phỏng du lịch & cập nhật OTA
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 overflow-y-auto mapo-scroll">
          {/* Section 1: App & Map Theme */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Giao diện ứng dụng & Bản đồ
            </h3>
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/90">
              {THEME_OPTIONS.map((opt) => {
                const active = settings.themeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ themeMode: opt.id })}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-mapo-primary shadow-sm ring-1 ring-sky-200 dark:ring-sky-500/40'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Khi chọn loại bản đồ <strong>Mặc định</strong>, nền bản đồ vector tự động đồng bộ giữa giao diện Sáng và Tối.
            </p>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Section 2: Utilities & Demo Mode */}
          <section className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tiện ích & Mô phỏng
            </h3>

            {/* Demo Mode Switch */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 to-amber-50/60 dark:from-sky-950/50 dark:to-slate-800/80 border border-sky-200/70 dark:border-sky-800/50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-mapo-primary text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles className="w-5 h-5 text-mapo-accent" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Chế độ Giả lập Du lịch
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    {isDemoActive
                      ? 'Đang chạy lộ trình mẫu 3D & thông báo trực tiếp'
                      : 'Tự động dẫn đường 3D, check-in bạn bè & cảnh báo'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isDemoActive}
                onClick={() => {
                  const willStart = !isDemoActive;
                  onToggleDemo();
                  if (willStart) onClose();
                }}
                className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${
                  isDemoActive ? 'bg-mapo-alert' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    isDemoActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Distance Units */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center gap-2.5">
                <Ruler className="w-4 h-4 text-mapo-primary" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Đơn vị khoảng cách
                </span>
              </div>
              <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                {(
                  [
                    { id: 'metric', label: 'km / m' },
                    { id: 'imperial', label: 'mi / ft' },
                  ] as Array<{ id: DistanceUnit; label: string }>
                ).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onUpdateSettings({ distanceUnit: u.id })}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors ${
                      settings.distanceUnit === u.id
                        ? 'bg-mapo-primary text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sound Alert Toggle */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center gap-2.5">
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-mapo-primary" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Âm thanh cảnh báo dọc đường
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`relative shrink-0 w-11 h-6 rounded-full transition-colors ${
                  settings.soundEnabled ? 'bg-mapo-primary' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Section 3: App Version & OTA Live Update */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center gap-3">
                <img
                  src="./logo.png"
                  alt="Mapo"
                  className="w-11 h-11 rounded-2xl bg-white p-1 object-contain shadow-sm"
                />
                <div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Mapo v{APP_VERSION}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    com.mapo.app • OTA Live Update
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isCheckingOta}
                onClick={handleCheckOta}
                className="px-3 py-2 rounded-xl bg-mapo-primary hover:bg-mapo-primaryHover text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                {isCheckingOta ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Cập nhật OTA</span>
              </button>
            </div>

            {otaMessage && (
              <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-xs font-medium text-sky-900 dark:text-sky-200">
                <CheckCircle2 className="w-4 h-4 text-mapo-primary shrink-0 mt-0.5" />
                <span>{otaMessage}</span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
