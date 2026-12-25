import React, { useState } from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  FastForward,
  FlaskConical,
  Layers,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { DemoSandboxState, DemoScenarioId } from '../types/mapo';
import { FEATURE_GUIDE_ITEMS } from '../data/featureGuideData';

interface FeatureGuideModalProps {
  isOpen: boolean;
  demoSandbox: DemoSandboxState;
  onClose: () => void;
  onRunGuideAction: (featureId: string, scenarioId: DemoScenarioId) => void;
  onStartScenario: (scenarioId: DemoScenarioId) => void;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onResetDemo: () => void;
}

function getFeatureIcon(id: string) {
  switch (id) {
    case 'guide-layers':
      return <Layers className="w-5 h-5" />;
    case 'guide-locket':
      return <Camera className="w-5 h-5" />;
    case 'guide-friends':
      return <Users className="w-5 h-5" />;
    case 'guide-navigation':
      return <Navigation className="w-5 h-5" />;
    case 'guide-search':
      return <MapPin className="w-5 h-5" />;
    default:
      return <BookOpen className="w-5 h-5" />;
  }
}

export const FeatureGuideModal: React.FC<FeatureGuideModalProps> = ({
  isOpen,
  demoSandbox,
  onClose,
  onRunGuideAction,
  onStartScenario,
  onTogglePause,
  onToggleSpeed,
  onResetDemo,
}) => {
  const [activeTab, setActiveTab] = useState<'guide' | 'lab'>('guide');

  if (!isOpen) return null;

  const isAnyDemoActive = demoSandbox.activeScenario !== 'none';
  const isDrivingScenario =
    demoSandbox.activeScenario === 'full_tour' ||
    demoSandbox.activeScenario === 'nav_scenic_drive' ||
    demoSandbox.activeScenario === 'off_route_reroute';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88dvh] rounded-t-[32px] sm:rounded-[32px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl border border-slate-200/80 dark:border-slate-700/80 flex flex-col animate-slideUp safe-bottom overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Handle */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src="./logo.png"
              alt="Mapo"
              className="w-9 h-9 rounded-2xl bg-sky-50 p-1 object-contain border border-sky-100 shadow-sm"
            />
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                Mapo Guide & Demo Lab
              </h2>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Hướng dẫn tính năng & mô phỏng kiểm thử tại nhà
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Guide & Demo Lab"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Tab Switcher */}
        <div className="px-5 pt-3.5 pb-2 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`h-10 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'guide'
                  ? 'bg-white dark:bg-slate-900 text-mapo-primary shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Khám phá Tính năng</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lab')}
              className={`h-10 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'lab'
                  ? 'bg-white dark:bg-slate-900 text-mapo-primary shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FlaskConical className="w-4 h-4" />
              <span>Phòng Lab Kiểm Thử</span>
              {isAnyDemoActive && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="p-5 pt-2.5 space-y-3.5 overflow-y-auto mapo-scroll flex-1">
          {activeTab === 'guide' ? (
            /* TAB 1: FEATURE GUIDE */
            <div className="space-y-3.5">
              {FEATURE_GUIDE_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-sm"
                      style={{ backgroundColor: item.accentColor }}
                    >
                      {getFeatureIcon(item.id)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full text-white mb-1"
                        style={{ backgroundColor: item.accentColor }}
                      >
                        {item.badge}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                  </div>

                  {/* 3 How-to-use steps */}
                  <ul className="space-y-1.5 pl-1">
                    {item.howToUseSteps.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                      >
                        <span className="w-4 h-4 rounded-full bg-sky-100 dark:bg-sky-900/60 text-mapo-primary text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="leading-snug">{step}</span>
                      </li>
                    ))}
                  </ul>

                  {/* 1-Tap Action Button */}
                  <button
                    type="button"
                    onClick={() => {
                      onRunGuideAction(item.id, item.demoScenarioId);
                      onClose();
                    }}
                    className="w-full h-10 rounded-2xl text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm hover:brightness-110 active:scale-[0.98] transition-all"
                    style={{ backgroundColor: item.accentColor }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{item.demoButtonLabel}</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            /* TAB 2: INTERACTIVE AT-HOME DEMO TESTING LAB */
            <div className="space-y-4">
              {/* Sandbox Guarantee Note */}
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Mọi dữ liệu trong Phòng Lab chạy trong <strong>Sandbox RAM riêng</strong>, tuyệt đối không ghi đè hay làm bẩn ảnh, video hoặc bạn bè thật trong máy của bạn.
                </p>
              </div>

              {/* Master Switch: Full Tour */}
              <div className="p-4 rounded-3xl bg-gradient-to-br from-sky-50 to-amber-50/70 dark:from-sky-950/60 dark:to-slate-800 border border-sky-200/80 dark:border-sky-800/60 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-mapo-primary" />
                    Bật Toàn Bộ Dữ Liệu Demo (Full Tour)
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                    Nạp 5 bạn bè mẫu + 5 ghim check-in TP.HCM, Đà Lạt, Vũng Tàu + dẫn đường 3D giả lập.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={demoSandbox.activeScenario === 'full_tour'}
                  onClick={() => {
                    if (demoSandbox.activeScenario === 'full_tour') {
                      onResetDemo();
                    } else {
                      onStartScenario('full_tour');
                      onClose();
                    }
                  }}
                  className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${
                    demoSandbox.activeScenario === 'full_tour'
                      ? 'bg-emerald-500'
                      : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      demoSandbox.activeScenario === 'full_tour'
                        ? 'translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Test Scenario 1: Scenic Drive & Turn-by-Turn */}
              <div className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-mapo-primary" />
                    Test 1: Giả lập Lái Xe & 2 Điểm Cảnh Đẹp
                  </h3>
                  {demoSandbox.activeScenario === 'nav_scenic_drive' && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                      Đang chạy
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Vẽ tuyến OSRM dài ~4 km có sẵn 2 góc ngắm cảnh đẹp trên tim đường để test đếm ngược mét, chuyển bước kép, tự ẩn khi đi qua và zoom/kéo tự do + nút "Về giữa".
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onStartScenario('nav_scenic_drive');
                    onClose();
                  }}
                  className="w-full h-10 rounded-2xl bg-mapo-primary hover:bg-mapo-primaryHover text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Chạy kịch bản Lái Xe & Cảnh Đẹp</span>
                </button>
              </div>

              {/* Test Scenario 2: Live Pause & 1x/2x Speed Controls */}
              <div className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <FastForward className="w-4 h-4 text-amber-500" />
                  Test 2: Tạm Dừng & Tua Nhanh (1x / 2x)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Tạm dừng xe ngay tại ngã tư để kiểm tra mũi tên rẽ hoặc tua nhanh 2x khi kiểm thử tại nhà.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isDrivingScenario}
                    onClick={onTogglePause}
                    className="h-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-extrabold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {demoSandbox.isPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5 text-emerald-500 fill-current" />
                        <span>Tiếp tục xe</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 text-amber-500" />
                        <span>Tạm dừng xe</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSpeed}
                    className={`h-10 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-1.5 border transition-colors ${
                      demoSandbox.speedMultiplier === 2
                        ? 'bg-amber-500 text-white border-amber-400'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>Tốc độ: {demoSandbox.speedMultiplier}x</span>
                  </button>
                </div>
              </div>

              {/* Quick Social Sandbox Scenarios */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onStartScenario('friend_radar_party');
                    onClose();
                  }}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 hover:border-mapo-primary text-left space-y-1 transition-colors"
                >
                  <Users className="w-4 h-4 text-emerald-500" />
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Radar bạn bè mẫu
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Nạp 5 bạn bè giả lập
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartScenario('locket_checkin_feed');
                    onClose();
                  }}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 hover:border-mapo-primary text-left space-y-1 transition-colors"
                >
                  <Camera className="w-4 h-4 text-mapo-alert" />
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Ghim ảnh mẫu
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Nạp 5 điểm check-in đẹp
                  </p>
                </button>
              </div>

              {/* Coral-Red Reset to Clean Button */}
              <button
                type="button"
                disabled={!isAnyDemoActive}
                onClick={() => {
                  onResetDemo();
                  onClose();
                }}
                className="w-full h-12 rounded-2xl bg-[#FF5A36] hover:bg-orange-600 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 disabled:opacity-45 transition-all"
              >
                {isAnyDemoActive ? (
                  <Trash2 className="w-4 h-4" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                <span>Dọn Sạch Toàn Bộ Dữ Liệu Demo (Reset to Clean)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
