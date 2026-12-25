import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Database,
  Layers,
  Loader2,
  MapPin,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  DemoScenarioId,
  DistanceUnit,
  GeocodingSettings,
  GeoPoint,
  MapBaseType,
  MapOverlaysState,
  SearchPlaceResult,
  SurfaceContrastMode,
} from '../types/mapo';
import { calculateHaversineKm, formatDistance, searchPlaces } from '../services/mapService';
import { searchOfflinePlaces } from '../services/offlinePoiDb';

const HAS_SEEN_GUIDE_KEY = 'mapo_has_seen_guide';
const RECENT_SEARCHES_KEY = 'mapo_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;

function loadRecentSearches(): SearchPlaceResult[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SearchPlaceResult[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_SEARCHES) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(place: SearchPlaceResult): SearchPlaceResult[] {
  const existing = loadRecentSearches().filter(
    (item) => item.id !== place.id && item.name.toLowerCase() !== place.name.toLowerCase()
  );
  const entry: SearchPlaceResult = {
    ...place,
    isOfflineCache: true,
  };
  const next = [entry, ...existing].slice(0, MAX_RECENT_SEARCHES);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

interface TopFloatingBarProps {
  mapBaseType: MapBaseType;
  surfaceContrast: SurfaceContrastMode;
  overlays: MapOverlaysState;
  distanceUnit: DistanceUnit;
  geocoding: GeocodingSettings;
  userLocation: GeoPoint;
  activeDemoScenario: DemoScenarioId;
  isNavigating: boolean;
  onSelectPlace: (place: SearchPlaceResult) => void;
  onOpenLayers: () => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
}

export const TopFloatingBar: React.FC<TopFloatingBarProps> = ({
  mapBaseType,
  surfaceContrast,
  overlays,
  distanceUnit,
  geocoding,
  userLocation,
  activeDemoScenario,
  isNavigating,
  onSelectPlace,
  onOpenLayers,
  onOpenSettings,
  onOpenGuide,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchPlaceResult[]>([]);
  const [recentPlaces, setRecentPlaces] = useState<SearchPlaceResult[]>(() => loadRecentSearches());
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [showGuideTooltip, setShowGuideTooltip] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const submitAbortRef = useRef<AbortController | null>(null);

  // First-visit welcome tooltip under Guide button (auto-hides after 6s)
  useEffect(() => {
    try {
      if (localStorage.getItem(HAS_SEEN_GUIDE_KEY)) return;
    } catch {
      return;
    }
    const showTimer = window.setTimeout(() => setShowGuideTooltip(true), 900);
    const hideTimer = window.setTimeout(() => {
      setShowGuideTooltip(false);
      try {
        localStorage.setItem(HAS_SEEN_GUIDE_KEY, '1');
      } catch {
        // Ignore
      }
    }, 6900);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  const dismissGuideTooltip = () => {
    setShowGuideTooltip(false);
    try {
      localStorage.setItem(HAS_SEEN_GUIDE_KEY, '1');
    } catch {
      // Ignore
    }
  };

  // ZERO-WASTE QUOTA: While typing, ONLY filter local Offline DB + Recent Searches (0ms, 0 API calls)
  const handleQueryChange = (nextValue: string) => {
    setQuery(nextValue);
    setSubmittedQuery('');
    submitAbortRef.current?.abort();
    setIsSearching(false);

    const trimmed = nextValue.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsDropdownOpen(recentPlaces.length > 0 && trimmed.length === 0);
      return;
    }

    const offlineMatches = searchOfflinePlaces(trimmed, userLocation, 6);
    setResults(offlineMatches);
    setIsDropdownOpen(true);
  };

  // EXPLICIT SUBMIT ONLY: Trigger Goong API (or OSM fallback) ONLY on Search button click / Enter key
  const handleExplicitSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    submitAbortRef.current?.abort();
    const controller = new AbortController();
    submitAbortRef.current = controller;

    setIsSearching(true);
    setIsDropdownOpen(true);

    const places = await searchPlaces(
      trimmed,
      userLocation,
      controller.signal,
      geocoding,
      'explicit_submit'
    );

    if (!controller.signal.aborted) {
      setResults(places);
      setSubmittedQuery(trimmed);
      setIsSearching(false);

      if (places.length > 0) {
        // Auto-select #1 best result immediately (drop Red Pin + flyTo + open PlaceDetailSheet)
        setRecentPlaces(saveRecentSearch(places[0]));
        onSelectPlace(places[0]);
        // Keep dropdown open only if there are secondary alternatives (#2, #3...) to switch to
        setIsDropdownOpen(places.length > 1);
      } else {
        setIsDropdownOpen(true);
      }
    }
  };

  // Cleanup in-flight request on unmount
  useEffect(() => {
    return () => {
      submitAbortRef.current?.abort();
    };
  }, []);

  // Close dropdown on outside click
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
  const isDemoActive = activeDemoScenario !== 'none';
  const hasCustomLayerActive = mapBaseType !== 'default' || overlays.traffic;

  const surfaceClass = isDarkSurface
    ? 'bg-slate-900/90 backdrop-blur-xl border border-white/15 text-white shadow-[0_8px_30px_rgba(0,0,0,0.45)]'
    : 'bg-white/[0.94] backdrop-blur-xl border border-slate-200/90 text-slate-900 shadow-[0_8px_30px_rgba(15,23,42,0.16)]';

  const trimmedQuery = query.trim();
  const showingRecentOnly = trimmedQuery.length < 2 && recentPlaces.length > 0;
  const displayList = showingRecentOnly ? recentPlaces : results;
  const canTriggerExplicitSearch =
    trimmedQuery.length >= 2 && !isSearching && submittedQuery !== trimmedQuery;

  const handlePickPlace = (place: SearchPlaceResult) => {
    setRecentPlaces(saveRecentSearch(place));
    onSelectPlace(place);
    setQuery(place.name);
    setIsDropdownOpen(false);
  };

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

        {/* Search Box (Offline Instant Suggest + Explicit Submit Button) */}
        <div ref={searchWrapRef} className="relative flex-1 min-w-0">
          <form
            onSubmit={handleExplicitSearch}
            className={`flex items-center h-12 pl-3.5 pr-1.5 rounded-2xl focus-within:ring-2 focus-within:ring-mapo-primary transition-colors ${surfaceClass}`}
          >
            <input
              type="text"
              value={query}
              onFocus={() => {
                if (trimmedQuery.length >= 2 || recentPlaces.length > 0) {
                  setIsDropdownOpen(true);
                }
              }}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Tìm địa điểm, số nhà, quán chill..."
              className={`w-full bg-transparent text-[15px] font-semibold focus:outline-none ${
                isDarkSurface
                  ? 'text-white placeholder:text-slate-300'
                  : 'text-slate-900 placeholder:text-slate-500'
              }`}
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  submitAbortRef.current?.abort();
                  setQuery('');
                  setResults([]);
                  setSubmittedQuery('');
                  setIsSearching(false);
                  setIsDropdownOpen(false);
                }}
                aria-label="Xóa từ khóa"
                className={`p-1.5 mr-0.5 transition-colors shrink-0 ${
                  isDarkSurface
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Explicit Submit Search Button (Triggers Goong / Online API only when tapped) */}
            <button
              type="submit"
              disabled={trimmedQuery.length < 2 || isSearching}
              aria-label="Tìm kiếm địa điểm"
              title="Bấm để tìm chính xác trên bản đồ"
              className="shrink-0 h-9 px-3 rounded-xl bg-mapo-primary hover:bg-mapo-primaryHover disabled:opacity-45 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
            >
              {isSearching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search strokeWidth={2.4} className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Tìm</span>
            </button>
          </form>

          {/* Suggestions & Search Results Dropdown */}
          {isDropdownOpen &&
            (displayList.length > 0 || trimmedQuery.length >= 2) && (
              <div
                className={`absolute left-0 right-0 mt-2 rounded-2xl backdrop-blur-xl shadow-2xl overflow-hidden animate-fadeIn ${
                  isDarkSurface
                    ? 'bg-slate-900/95 border border-white/15'
                    : 'bg-white/95 border border-slate-200/90'
                }`}
              >
                {showingRecentOnly && (
                  <div
                    className={`px-3.5 py-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider border-b ${
                      isDarkSurface
                        ? 'text-slate-400 border-slate-800'
                        : 'text-slate-500 border-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Tìm kiếm gần đây (Offline)
                    </span>
                  </div>
                )}

                {displayList.length === 0 && !isSearching && submittedQuery === trimmedQuery ? (
                  <div
                    className={`px-4 py-4 text-center text-sm ${
                      isDarkSurface ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    Không tìm thấy địa điểm nào khớp với “{query}”
                  </div>
                ) : displayList.length > 0 ? (
                  <ul
                    className={`divide-y max-h-64 overflow-y-auto mapo-scroll ${
                      isDarkSurface ? 'divide-slate-800' : 'divide-slate-100'
                    }`}
                  >
                    {displayList.map((place) => {
                      const distMeters = calculateHaversineKm(userLocation, place.coords) * 1000;
                      return (
                        <li key={place.id}>
                          <button
                            type="button"
                            onClick={() => handlePickPlace(place)}
                            className={`w-full flex items-start gap-3 px-3.5 py-3 text-left transition-colors ${
                              isDarkSurface ? 'hover:bg-slate-800/80' : 'hover:bg-sky-50'
                            }`}
                          >
                            <div
                              className={`mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                place.isOfflineCache
                                  ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300'
                                  : 'bg-sky-100 dark:bg-sky-900/60 text-mapo-primary'
                              }`}
                            >
                              {place.isOfflineCache ? (
                                <Database className="w-4 h-4" />
                              ) : (
                                <MapPin className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <p
                                    className={`text-[15px] font-semibold truncate ${
                                      isDarkSurface ? 'text-white' : 'text-slate-900'
                                    }`}
                                  >
                                    {place.name}
                                  </p>
                                  {place.isOfflineCache && (
                                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                      Offline
                                    </span>
                                  )}
                                  {place.precision === 'interpolated_anchored' && (
                                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-900/60 text-mapo-primary text-[10px] font-bold">
                                      Nội suy mốc thật
                                    </span>
                                  )}
                                  {place.precision === 'street_only' && (
                                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                      Theo tuyến đường
                                    </span>
                                  )}
                                </div>
                                {!place.goongPlaceId && (
                                  <span className="shrink-0 text-xs font-bold text-mapo-primary bg-sky-50 dark:bg-sky-950/80 px-2 py-0.5 rounded-full">
                                    {formatDistance(distMeters, distanceUnit)}
                                  </span>
                                )}
                              </div>
                              <p
                                className={`text-[13px] truncate mt-0.5 ${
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
                ) : null}

                {/* Explicit Submit Action Row for Mobile & Desktop */}
                {canTriggerExplicitSearch && (
                  <button
                    type="button"
                    onClick={() => handleExplicitSearch()}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-3 text-left border-t transition-colors ${
                      isDarkSurface
                        ? 'border-slate-800 bg-sky-950/40 hover:bg-sky-900/50 text-sky-300'
                        : 'border-slate-100 bg-sky-50/80 hover:bg-sky-100/80 text-sky-700'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-mapo-primary text-white flex items-center justify-center shrink-0">
                      <Search className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-extrabold truncate">
                        Tìm chính xác “{trimmedQuery}” trên bản đồ
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          isDarkSurface ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {geocoding.goongApiKey.trim()
                          ? 'Thác nước: Offline → OSM miễn phí → chỉ gọi 1 lượt Goong nếu cần'
                          : 'Tra cứu địa chỉ & số nhà toàn quốc miễn phí (Offline → OSM)'}
                      </p>
                    </div>
                  </button>
                )}

                {isSearching && (
                  <div
                    className={`px-4 py-3 flex items-center justify-center gap-2 text-xs font-bold border-t ${
                      isDarkSurface
                        ? 'border-slate-800 text-sky-300'
                        : 'border-slate-100 text-mapo-primary'
                    }`}
                  >
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang tìm chính xác “{trimmedQuery}”...</span>
                  </div>
                )}
              </div>
            )}
        </div>

        {/* Guide & Demo Lab Pill Button */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              dismissGuideTooltip();
              onOpenGuide();
            }}
            aria-label="Mở Guide & Demo Lab"
            title="Hướng dẫn tính năng & Phòng Lab mô phỏng"
            className={`relative h-12 px-3 rounded-2xl flex items-center gap-1.5 font-extrabold text-[13px] active:scale-95 transition-all ${surfaceClass}`}
          >
            <BookOpen strokeWidth={2.25} className="w-4 h-4 text-mapo-primary shrink-0" />
            <span className="hidden xs:inline sm:inline">Guide</span>
            {isDemoActive && (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            )}
          </button>

          {/* First-visit Welcome Tooltip */}
          {showGuideTooltip && (
            <div className="absolute right-0 mt-2.5 w-64 p-3 rounded-2xl bg-slate-900/95 text-white shadow-2xl border border-sky-400/40 animate-fadeIn z-30">
              <div className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-mapo-accent shrink-0 mt-0.5" />
                <p className="text-[11px] font-medium leading-relaxed flex-1">
                  Mới dùng Mapo? Bấm <strong>Guide</strong> để xem hướng dẫn &amp; chạy thử các tính năng!
                </p>
                <button
                  type="button"
                  onClick={dismissGuideTooltip}
                  aria-label="Đóng gợi ý"
                  className="p-0.5 text-slate-400 hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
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
          title="Cài đặt hồ sơ, giao diện & OTA"
          className={`relative shrink-0 h-12 w-12 rounded-2xl flex items-center justify-center hover:text-mapo-primary active:scale-95 transition-all ${surfaceClass}`}
        >
          <Settings strokeWidth={2.2} className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
};
