import React from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Layers,
  Ruler,
  TrafficCone,
  Users,
  X,
} from 'lucide-react';
import type { MapBaseType, MapOverlaysState } from '../types/mapo';

interface MapLayersSheetProps {
  isOpen: boolean;
  mapBaseType: MapBaseType;
  overlays: MapOverlaysState;
  isMeasuring: boolean;
  onClose: () => void;
  onSelectBaseType: (type: MapBaseType) => void;
  onToggleOverlay: (key: keyof MapOverlaysState) => void;
  onStartMeasure: () => void;
}

const BASE_TYPE_CARDS: Array<{
  id: MapBaseType;
  label: string;
  desc: string;
  preview: React.ReactNode;
}> = [
  {
    id: 'default',
    label: 'Mặc định',
    desc: 'Đường phố vector',
    preview: (
      <svg viewBox="0 0 80 60" className="w-full h-full">
        <rect width="80" height="60" fill="#E8F4FA" />
        <rect x="4" y="6" width="24" height="18" rx="3" fill="#CBE7F5" />
        <rect x="52" y="34" width="24" height="20" rx="3" fill="#D1FAE5" />
        <path d="M0 30 L80 24" stroke="#FFFFFF" strokeWidth="6" />
        <path d="M0 30 L80 24" stroke="#FACC15" strokeWidth="2.5" />
        <path d="M36 0 L44 60" stroke="#FFFFFF" strokeWidth="5" />
        <circle cx="40" cy="27" r="4" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'satellite',
    label: 'Vệ tinh',
    desc: 'Ảnh vệ tinh HD',
    preview: (
      <svg viewBox="0 0 80 60" className="w-full h-full">
        <defs>
          <linearGradient id="satBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E3A2F" />
            <stop offset="50%" stopColor="#14532D" />
            <stop offset="100%" stopColor="#0C4A6E" />
          </linearGradient>
        </defs>
        <rect width="80" height="60" fill="url(#satBg)" />
        <path d="M50 0 Q62 28 80 40 L80 0 Z" fill="#0369A1" opacity="0.85" />
        <path d="M0 40 Q32 32 80 48" stroke="#E2E8F0" strokeWidth="2" opacity="0.7" fill="none" />
        <path d="M24 0 L34 60" stroke="#F8FAFC" strokeWidth="1.6" opacity="0.6" />
        <circle cx="30" cy="36" r="3.5" fill="#FACC15" stroke="#FFFFFF" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: 'terrain',
    label: 'Địa hình',
    desc: 'Đồi núi & độ cao',
    preview: (
      <svg viewBox="0 0 80 60" className="w-full h-full">
        <rect width="80" height="60" fill="#ECFCCB" />
        <path d="M0 48 Q20 22 44 36 T80 26 L80 60 L0 60 Z" fill="#A7F3D0" />
        <path d="M0 54 Q26 32 50 44 T80 38 L80 60 L0 60 Z" fill="#6EE7B7" />
        <path d="M8 22 Q24 10 42 20 T74 14" stroke="#65A30D" strokeWidth="1.2" fill="none" opacity="0.7" />
        <path d="M4 34 Q26 20 48 30 T78 24" stroke="#059669" strokeWidth="1.2" fill="none" opacity="0.75" />
        <path d="M18 46 L30 28 L42 46 Z" fill="#0F766E" opacity="0.35" />
      </svg>
    ),
  },
];

const OVERLAY_ITEMS: Array<{
  key: keyof MapOverlaysState;
  label: string;
  desc: string;
  icon: React.ReactNode;
  activeColor: string;
}> = [
  {
    key: 'traffic',
    label: 'Tình trạng giao thông',
    desc: 'Mật độ xe xanh / vàng / đỏ',
    icon: <TrafficCone className="w-5 h-5" />,
    activeColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    key: 'photoPins',
    label: 'Ghim ảnh check-in',
    desc: 'Khoảnh khắc cộng đồng',
    icon: <Camera className="w-5 h-5" />,
    activeColor: 'text-mapo-primary',
  },
  {
    key: 'friendRadar',
    label: 'Radar bạn bè',
    desc: 'Vị trí & trạng thái nhóm',
    icon: <Users className="w-5 h-5" />,
    activeColor: 'text-amber-500',
  },
  {
    key: 'scenicAlerts',
    label: 'Ngắm cảnh & Cảnh báo',
    desc: 'Góc chụp đẹp & camera',
    icon: <AlertTriangle className="w-5 h-5" />,
    activeColor: 'text-mapo-alert',
  },
];

export const MapLayersSheet: React.FC<MapLayersSheetProps> = ({
  isOpen,
  mapBaseType,
  overlays,
  isMeasuring,
  onClose,
  onSelectBaseType,
  onToggleOverlay,
  onStartMeasure,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[84dvh] rounded-t-[32px] sm:rounded-[32px] bg-white dark:bg-mapo-surfaceDark shadow-2xl border border-white/60 dark:border-slate-700 flex flex-col animate-slideUp safe-bottom overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (mobile) */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-mapo-primary flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                Lớp bản đồ
              </h2>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Chọn nền bản đồ, lớp phủ & công cụ đo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng lớp bản đồ"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto mapo-scroll">
          {/* Group 1: Map Type */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Loại bản đồ
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {BASE_TYPE_CARDS.map((card) => {
                const active = mapBaseType === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onSelectBaseType(card.id)}
                    className="group flex flex-col items-center text-center focus:outline-none"
                  >
                    <div
                      className={`relative w-full aspect-[4/3] rounded-2xl overflow-hidden transition-all ${
                        active
                          ? 'ring-[3px] ring-mapo-primary ring-offset-2 ring-offset-white dark:ring-offset-mapo-surfaceDark shadow-lg shadow-sky-500/20'
                          : 'border border-slate-200 dark:border-slate-700 hover:border-sky-300'
                      }`}
                    >
                      {card.preview}
                      {active && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-mapo-primary text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-xs font-extrabold mt-2 ${
                        active
                          ? 'text-mapo-primary'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {card.label}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight mt-0.5">
                      {card.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Group 2: Map Details (Independent Overlays) */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Thông tin chi tiết trên bản đồ
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {OVERLAY_ITEMS.map((item) => {
                const active = overlays[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onToggleOverlay(item.key)}
                    className={`relative flex items-start gap-2.5 p-3 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                      active
                        ? 'bg-sky-50/90 dark:bg-sky-950/55 border-mapo-primary shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? `bg-white dark:bg-slate-900 shadow-sm ${item.activeColor}`
                          : 'bg-white/80 dark:bg-slate-900/60 text-slate-400'
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1 pr-3">
                      <p
                        className={`text-xs font-extrabold leading-snug ${
                          active
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.label}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                    <span
                      className={`absolute top-2.5 right-2.5 w-4 h-4 rounded-full flex items-center justify-center transition-colors ${
                        active
                          ? 'bg-mapo-primary text-white'
                          : 'border border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {active && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Group 3: Map Tools */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Công cụ bản đồ
            </h3>
            <button
              type="button"
              onClick={() => {
                onStartMeasure();
                onClose();
              }}
              className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all active:scale-[0.99] ${
                isMeasuring
                  ? 'bg-mapo-primary text-white border-mapo-primary shadow-lg shadow-sky-500/25'
                  : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-mapo-primary text-slate-900 dark:text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    isMeasuring
                      ? 'bg-white/20 text-white'
                      : 'bg-sky-100 dark:bg-sky-900/50 text-mapo-primary'
                  }`}
                >
                  <Ruler className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-extrabold">Đo lường khoảng cách</p>
                  <p
                    className={`text-[11px] ${
                      isMeasuring ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isMeasuring
                      ? 'Đang bật — chạm bản đồ để thêm điểm đo'
                      : 'Chạm nhiều điểm trên bản đồ để tính tổng m / km'}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                  isMeasuring
                    ? 'bg-white text-mapo-primary'
                    : 'bg-mapo-primary/10 text-mapo-primary'
                }`}
              >
                {isMeasuring ? 'Đang bật' : 'Mở'}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
