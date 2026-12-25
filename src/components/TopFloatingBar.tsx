import React, { useEffect, useRef, useState } from 'react';
import { Layers, Loader2, MapPin, Search, Settings, X } from 'lucide-react';
import type {
  DistanceUnit,
  GeoPoint,
  MapBaseType,
  MapOverlaysState,
  SearchPlaceResult,
} from '../types/mapo';
import { calculateHaversineKm, formatDistance, searchPlaces } from '../services/mapService';

interface TopFloatingBarProps {
  mapBaseType: MapBaseType;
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

  const hasCustomLayerActive = mapBaseType !== 'default' || overlays.traffic;

  return (
    <header className="fixed top-0 left-0 right-0 z-20 px-3 sm:px-4 safe-top pointer-events-none">
      <div className="max-w-2xl mx-auto flex items-center gap-2 pointer-events-auto">
        {/* Brand Logo Pill */}
        <div className="shrink-0 flex items-center gap-2 h-12 px-2.5 sm:px-3 rounded-2xl bg-white/92 dark:bg-mapo-surfaceDark/92 backdrop-blur-md shadow-glass border border-white/60 dark:border-slate-700/80">
          <img
            src="./logo.png"
            alt="Mapo"
            className="w-8 h-8 rounded-xl object-contain bg-white p-0.5 shadow-sm"
          />
          <span className="hidden sm:inline font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
            Mapo
          </span>
        </div>

        {/* Search Autocomplete Box */}
        <div ref={searchWrapRef} className="relative flex-1 min-w-0">
          <div className="flex items-center h-12 px-3.5 rounded-2xl bg-white/92 dark:bg-mapo-surfaceDark/92 backdrop-blur-md shadow-glass border border-white/60 dark:border-slate-700/80 focus-within:ring-2 focus-within:ring-mapo-primary">
            {isSearching ? (
              <Loader2 className="w-4 h-4 text-mapo-primary animate-spin shrink-0 mr-2" />
            ) : (
              <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
            )}
            <input
              type="text"
              value={query}
              onFocus={() => results.length > 0 && setIsDropdownOpen(true)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm địa điểm, quán chill, điểm đến..."
              className="w-full bg-transparent text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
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
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {isDropdownOpen && (results.length > 0 || (!isSearching && query.trim().length >= 2)) && (
            <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white/95 dark:bg-mapo-surfaceDark/95 backdrop-blur-xl shadow-2xl border border-slate-200/80 dark:border-slate-700 overflow-hidden animate-fadeIn">
              {results.length === 0 ? (
                <div className="px-4 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  Không tìm thấy địa điểm nào khớp với “{query}”
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-700/70 max-h-72 overflow-y-auto mapo-scroll">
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
                          className="w-full flex items-start gap-3 px-3.5 py-3 text-left hover:bg-sky-50 dark:hover:bg-slate-800/80 transition-colors"
                        >
                          <div className="mt-0.5 w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-mapo-primary flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {place.name}
                              </p>
                              <span className="shrink-0 text-[11px] font-semibold text-mapo-primary bg-sky-50 dark:bg-sky-950/70 px-2 py-0.5 rounded-full">
                                {formatDistance(distMeters, distanceUnit)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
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
          className="relative shrink-0 h-12 w-12 rounded-2xl bg-white/92 dark:bg-mapo-surfaceDark/92 backdrop-blur-md shadow-glass border border-white/60 dark:border-slate-700/80 flex items-center justify-center text-slate-700 dark:text-slate-100 hover:text-mapo-primary active:scale-95 transition-all"
        >
          <Layers className="w-5 h-5" />
          {hasCustomLayerActive && (
            <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-mapo-primary ring-2 ring-white dark:ring-mapo-surfaceDark" />
          )}
        </button>

        {/* Settings Button (Theme, Demo Mode, Units, OTA) */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Cài đặt"
          title="Cài đặt giao diện, Demo Mode & OTA"
          className="relative shrink-0 h-12 w-12 rounded-2xl bg-white/92 dark:bg-mapo-surfaceDark/92 backdrop-blur-md shadow-glass border border-white/60 dark:border-slate-700/80 flex items-center justify-center text-slate-700 dark:text-slate-100 hover:text-mapo-primary active:scale-95 transition-all"
        >
          <Settings className="w-5 h-5" />
          {isDemoActive && (
            <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-mapo-alert ring-2 ring-white dark:ring-mapo-surfaceDark animate-pulse" />
          )}
        </button>
      </div>
    </header>
  );
};
