import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Database,
  KeyRound,
  Loader2,
  Monitor,
  Moon,
  RefreshCw,
  Ruler,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Type,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  DailyGoongQuotaState,
  DistanceUnit,
  ThemeMode,
  UiTextScaleMode,
  UserIdentity,
  WaterfallLookupStats,
} from '../types/mapo';
import { APP_VERSION, checkOtaUpdateManual } from '../services/otaService';
import { AVATAR_PRESETS } from '../services/socialSyncService';
import {
  clearOfflineCachedPlaces,
  getDailyGoongQuota,
  getOfflineCacheStats,
  getWaterfallLookupStats,
  GOONG_DAILY_LIMIT,
  subscribeGoongQuota,
} from '../services/offlinePoiDb';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  userIdentity: UserIdentity;
  isDemoActive: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateIdentity: (patch: Partial<UserIdentity>) => void;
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
  userIdentity,
  isDemoActive,
  onClose,
  onUpdateSettings,
  onUpdateIdentity,
  onToggleDemo,
}) => {
  const [isCheckingOta, setIsCheckingOta] = useState(false);
  const [otaMessage, setOtaMessage] = useState<string | null>(null);
  const [quotaState, setQuotaState] = useState<DailyGoongQuotaState>(() => getDailyGoongQuota());
  const [waterfallStats, setWaterfallStats] = useState<WaterfallLookupStats>(() =>
    getWaterfallLookupStats()
  );
  const [cacheStats, setCacheStats] = useState(() => getOfflineCacheStats());
  const [cacheClearedMsg, setCacheClearedMsg] = useState<string | null>(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuotaState(getDailyGoongQuota());
    setWaterfallStats(getWaterfallLookupStats());
    setCacheStats(getOfflineCacheStats());
    setCacheClearedMsg(null);
    return subscribeGoongQuota((next) => {
      setQuotaState(next);
      setWaterfallStats(getWaterfallLookupStats());
      setCacheStats(getOfflineCacheStats());
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClearOfflineCache = async () => {
    const removed = await clearOfflineCachedPlaces();
    const updatedStats = getOfflineCacheStats();
    setCacheStats(updatedStats);
    setCacheClearedMsg(
      removed > 0
        ? `Đã xóa ${removed} địa điểm lưu đệm (giữ lại ${updatedStats.seedCount} địa danh gốc).`
        : 'Bộ nhớ đệm tìm kiếm hiện đang trống.'
    );
  };

  const quotaPercent = Math.min(100, Math.round((quotaState.callsToday / GOONG_DAILY_LIMIT) * 100));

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

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateIdentity({ avatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[88dvh] rounded-t-[32px] sm:rounded-[32px] bg-white dark:bg-mapo-surfaceDark shadow-2xl border border-white/60 dark:border-slate-700 flex flex-col animate-slideUp safe-bottom overflow-hidden"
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
                Hồ sơ cá nhân, giao diện & cập nhật OTA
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
          {/* Section 0: User Profile (Display Name & Avatar) */}
          <section className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-mapo-primary" />
              Hồ sơ cá nhân
            </h3>

            <input
              ref={avatarFileRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => avatarFileRef.current?.click()}
                title="Đổi ảnh đại diện từ thiết bị"
                className="relative group shrink-0"
              >
                <img
                  src={userIdentity.avatarUrl}
                  alt={userIdentity.displayName}
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-mapo-primary bg-sky-50"
                />
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-mapo-primary text-white flex items-center justify-center shadow">
                  <Camera className="w-3 h-3" />
                </span>
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <input
                  type="text"
                  maxLength={32}
                  value={userIdentity.displayName}
                  onChange={(e) => onUpdateIdentity({ displayName: e.target.value })}
                  placeholder="Tên hiển thị của bạn..."
                  className="w-full h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-mapo-primary"
                />
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Mã kết bạn: <strong className="text-mapo-primary">{userIdentity.friendCode}</strong>
                </p>
              </div>
            </div>

            {/* Quick Avatar Presets */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {AVATAR_PRESETS.map((preset) => {
                const active = userIdentity.avatarUrl === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onUpdateIdentity({ avatarUrl: preset })}
                    className={`w-10 h-10 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                      active
                        ? 'border-mapo-primary scale-105 shadow'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={preset} alt="Avatar mẫu" className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-800" />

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
                      ? 'Đang nạp dữ liệu mẫu & dẫn đường 3D giả lập'
                      : 'Trải nghiệm thử bạn bè mẫu & hành trình 3D'}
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

            {/* UI & Map Text Scale (Standard / Large) */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center gap-2.5">
                <Type className="w-4 h-4 text-mapo-primary" />
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Cỡ chữ hiển thị
                </span>
              </div>
              <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                {(
                  [
                    { id: 'standard', label: 'Tiêu chuẩn' },
                    { id: 'large', label: 'Lớn' },
                  ] as Array<{ id: UiTextScaleMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdateSettings({ uiTextScale: mode.id })}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                      settings.uiTextScale === mode.id
                        ? 'bg-mapo-primary text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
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

            {/* Geocoding Provider & Offline Cache Quota Tracker */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-mapo-primary" />
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Nguồn tìm kiếm &amp; Dữ liệu Offline
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        geocoding: { ...settings.geocoding, provider: 'free_hybrid' },
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                      settings.geocoding.provider === 'free_hybrid'
                        ? 'bg-mapo-primary text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Miễn phí
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        geocoding: { ...settings.geocoding, provider: 'goong' },
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                      settings.geocoding.provider === 'goong'
                        ? 'bg-mapo-primary text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Goong API
                  </button>
                </div>
              </div>

              {/* Daily Goong Quota + Offline Cache Savings */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Lượt Goong hôm nay
                  </span>
                  <span
                    className={`font-extrabold ${
                      quotaState.callsToday >= 950
                        ? 'text-red-500'
                        : quotaState.callsToday >= 800
                          ? 'text-amber-500'
                          : 'text-mapo-primary'
                    }`}
                  >
                    Đã dùng {quotaState.callsToday.toLocaleString('vi-VN')} /{' '}
                    {GOONG_DAILY_LIMIT.toLocaleString('vi-VN')} lượt
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      quotaState.callsToday >= 950
                        ? 'bg-red-500'
                        : quotaState.callsToday >= 800
                          ? 'bg-amber-500'
                          : 'bg-mapo-primary'
                    }`}
                    style={{ width: `${quotaPercent}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <div className="px-2 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-center">
                    <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      Offline (T1)
                    </p>
                    <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-200">
                      {waterfallStats.tier1CacheHits}
                    </p>
                  </div>
                  <div className="px-2 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-center">
                    <p className="text-[10px] font-bold text-sky-700 dark:text-sky-400">
                      OSM Free (T2)
                    </p>
                    <p className="text-xs font-extrabold text-sky-800 dark:text-sky-200">
                      {waterfallStats.tier2OsmFreeHits}
                    </p>
                  </div>
                  <div className="px-2 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/40 text-center">
                    <p className="text-[10px] font-bold text-violet-700 dark:text-violet-400">
                      Goong (T3)
                    </p>
                    <p className="text-xs font-extrabold text-violet-800 dark:text-violet-200">
                      {waterfallStats.tier3GoongCalls}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                    <Database className="w-3.5 h-3.5" />
                    Tiết kiệm: {waterfallStats.tier1CacheHits + waterfallStats.tier2OsmFreeHits} lượt miễn phí
                  </span>
                  <span className="font-medium text-slate-500 dark:text-slate-400">
                    {cacheStats.totalCount} địa điểm
                  </span>
                </div>
              </div>

              {settings.geocoding.provider === 'goong' ? (
                <div className="space-y-1.5">
                  <input
                    type="password"
                    value={settings.geocoding.goongApiKey}
                    onChange={(e) =>
                      onUpdateSettings({
                        geocoding: { ...settings.geocoding, goongApiKey: e.target.value },
                      })
                    }
                    placeholder="Dán Goong Maps API Key của bạn..."
                    className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-mapo-primary"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Chế độ tiết kiệm: chỉ gọi Goong khi bấm nút <strong>Kính lúp / Enter</strong> và tự động lưu đệm IndexedDB. Tự động chuyển về Miễn phí/Offline khi gần chạm hạn mức.
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Gõ tìm kiếm tức thì từ kho Offline (0 lượt mạng), bấm Kính lúp/Enter để tra cứu chính xác trên OSM Overpass + Nominatim.
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Đã lưu đệm: <strong>{cacheStats.cachedCount}</strong> địa điểm tra cứu
                </span>
                <button
                  type="button"
                  onClick={handleClearOfflineCache}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-700/80 hover:bg-red-100 dark:hover:bg-red-900/40 text-slate-700 dark:text-slate-200 hover:text-red-600 dark:hover:text-red-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa bộ nhớ đệm tìm kiếm</span>
                </button>
              </div>

              {cacheClearedMsg && (
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {cacheClearedMsg}
                </p>
              )}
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
