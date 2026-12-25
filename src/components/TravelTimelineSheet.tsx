import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  Award,
  Clock,
  Download,
  Loader2,
  MapPin,
  Play,
  Route,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PhotoCheckIn } from '../types/mapo';
import { formatDateTimeVN, generateShareCard, MOOD_META } from '../services/imageProcessor';
import { FALLBACK_PHOTO_URLS } from '../data/mockSocialData';

interface TravelTimelineSheetProps {
  isOpen: boolean;
  photos: PhotoCheckIn[];
  totalDistanceKm: number;
  userName: string;
  onClose: () => void;
  onSelectPhoto: (photo: PhotoCheckIn) => void;
  onDeletePhoto: (photoId: string) => void;
  onNotify: (title: string, subtitle?: string) => void;
}

function isUserOwned(photo: PhotoCheckIn): boolean {
  return photo.userId === 'current-user' || photo.userId === 'me';
}

export const TravelTimelineSheet: React.FC<TravelTimelineSheetProps> = ({
  isOpen,
  photos,
  totalDistanceKm,
  userName,
  onClose,
  onSelectPhoto,
  onDeletePhoto,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'all' | 'mine'>('all');
  const [isGeneratingCard, setIsGeneratingCard] = useState(false);
  const [shareCardUrl, setShareCardUrl] = useState<string | null>(null);
  const [shareCardBlob, setShareCardBlob] = useState<Blob | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  if (!isOpen) return null;

  const displayedPhotos = filter === 'mine' ? photos.filter(isUserOwned) : photos;
  const myCount = photos.filter(isUserOwned).length;

  const handleGenerateShareCard = async () => {
    setIsGeneratingCard(true);
    try {
      const targetPhotos = displayedPhotos.length > 0 ? displayedPhotos : photos;
      const { dataUrl, blob } = await generateShareCard({
        photos: targetPhotos,
        totalDistanceKm,
        userName,
      });
      setShareCardUrl(dataUrl);
      setShareCardBlob(blob);
    } catch {
      onNotify('Không thể tạo Share Card', 'Vui lòng thử lại sau giây lát.');
    } finally {
      setIsGeneratingCard(false);
    }
  };

  const handleDownloadCard = () => {
    if (!shareCardUrl) return;
    const link = document.createElement('a');
    link.href = shareCardUrl;
    link.download = `mapo-share-card-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify('Đã tải Thẻ Kỷ Niệm về máy!', 'Sẵn sàng đăng Story ngay.');
  };

  const handleNativeShare = async () => {
    if (!shareCardUrl) return;
    const shareText = `Hành trình Mapo của ${userName}: ${totalDistanceKm.toFixed(1)} km qua ${photos.length} điểm check-in cực chất! #MapoCheckIn`;

    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: 'Thẻ Kỷ Niệm Mapo',
          text: shareText,
          dialogTitle: 'Chia sẻ hành trình Mapo',
        });
        return;
      }

      if (navigator.share && shareCardBlob) {
        const file = new File([shareCardBlob], 'mapo-share-card.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Thẻ Kỷ Niệm Mapo',
            text: shareText,
            files: [file],
          });
          return;
        }
        await navigator.share({
          title: 'Thẻ Kỷ Niệm Mapo',
          text: shareText,
        });
        return;
      }
    } catch {
      // Fall back to direct download
    }
    handleDownloadCard();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm flex items-end justify-center animate-fadeIn"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-lg max-h-[84dvh] rounded-t-[32px] bg-white dark:bg-mapo-surfaceDark shadow-2xl border-t border-white/60 dark:border-slate-700 flex flex-col animate-slideUp safe-bottom overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drag Handle */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <img
                src="./logo.png"
                alt="Mapo"
                className="w-10 h-10 rounded-2xl bg-sky-50 p-1 object-contain border border-sky-100"
              />
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Nhật Ký Hành Trình
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Lưu giữ mọi tọa độ, ảnh & video du lịch
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng nhật ký"
              className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-4 overflow-y-auto mapo-scroll">
            {/* Trip Stats Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-100 dark:border-sky-900">
                <Route className="w-4 h-4 text-mapo-primary mb-1" />
                <p className="text-lg font-black text-slate-900 dark:text-white leading-none">
                  {totalDistanceKm.toFixed(1)}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  Tổng km
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/60">
                <MapPin className="w-4 h-4 text-amber-500 mb-1" />
                <p className="text-lg font-black text-slate-900 dark:text-white leading-none">
                  {photos.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  Điểm ghé
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/60">
                <Award className="w-4 h-4 text-mapo-alert mb-1" />
                <p className="text-lg font-black text-slate-900 dark:text-white leading-none">
                  {myCount}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  Của tôi
                </p>
              </div>
            </div>

            {/* Generate Share Card CTA */}
            <button
              type="button"
              disabled={isGeneratingCard || photos.length === 0}
              onClick={handleGenerateShareCard}
              className="w-full h-12 rounded-2xl bg-gradient-to-r from-slate-900 via-sky-900 to-mapo-primary text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              {isGeneratingCard ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-mapo-accent" />
              )}
              <span>Tạo thẻ kỷ niệm (Share Card)</span>
            </button>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  filter === 'all'
                    ? 'bg-mapo-primary text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Tất cả ({photos.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('mine')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  filter === 'mine'
                    ? 'bg-mapo-primary text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Của tôi ({myCount})
              </button>
            </div>

            {/* Vertical Timeline List */}
            {displayedPhotos.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Bạn chưa chụp ảnh hoặc quay video check-in cá nhân nào. Hãy bấm nút Camera giữa thanh đáy để ghi lại khoảnh khắc đầu tiên!
              </div>
            ) : (
              <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-sky-200 dark:before:bg-slate-700">
                {displayedPhotos.map((item) => {
                  const mood = MOOD_META[item.mood];
                  const isVideo = item.mediaType === 'video';
                  const owned = isUserOwned(item);

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        onSelectPhoto(item);
                        onClose();
                      }}
                      className="relative flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/75 hover:bg-sky-50 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700 cursor-pointer transition-colors"
                    >
                      {/* Timeline Node Dot */}
                      <span
                        className="absolute -left-[20px] w-3.5 h-3.5 rounded-full border-2 border-white dark:border-mapo-surfaceDark shadow"
                        style={{ backgroundColor: isVideo ? '#FF5A36' : mood.color }}
                      />

                      {/* Thumbnail with Video Play Badge */}
                      <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-900">
                        <img
                          src={item.imageDataUrl}
                          alt={item.locationName}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src =
                              FALLBACK_PHOTO_URLS.saigonSunset;
                          }}
                          className="w-full h-full object-cover"
                        />
                        {isVideo && (
                          <div className="absolute inset-0 bg-slate-950/25 flex items-center justify-center">
                            <span className="w-7 h-7 rounded-full bg-[#FF5A36] text-white flex items-center justify-center shadow">
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </span>
                          </div>
                        )}
                        {isVideo && item.durationSeconds && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-mono font-bold text-white">
                            {item.durationSeconds}s
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {item.locationName}
                          </p>
                          <span className="shrink-0 text-[11px]">{mood.emoji}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mt-0.5">
                          {item.caption}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] font-semibold text-slate-400">
                          <span>{item.userName}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-3 h-3" />
                            {formatDateTimeVN(item.timestamp)}
                          </span>
                        </div>
                      </div>

                      {/* Quick Delete Button for user's own check-ins */}
                      {owned && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteId(item.id);
                          }}
                          aria-label="Xóa kỷ niệm"
                          title="Xóa điểm check-in"
                          className="shrink-0 w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/60 hover:bg-[#FF5A36] text-[#FF5A36] hover:text-white flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Delete Confirmation Overlay */}
          {pendingDeleteId && (
            <div className="absolute inset-0 z-20 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-5 animate-fadeIn">
              <div className="w-full max-w-xs rounded-3xl bg-white dark:bg-mapo-surfaceDark p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-100 dark:bg-orange-950/70 text-[#FF5A36] flex items-center justify-center">
                  <Trash2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Xóa kỷ niệm này khỏi bản đồ?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    Hành động này không thể hoàn tác.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(null)}
                    className="h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeletePhoto(pendingDeleteId);
                      setPendingDeleteId(null);
                    }}
                    className="h-11 rounded-2xl bg-[#FF5A36] hover:bg-orange-600 text-white font-extrabold text-xs shadow-lg shadow-orange-500/30"
                  >
                    Xóa ngay
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Share Card Poster Preview Modal */}
      {shareCardUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShareCardUrl(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-slate-900 border border-sky-400/30 p-4 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-white">
              <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-mapo-accent" />
                Thẻ Kỷ Niệm Mapo
              </h3>
              <button
                type="button"
                onClick={() => setShareCardUrl(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/15 bg-slate-950">
              <img
                src={shareCardUrl}
                alt="Mapo Travel Share Card"
                className="w-full max-h-[60dvh] object-contain mx-auto"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCard}
                className="h-11 rounded-2xl bg-white/12 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Tải ảnh về</span>
              </button>
              <button
                type="button"
                onClick={handleNativeShare}
                className="h-11 rounded-2xl bg-mapo-primary hover:bg-mapo-primaryHover text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-sky-500/30"
              >
                <Share2 className="w-4 h-4" />
                <span>Chia sẻ ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
