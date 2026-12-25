import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Globe,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  Share2,
  X,
} from 'lucide-react';
import type { DistanceUnit, GeoPoint, SearchPlaceResult } from '../types/mapo';
import { calculateHaversineKm, formatDistance } from '../services/mapService';
import { formatCoordStamp } from '../services/imageProcessor';

interface PlaceDetailSheetProps {
  place: SearchPlaceResult | null;
  userLocation: GeoPoint;
  distanceUnit: DistanceUnit;
  isLoadingRoutes: boolean;
  onClose: () => void;
  onRequestDirections: (place: SearchPlaceResult) => void;
  onCheckInHere: () => void;
  onOpenGeocodingSettings: () => void;
  onNotify: (title: string, subtitle?: string) => void;
}

export const PlaceDetailSheet: React.FC<PlaceDetailSheetProps> = ({
  place,
  userLocation,
  distanceUnit,
  isLoadingRoutes,
  onClose,
  onRequestDirections,
  onCheckInHere,
  onOpenGeocodingSettings,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  if (!place) return null;

  const straightMeters = calculateHaversineKm(userLocation, place.coords) * 1000;

  const handleCopyAddress = async () => {
    const fullText = `${place.name} — ${place.address}`;
    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = fullText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onNotify('Đã sao chép địa chỉ', fullText);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSharePlace = async () => {
    const text = `📍 ${place.name}\n${place.address}\nTọa độ: ${place.coords.lat.toFixed(5)}, ${place.coords.lng.toFixed(5)} (Mapo)`;
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: place.name,
          text,
          dialogTitle: 'Chia sẻ địa điểm Mapo',
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: place.name, text });
        return;
      }
    } catch {
      // Fall back to copy
    }
    await handleCopyAddress();
  };

  return (
    <div className="fixed left-3 right-3 bottom-24 z-30 max-w-lg mx-auto animate-slideUp">
      <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl border border-slate-200/90 dark:border-slate-700 p-4 space-y-3.5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-2xl bg-red-50 dark:bg-red-950/60 text-[#FF5A36] flex items-center justify-center shrink-0 border border-red-200/70 dark:border-red-900/60">
              <MapPin className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              {place.isLoading ? (
                <div className="space-y-2 py-0.5 animate-pulse">
                  <div className="h-5 w-44 rounded-lg bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3.5 w-64 max-w-full rounded-lg bg-slate-200/80 dark:bg-slate-800" />
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {place.name}
                    </h3>
                    {place.category && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                        {place.category}
                      </span>
                    )}
                    {place.resolutionTier === 'tier1_offline_cache' && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                        Offline
                      </span>
                    )}
                    {place.resolutionTier === 'tier2_osm_free' && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 text-[10px] font-extrabold">
                        OSM
                      </span>
                    )}
                    {place.resolutionTier === 'tier3_goong_precision' && (
                      <span className="px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/50 text-violet-700 dark:text-violet-300 text-[10px] font-extrabold">
                        Goong
                      </span>
                    )}
                    {place.precision === 'interpolated_anchored' && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/50 text-mapo-primary text-[11px] font-bold">
                        {place.precisionNote || 'Nội suy giữa 2 mốc thật'}
                      </span>
                    )}
                    {place.precision === 'street_only' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                        Chỉ khớp tên đường
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                    {place.address}
                  </p>

                  {/* Rich POI Details (Opening Hours, Phone, Website — only when real data exists) */}
                  {(place.openingHours || place.phone || place.website) && (
                    <div className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      {place.openingHours && (
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="font-medium truncate">{place.openingHours}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-3 flex-wrap">
                        {place.phone && (
                          <a
                            href={`tel:${place.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 font-bold text-mapo-primary hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5 shrink-0" />
                            <span>{place.phone}</span>
                          </a>
                        )}
                        {place.website && (
                          <a
                            href={place.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-mapo-primary hover:underline truncate max-w-[200px]"
                          >
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {place.website.replace(/^https?:\/\/(www\.)?/i, '')}
                            </span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
              {place.precision === 'street_only' && (
                <div className="mt-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 space-y-1.5">
                  <p className="text-xs text-amber-800 dark:text-amber-200 leading-snug">
                    {place.precisionNote ||
                      'Chưa có mốc số nhà chi tiết trên bản đồ mở OSM cho tuyến đường này.'}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenGeocodingSettings}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-mapo-primary hover:underline"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Bật tìm số nhà chính xác (Goong Key)</span>
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2.5 flex-wrap mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/70 text-mapo-primary font-bold">
                  Cách bạn {formatDistance(straightMeters, distanceUnit)}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span className="font-mono text-[11px]">{formatCoordStamp(place.coords)}</span>
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết địa điểm"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Buttons Row */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={isLoadingRoutes}
            onClick={() => onRequestDirections(place)}
            className="col-span-2 py-3 rounded-2xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 active:scale-[0.98] transition-all disabled:opacity-60"
          >
            <Navigation className="w-4 h-4 fill-current" />
            <span>{isLoadingRoutes ? 'Đang tìm đường...' : 'Đường đi'}</span>
          </button>

          <button
            type="button"
            onClick={onCheckInHere}
            className="col-span-1 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors"
          >
            <Camera className="w-4 h-4 text-mapo-primary" />
            <span>Check-in</span>
          </button>

          <button
            type="button"
            onClick={handleSharePlace}
            className="col-span-1 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors"
          >
            <Share2 className="w-4 h-4 text-mapo-primary" />
            <span>Chia sẻ</span>
          </button>
        </div>
      </div>
    </div>
  );
};
