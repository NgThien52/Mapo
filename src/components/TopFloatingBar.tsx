import React, { useEffect, useRef, useState } from 'react';
import { Layers, Loader2, MapPin, Search, Settings, X } from 'lucide-react';
import type {
  DistanceUnit,
  GeoPoint,
  MapBaseType,
  MapOverlaysState,
  SearchPlaceResult,
  SurfaceContrastMode,
} from '../types/mapo';
import { calculateHaversineKm, formatDistance, searchPlaces } from '../services/mapService';

interface TopFloatingBarProps {
  mapBaseType: MapBaseType;
  surfaceContrast: SurfaceContrastMode;
  overlays: MapOverlaysState;
  distanceUnit: DistanceUnit;
  userLocation: GeoPoint;
  isDemoActive: boolean;
  isNavigating: boolean;
  onSelectPlace: (place: SearchPlaceResult) => void;
  onOpenLayers: () => void;
  onOpenSettings: () => void;
}

export const TopFloatingBar: React.FC<TopFloatingBarProps> = ({
  mapBaseType,
  surfaceContrast,
  overlays,
  distanceUnit,
  userLocation,
  isDemoActive,
  isNavigating,
  onSelectPlace,
  onOpenLayers,
  onOpenSettings,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchPlaceResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  // Debounced Photon search (350ms)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    const timer = window.setTimeout(async () => {
      const places = await searchPlaces(trimmed, userLocation, controller.signal);
      if (!controller.signal.aborted) {
        setResults(places);
        setIsSearching(false);
        setIsDropdownOpen(true);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, userLocation]);

  // Close autocomplete on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  if (isNavigating) {
    return null;
  }

  const isDarkSurface = surfaceContrast === 'dark-glass';
  const hasCustomLayerActive = mapBaseType !== 'default' || overlays.traffic;

  const surfaceClass = isDarkSurface
    ? 'bg-slate-900/90 backdrop-blur-xl border border-white/15 text-white shadow-[0_8px_30px_rgba(0,0,0,0.45)]'
    : 'bg-white/[0.94] backdrop-blur-xl border border-slate-200/90 text-slate-900 shadow-[0_8px_30px_rgba(15,23,42,0.16)]';

  return (
    <header className="fixed top-0 left-0 right-0 z-20 px-3 sm:px-4 safe-top pointer-events-none">
      <div className="max-w-2xl mx-auto flex items-center gap-2 pointer-events-auto">
        {/* Brand Logo Pill */}
        <div
          className={`shrink-0 flex items-center gap-2 h-12 px-2.5 sm:px-3 rounded-2xl transition-colors ${surfaceClass}`}
        >
          <img
            src="./logo.png"
            alt="Mapo"
            className="w-8 h-8 rounded-xl object-contain bg-white p-0.5 shadow-sm"
          />
          <span
            className={`hidden sm:inline font-extrabold text-base tracking-tight ${
              isDarkSurface ? 'text-white' : 'text-slate-900'
            }`}
          >
            Mapo
          </span>
        </div>

        {/* Search Autocomplete Box */}
        <div ref={searchWrapRef} className="relative flex-1 min-w-0">
          <div
            className={`flex items-center h-12 px-3.5 rounded-2xl focus-within:ring-2 focus-within:ring-mapo-primary transition-colors ${surfaceClass}`}
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 text-mapo-primary animate-spin shrink-0 mr-2" />
            ) : (
              <Search
                strokeWidth={2.25}
                className={`w-4 h-4 shrink-0 mr-2 ${
                  isDarkSurface ? 'text-slate-300' : 'text-slate-600'
                }`}
              />
            )}
            <input
              type="text"
              value={query}
              onFocus={() => results.length > 0 && setIsDropdownOpen(true)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm địa điểm, quán chill, điểm đến..."
              className={`w-full bg-transparent text-sm font-semibold focus:outline-none ${
                isDarkSurface
                  ? 'text-white placeholder:text-slate-300'
                  : 'text-slate-900 placeholder:text-slate-500'
              }`}
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setIsDropdownOpen(false);
                }}
                aria-label="Xóa từ khóa"
                className={`p-1 transition-colors ${
                  isDarkSurface
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {isDropdownOpen && (results.length > 0 || (!isSearching && query.trim().length >= 2)) && (
            <div
              className={`absolute left-0 right-0 mt-2 rounded-2xl backdrop-blur-xl shadow-2xl overflow-hidden animate-fadeIn ${
                isDarkSurface
                  ? 'bg-slate-900/95 border border-white/15'
                  : 'bg-white/95 border border-slate-200/90'
              }`}
            >
              {results.length === 0 ? (
                <div
                  className={`px-4 py-4 text-center text-xs ${
                    isDarkSurface ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  Không tìm thấy địa điểm nào khớp với “{query}”
                </div>
              ) : (
                <ul
                  className={`divide-y max-h-72 overflow-y-auto mapo-scroll ${
                    isDarkSurface ? 'divide-slate-800' : 'divide-slate-100'
                  }`}
                >
                  {results.map((place) => {
                    const distMeters = calculateHaversineKm(userLocation, place.coords) * 1000;
                    return (
                      <li key={place.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPlace(place);
                            setQuery(place.name);
                            setIsDropdownOpen(false);
                          }}
                          className={`w-full flex items-start gap-3 px-3.5 py-3 text-left transition-colors ${
                            isDarkSurface ? 'hover:bg-slate-800/80' : 'hover:bg-sky-50'
                          }`}
                        >
                          <div className="mt-0.5 w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-mapo-primary flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-sm font-bold truncate ${
                                  isDarkSurface ? 'text-white' : 'text-slate-900'
                                }`}
                              >
                                {place.name}
                              </p>
                              <span className="shrink-0 text-[11px] font-bold text-mapo-primary bg-sky-50 dark:bg-sky-950/80 px-2 py-0.5 rounded-full">
                                {formatDistance(distMeters, distanceUnit)}
                              </span>
                            </div>
                            <p
                              className={`text-xs truncate mt-0.5 ${
                                isDarkSurface ? 'text-slate-300' : 'text-slate-600'
                              }`}
                            >
                              {place.address}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Google Maps-style Layers Button */}
        <button
          type="button"
          onClick={onOpenLayers}
          aria-label="Lớp bản đồ"
          title="Lớp bản đồ (Mặc định, Vệ tinh, Địa hình, Giao thông, Đo khoảng cách)"
          className={`relative shrink-0 h-12 w-12 rounded-2xl flex items-center justify-center hover:text-mapo-primary active:scale-95 transition-all ${surfaceClass}`}
        >
          <Layers strokeWidth={2.2} className="w-5 h-5" />
          {hasCustomLayerActive && (
            <span
              className={`absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-mapo-primary ring-2 ${
                isDarkSurface ? 'ring-slate-900' : 'ring-white'
              }`}
            />
          )}
        </button>

        {/* Settings Button (Theme, Demo Mode, Units, OTA) */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Cài đặt"
          title="Cài đặt giao diện, Demo Mode & OTA"
          className={`relative shrink-0 h-12 w-12 rounded-2xl flex items-center justify-center hover:text-mapo-primary active:scale-95 transition-all ${surfaceClass}`}
        >
          <Settings strokeWidth={2.2} className="w-5 h-5" />
          {isDemoActive && (
            <span
              className={`absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-mapo-alert ring-2 animate-pulse ${
                isDarkSurface ? 'ring-slate-900' : 'ring-white'
              }`}
            />
          )}
        </button>
      </div>
    </header>
  );
};
