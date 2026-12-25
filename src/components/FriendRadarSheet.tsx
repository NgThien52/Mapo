import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  Check,
  Compass,
  Copy,
  MapPinOff,
  Navigation,
  Pencil,
  Radio,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  FriendConnection,
  FriendProfile,
  GeoPoint,
  UserIdentity,
} from '../types/mapo';
import { calculateHaversineKm } from '../services/mapService';
import { buildInviteUrl, normalizeFriendCode } from '../services/socialSyncService';

interface FriendRadarSheetProps {
  isOpen: boolean;
  userIdentity: UserIdentity;
  realFriends: FriendConnection[];
  demoFriends: FriendProfile[];
  isDemoActive: boolean;
  prefillInviteCode?: string | null;
  userLocation: GeoPoint;
  onClose: () => void;
  onUpdateIdentity: (patch: Partial<UserIdentity>) => void;
  onAddFriendByCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onRemoveFriend: (friendId: string) => void;
  onFlyToCoords: (coords: GeoPoint, label: string) => void;
  onRouteToCoords: (coords: GeoPoint, label: string) => void;
  onMeetupPing: (name: string) => void;
  onStartDemoMode: () => void;
  onNotify: (title: string, subtitle?: string) => void;
}

export const FriendRadarSheet: React.FC<FriendRadarSheetProps> = ({
  isOpen,
  userIdentity,
  realFriends,
  demoFriends,
  isDemoActive,
  prefillInviteCode,
  userLocation,
  onClose,
  onUpdateIdentity,
  onAddFriendByCode,
  onRemoveFriend,
  onFlyToCoords,
  onRouteToCoords,
  onMeetupPing,
  onStartDemoMode,
  onNotify,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [copied, setCopied] = useState(false);

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userIdentity.displayName);

  useEffect(() => {
    setNameDraft(userIdentity.displayName);
  }, [userIdentity.displayName]);

  useEffect(() => {
    if (prefillInviteCode) {
      setCodeInput(prefillInviteCode);
      setAddError(null);
    }
  }, [prefillInviteCode]);

  if (!isOpen) return null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(userIdentity.friendCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = userIdentity.friendCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onNotify('Đã sao chép mã kết bạn', userIdentity.friendCode);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleShareInvite = async () => {
    const inviteUrl = buildInviteUrl(userIdentity.friendCode);
    const text = `Kết bạn với ${userIdentity.displayName} trên Mapo để cùng check-in hành trình nhé! Mã mời của mình: ${userIdentity.friendCode}`;

    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: 'Lời mời kết bạn Mapo',
          text,
          url: inviteUrl,
          dialogTitle: 'Chia sẻ mã kết bạn Mapo',
        });
        return;
      }

      if (navigator.share) {
        await navigator.share({
          title: 'Lời mời kết bạn Mapo',
          text,
          url: inviteUrl,
        });
        return;
      }
    } catch {
      // User canceled or unsupported
    }

    try {
      await navigator.clipboard.writeText(`${text}\n${inviteUrl}`);
      onNotify('Đã sao chép link mời kết bạn', inviteUrl);
    } catch {
      onNotify('Mã kết bạn của bạn', userIdentity.friendCode);
    }
  };

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const normalized = normalizeFriendCode(codeInput);
    if (!normalized) {
      setAddError('Vui lòng nhập mã kết bạn (ví dụ MAPO-7391).');
      return;
    }

    setIsAdding(true);
    try {
      const res = await onAddFriendByCode(normalized);
      if (!res.ok) {
        setAddError(res.error || 'Không thể kết bạn lúc này.');
      } else {
        setCodeInput('');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleSaveName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed) {
      onUpdateIdentity({ displayName: trimmed });
    } else {
      setNameDraft(userIdentity.displayName);
    }
    setIsEditingName(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-sm flex items-end justify-center animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86dvh] rounded-t-[32px] bg-white dark:bg-mapo-surfaceDark shadow-2xl border-t border-white/60 dark:border-slate-700 flex flex-col animate-slideUp safe-bottom overflow-hidden"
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
                Radar Bạn Bè
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {realFriends.length > 0
                  ? `${realFriends.length} bạn bè thật đã kết nối`
                  : 'Kết nối bạn bè thật qua mã mời cá nhân'}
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

        {/* Scrollable Content */}
        <div className="p-4 space-y-4 overflow-y-auto mapo-scroll">
          {/* 1. My Friend Invite Card */}
          <div className="p-4 rounded-3xl bg-gradient-to-br from-sky-50 via-white to-amber-50/60 dark:from-slate-800/90 dark:via-slate-800/70 dark:to-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 space-y-3 shadow-sm">
            <div className="flex items-center gap-3">
              <img
                src={userIdentity.avatarUrl}
                alt={userIdentity.displayName}
                className="w-12 h-12 rounded-2xl bg-white border-2 border-mapo-primary object-cover shrink-0 shadow-sm"
              />
              <div className="min-w-0 flex-1">
                {isEditingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={32}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                      autoFocus
                      className="w-full h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-mapo-primary text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      className="w-8 h-8 rounded-lg bg-mapo-primary text-white flex items-center justify-center shrink-0"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {userIdentity.displayName}
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsEditingName(true)}
                      aria-label="Sửa tên hiển thị"
                      className="p-1 rounded-lg text-slate-400 hover:text-mapo-primary transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Mã của bạn:
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-mapo-primary/15 text-mapo-primary font-mono text-xs font-black tracking-wider">
                    {userIdentity.friendCode}
                  </span>
                </div>
              </div>
            </div>

            {/* Copy & Share Invite Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="h-10 rounded-2xl bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4 text-mapo-primary" />
                )}
                <span>{copied ? 'Đã sao chép' : 'Sao chép mã'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareInvite}
                className="h-10 rounded-2xl bg-mapo-primary hover:bg-mapo-primaryHover text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md shadow-sky-500/25 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>Chia sẻ lời mời</span>
              </button>
            </div>

            {/* Live Location Privacy Toggle */}
            <div className="pt-2.5 border-t border-sky-200/60 dark:border-slate-700/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Shield className="w-4 h-4 text-mapo-primary shrink-0" />
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                  Chia sẻ vị trí trực tiếp với bạn bè
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={userIdentity.shareLiveLocation}
                onClick={() =>
                  onUpdateIdentity({ shareLiveLocation: !userIdentity.shareLiveLocation })
                }
                className={`relative shrink-0 w-11 h-6 rounded-full transition-colors ${
                  userIdentity.shareLiveLocation
                    ? 'bg-mapo-primary'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    userIdentity.shareLiveLocation ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 2. Add Friend by Code Form */}
          <form onSubmit={handleSubmitCode} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <UserPlus className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    if (addError) setAddError(null);
                  }}
                  placeholder="Nhập mã bạn bè (VD: MAPO-7391)"
                  maxLength={12}
                  className="w-full h-11 pl-10 pr-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-mapo-primary uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={isAdding || !codeInput.trim()}
                className="h-11 px-4 rounded-2xl bg-slate-900 dark:bg-mapo-primary hover:bg-slate-800 dark:hover:bg-mapo-primaryHover text-white font-extrabold text-xs shrink-0 disabled:opacity-50 transition-colors"
              >
                Kết bạn
              </button>
            </div>
            {addError && (
              <p className="text-[11px] font-semibold text-mapo-alert px-1">{addError}</p>
            )}
          </form>

          {/* 3. Real Connected Friends List */}
          {realFriends.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                Bạn bè đã kết nối ({realFriends.length})
              </h3>
              {realFriends.map((friend) => {
                const distKm = friend.coords
                  ? calculateHaversineKm(userLocation, friend.coords)
                  : null;
                return (
                  <div
                    key={friend.friendId}
                    className="p-3.5 rounded-3xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/70 dark:border-slate-700/80 space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={friend.avatarUrl}
                        alt={friend.displayName}
                        className="w-11 h-11 rounded-2xl object-cover border-2 border-mapo-primary bg-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                              {friend.displayName}
                            </p>
                            <p className="text-[11px] font-mono text-mapo-primary font-bold">
                              {friend.friendCode}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {distKm !== null ? (
                              <span className="text-xs font-extrabold text-mapo-primary bg-sky-100/80 dark:bg-sky-950 px-2.5 py-0.5 rounded-full">
                                {distKm < 1
                                  ? `${Math.round(distKm * 1000)} m`
                                  : `${distKm.toFixed(1)} km`}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 bg-slate-200/70 dark:bg-slate-700/70 px-2 py-0.5 rounded-full">
                                <MapPinOff className="w-3 h-3" /> Chưa có GPS
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onRemoveFriend(friend.friendId)}
                              aria-label="Hủy kết bạn"
                              title="Hủy kết bạn"
                              className="w-7 h-7 rounded-xl text-slate-400 hover:text-mapo-alert hover:bg-orange-50 dark:hover:bg-orange-950/50 flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {friend.statusText}
                        </p>
                      </div>
                    </div>

                    {friend.coords && friend.shareLocationEnabled && (
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                        <button
                          type="button"
                          onClick={() => {
                            onFlyToCoords(friend.coords!, friend.displayName);
                            onClose();
                          }}
                          className="h-9 rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-600"
                        >
                          <Compass className="w-3.5 h-3.5 text-mapo-primary" />
                          <span>Bay tới</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRouteToCoords(friend.coords!, `Vị trí của ${friend.displayName}`);
                            onClose();
                          }}
                          className="h-9 rounded-xl bg-mapo-primary hover:bg-mapo-primaryHover text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Navigation className="w-3.5 h-3.5 fill-current" />
                          <span>Chỉ đường</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onMeetupPing(friend.displayName)}
                          className="h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Hẹn gặp</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. Demo Mode Friends (Strictly isolated when Demo Mode is ON) */}
          {isDemoActive && demoFriends.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Bạn bè mẫu (Demo Mode)
                </h3>
              </div>
              {demoFriends.map((friend) => {
                const distKm = calculateHaversineKm(userLocation, friend.coords);
                return (
                  <div
                    key={friend.id}
                    onClick={() => {
                      onFlyToCoords(friend.coords, friend.name);
                      onClose();
                    }}
                    className="p-3.5 rounded-3xl bg-amber-50/50 dark:bg-slate-800/75 border border-amber-200/70 dark:border-amber-800/40 cursor-pointer space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={friend.avatar}
                        alt={friend.name}
                        className="w-11 h-11 rounded-2xl object-cover border-2 border-mapo-accent bg-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {friend.name}
                          </p>
                          <span className="shrink-0 text-xs font-extrabold text-mapo-primary bg-sky-100/80 dark:bg-sky-950 px-2.5 py-0.5 rounded-full">
                            {distKm < 1
                              ? `${Math.round(distKm * 1000)} m`
                              : `${distKm.toFixed(1)} km`}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-1">
                          {friend.statusText}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 5. Clean Empty State when no real friends & Demo Mode is OFF */}
          {realFriends.length === 0 && !isDemoActive && (
            <div className="py-6 px-4 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-mapo-primary flex items-center justify-center">
                <Users className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Chưa có bạn bè nào trên bản đồ của bạn
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                  Chia sẻ mã kết bạn ở trên để cùng check-in hành trình với hội bạn thân.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartDemoMode();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-mapo-primary to-sky-600 hover:from-mapo-primaryHover hover:to-sky-700 text-white text-xs font-extrabold shadow-md shadow-sky-500/25 transition-all active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-mapo-accent" />
                <span>Dùng thử chế độ Demo</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
