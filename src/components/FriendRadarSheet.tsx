import React from 'react';
import {
  BatteryCharging,
  BatteryLow,
  BatteryMedium,
  Compass,
  Navigation,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import type { FriendProfile, GeoPoint } from '../types/mapo';
import { calculateHaversineKm } from '../services/mapService';

interface FriendRadarSheetProps {
  isOpen: boolean;
  friends: FriendProfile[];
  userLocation: GeoPoint;
  onClose: () => void;
  onFlyToFriend: (friend: FriendProfile) => void;
  onRouteToFriend: (friend: FriendProfile) => void;
  onMeetupPing: (friend: FriendProfile) => void;
}

function getBatteryIcon(level: number) {
  if (level <= 25) return <BatteryLow className="w-4 h-4 text-mapo-alert" />;
  if (level <= 70) return <BatteryMedium className="w-4 h-4 text-amber-500" />;
  return <BatteryCharging className="w-4 h-4 text-emerald-500" />;
}

export const FriendRadarSheet: React.FC<FriendRadarSheetProps> = ({
  isOpen,
  friends,
  userLocation,
  onClose,
  onFlyToFriend,
  onRouteToFriend,
  onMeetupPing,
}) => {
  if (!isOpen) return null;

  const sortedFriends = [...friends]
    .map((friend) => ({
      friend,
      distanceKm: calculateHaversineKm(userLocation, friend.coords),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm flex items-end justify-center animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[80dvh] rounded-t-[32px] bg-white dark:bg-mapo-surfaceDark shadow-2xl border-t border-white/60 dark:border-slate-700 flex flex-col animate-slideUp safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-mapo-primary flex items-center justify-center">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Radar Bạn Bè Trực Tiếp
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {friends.length} bạn đang chia sẻ vị trí thực (Haversine GPS)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Radar bạn bè"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Friends List */}
        <div className="p-4 space-y-3 overflow-y-auto mapo-scroll">
          {sortedFriends.map(({ friend, distanceKm }) => (
            <div
              key={friend.id}
              onClick={() => {
                onFlyToFriend(friend);
                onClose();
              }}
              className="p-3.5 rounded-3xl bg-slate-50 dark:bg-slate-800/75 hover:bg-sky-50/80 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/80 cursor-pointer transition-all"
            >
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <img
                    src={friend.avatar}
                    alt={friend.name}
                    className={`w-12 h-12 rounded-2xl object-cover border-2 bg-white ${
                      friend.isMoving ? 'border-mapo-accent' : 'border-mapo-primary'
                    }`}
                  />
                  <span
                    className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-slate-800 ${
                      friend.isMoving ? 'bg-amber-400' : 'bg-emerald-500'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {friend.name}
                      </h3>
                      <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                        {friend.handle}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-extrabold text-mapo-primary bg-sky-100/80 dark:bg-sky-950 px-2.5 py-0.5 rounded-full">
                      {distanceKm < 1
                        ? `${Math.round(distanceKm * 1000)} m`
                        : `${distanceKm.toFixed(1)} km`}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1 line-clamp-1">
                    {friend.statusText}
                  </p>

                  <div className="flex items-center gap-3 mt-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      {getBatteryIcon(friend.batteryLevel)}
                      {friend.batteryLevel}%
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full ${
                        friend.isMoving
                          ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {friend.isMoving ? `Đang chạy ${friend.speedKmh} km/h` : 'Đang dừng chân'}
                    </span>
                    <span className="ml-auto">{friend.lastUpdated}</span>
                  </div>
                </div>
              </div>

              {/* Action Row */}
              <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFlyToFriend(friend);
                    onClose();
                  }}
                  className="h-9 rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-600 hover:border-mapo-primary"
                >
                  <Compass className="w-3.5 h-3.5 text-mapo-primary" />
                  <span>Bay tới</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRouteToFriend(friend);
                    onClose();
                  }}
                  className="h-9 rounded-xl bg-mapo-primary hover:bg-mapo-primaryHover text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Navigation className="w-3.5 h-3.5 fill-current" />
                  <span>Chỉ đường</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMeetupPing(friend);
                  }}
                  className="h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Hẹn gặp</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
