import React, { useEffect, useRef, useState } from 'react';
import {
  Layers,
  Loader2,
  MapPin,
  Moon,
  Play,
  Satellite,
  Search,
  Sparkles,
  Square,
  Sun,
  X,
} from 'lucide-react';
import type { GeoPoint, MapStyleMode, SearchPlaceResult } from '../types/mapo';
import { calculateHaversineKm, searchPlaces } from '../services/mapService';

interface TopFloatingBarProps {
  mapStyle: MapStyleMode;
  onChangeMapStyle: (mode: MapStyleMode) => void;
  userLocation: GeoPoint;
  onSelectPlace: (place: SearchPlaceResult) => void;
  isDemoActive: boolean;
  onToggleDemo: () => void;
  isNavigating: boolean;
}

const STYLE_OPTIONS: Array<{ id: MapStyleMode; label: string; icon: React.ReactNode }> = [
  { id: 'light', label: 'Sáng', icon: <Sun className="w-4 h-4 text-amber-500" /> },
  { id: 'dark', label: 'Tối', icon: <Moon className="w-4 h-4 text-sky-400" /> },
  { id: 'satellite', label: 'Vệ tinh', icon: <Satellite className="w-4 h-4 text-emerald-500" /> },
];

export const TopFloatingBar: React.FC<TopFloatingBarProps> = ({
  mapStyle,
  onChangeMapStyle,
  userLocation,
  onSelectPlace,
  isDemoActive,
  onToggleDemo,
  isNavigating,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchPlaceResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLayerMenuOpen, setIsLayerMenuOpen] = useState(false);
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

  // Close dropdowns on outside click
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
                    const distKm = calculateHaversineKm(userLocation, place.coords);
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
                                {distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm.toFixed(1)} km`}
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

        {/* Map Layer Switcher */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsLayerMenuOpen((prev) => !prev)}
            aria-label="Đổi chế độ bản đồ"
            className="h-12 w-12 rounded-2xl bg-white/92 dark:bg-mapo-surfaceDark/92 backdrop-blur-md shadow-glass border border-white/60 dark:border-slate-700/80 flex items-center justify-center text-slate-700 dark:text-slate-100 hover:text-mapo-primary transition-colors"
          >
            <Layers className="w-5 h-5" />
          </button>

          {isLayerMenuOpen && (
            <div className="absolute right-0 mt-2 w-40 rounded-2xl bg-white/95 dark:bg-mapo-surfaceDark/95 backdrop-blur-xl shadow-2xl border border-slate-200/80 dark:border-slate-700 p-1.5 animate-fadeIn">
              {STYLE_OPTIONS.map((opt) => {
                const active = mapStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeMapStyle(opt.id);
                      setIsLayerMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                      active
                        ? 'bg-mapo-primary text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className={active ? 'brightness-200' : ''}>{opt.icon}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Demo Mode Toggle */}
        <button
          type="button"
          onClick={onToggleDemo}
          title={isDemoActive ? 'Dừng Demo Mode' : 'Bật chế độ giả lập chuyến đi Demo Mode'}
          className={`shrink-0 h-12 px-3 sm:px-3.5 rounded-2xl font-bold text-xs flex items-center gap-1.5 shadow-glass transition-all ${
            isDemoActive
              ? 'bg-mapo-alert text-white ring-2 ring-orange-300/70'
              : 'bg-gradient-to-r from-mapo-primary to-sky-600 text-white hover:from-mapo-primaryHover hover:to-sky-700'
          }`}
        >
          {isDemoActive ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span className="hidden xs:inline sm:inline">Dừng Demo</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-mapo-accent" />
              <span className="hidden sm:inline">Demo</span>
              <Play className="w-3 h-3 fill-current sm:hidden" />
            </>
          )}
        </button>
      </div>
    </header>
  );
};
