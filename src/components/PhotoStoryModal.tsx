import React, { useEffect, useState } from 'react';
import {
  Clock,
  Heart,
  MapPin,
  Navigation,
  Send,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PhotoCheckIn, PhotoComment } from '../types/mapo';
import { formatDateTimeVN, MOOD_META } from '../services/imageProcessor';
import { FALLBACK_PHOTO_URLS } from '../data/mockSocialData';

interface PhotoStoryModalProps {
  photo: PhotoCheckIn | null;
  comments: PhotoComment[];
  onClose: () => void;
  onToggleLike: (photoId: string) => void;
  onAddReaction: (photoId: string, emoji: string) => void;
  onAddComment: (photoId: string, text: string) => void;
  onRouteToPhoto: (photo: PhotoCheckIn) => void;
  onDeletePhoto: (photoId: string) => void;
}

const QUICK_REACTIONS = ['❤️', '🔥', '😍', '😮'];

function formatRelativeTime(timestamp: number): string {
  const diffMins = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  const hours = Math.floor(diffMins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

export const PhotoStoryModal: React.FC<PhotoStoryModalProps> = ({
  photo,
  comments,
  onClose,
  onToggleLike,
  onAddReaction,
  onAddComment,
  onRouteToPhoto,
  onDeletePhoto,
}) => {
  const [commentText, setCommentText] = useState('');
  const [floatingEmoji, setFloatingEmoji] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    setShowDeleteConfirm(false);
    setIsMuted(true);
  }, [photo?.id]);

  if (!photo) return null;

  const mood = MOOD_META[photo.mood];
  const isVideo = photo.mediaType === 'video' && Boolean(photo.videoDataUrl);
  const canDelete = photo.userId === 'current-user' || photo.userId === 'me';

  const handleReact = (emoji: string) => {
    onAddReaction(photo.id, emoji);
    setFloatingEmoji(emoji);
    window.setTimeout(() => setFloatingEmoji(null), 650);
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onAddComment(photo.id, trimmed);
    setCommentText('');
  };

  const handleConfirmDelete = () => {
    onDeletePhoto(photo.id);
    setShowDeleteConfirm(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[92dvh] rounded-[32px] bg-white dark:bg-mapo-surfaceDark shadow-2xl border border-white/20 dark:border-slate-700 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Photo / Video Hero Section */}
        <div className="relative bg-slate-900 shrink-0">
          {isVideo ? (
            <video
              src={photo.videoDataUrl}
              poster={photo.imageDataUrl}
              autoPlay
              loop
              muted={isMuted}
              playsInline
              className="w-full max-h-[48dvh] object-cover bg-slate-950"
            />
          ) : (
            <img
              src={photo.imageDataUrl}
              alt={photo.caption}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = FALLBACK_PHOTO_URLS.saigonSunset;
              }}
              className="w-full max-h-[48dvh] object-cover"
            />
          )}

          {/* Top Author + Actions Overlay */}
          <div className="absolute top-0 left-0 right-0 p-3.5 bg-gradient-to-b from-slate-950/80 to-transparent flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={photo.userAvatar}
                alt={photo.userName}
                className="w-10 h-10 rounded-full border-2 border-white bg-sky-100 object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white truncate">{photo.userName}</p>
                <p className="text-[11px] text-slate-200 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{formatRelativeTime(photo.timestamp)}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-[11px] font-extrabold text-white shadow"
                style={{ backgroundColor: mood.color }}
              >
                {mood.badgeText}
              </span>

              {canDelete && (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  aria-label="Xóa kỷ niệm này"
                  title="Xóa bài check-in"
                  className="w-9 h-9 rounded-full bg-[#FF5A36]/90 hover:bg-[#FF5A36] text-white flex items-center justify-center shadow backdrop-blur-md transition-transform active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng story"
                className="w-9 h-9 rounded-full bg-slate-900/65 text-white hover:bg-slate-900 flex items-center justify-center backdrop-blur-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Animated Floating Emoji Burst */}
          {floatingEmoji && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="text-6xl animate-bounce drop-shadow-lg">{floatingEmoji}</span>
            </div>
          )}

          {/* Video Controls Overlay (only on video so static image Canvas watermark stays completely clean) */}
          {isVideo && (
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <div className="px-3 py-1.5 rounded-full bg-slate-950/70 backdrop-blur-md text-white text-xs font-bold flex items-center gap-1.5 max-w-[75%]">
                <Video className="w-3.5 h-3.5 text-mapo-alert shrink-0" />
                <span className="truncate">{photo.locationName}</span>
                {photo.durationSeconds && (
                  <span className="text-[10px] text-sky-300 font-mono shrink-0">
                    • {photo.durationSeconds}s
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Bật âm thanh video' : 'Tắt âm thanh video'}
                className="w-9 h-9 rounded-full bg-slate-950/70 hover:bg-slate-900 text-white backdrop-blur-md flex items-center justify-center shrink-0"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>

        {/* Details, Reactions, Comments & Route CTA */}
        <div className="p-4 space-y-3.5 overflow-y-auto mapo-scroll flex-1">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
              {photo.caption}
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              <MapPin className="w-3.5 h-3.5 text-mapo-primary shrink-0" />
              <span className="truncate font-semibold">{photo.locationName}</span>
              <span>•</span>
              <span className="shrink-0">{formatDateTimeVN(photo.timestamp)}</span>
            </div>
          </div>

          {/* Like + Quick Emoji Reactions Bar */}
          <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onToggleLike(photo.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all active:scale-95 ${
                photo.isLiked
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Heart className={`w-4 h-4 ${photo.isLiked ? 'fill-current' : ''}`} />
              <span>{photo.likes}</span>
            </button>

            <div className="flex items-center gap-1.5">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleReact(emoji)}
                  className="w-9 h-9 rounded-xl bg-white dark:bg-slate-700 hover:scale-110 active:scale-90 transition-transform text-lg flex items-center justify-center shadow-sm"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {photo.reactions.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold">Cảm xúc:</span>
              <span className="tracking-widest text-sm">{photo.reactions.slice(-8).join(' ')}</span>
            </div>
          )}

          {/* Quick Comments */}
          <div className="space-y-2">
            {comments.length > 0 && (
              <div className="space-y-1.5 max-h-24 overflow-y-auto mapo-scroll pr-1">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2.5 py-2"
                  >
                    <img
                      src={c.authorAvatar}
                      alt={c.authorName}
                      className="w-5 h-5 rounded-full shrink-0 mt-0.5"
                    />
                    <p className="text-slate-700 dark:text-slate-200 leading-snug">
                      <span className="font-bold text-slate-900 dark:text-white mr-1.5">
                        {c.authorName}
                      </span>
                      {c.text}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Bình luận nhanh..."
                className="flex-1 h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-mapo-primary"
              />
              <button
                type="submit"
                aria-label="Gửi bình luận"
                className="h-10 w-10 rounded-xl bg-mapo-primary hover:bg-mapo-primaryHover text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Route CTA */}
          <button
            type="button"
            onClick={() => {
              onRouteToPhoto(photo);
              onClose();
            }}
            className="w-full h-12 rounded-2xl bg-gradient-to-r from-mapo-primary to-sky-600 hover:from-mapo-primaryHover hover:to-sky-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 active:scale-[0.98] transition-all"
          >
            <Navigation className="w-4 h-4 fill-current" />
            <span>Dẫn đường tới điểm check-in này</span>
          </button>
        </div>

        {/* Delete Confirmation Dialog Overlay */}
        {showDeleteConfirm && (
          <div className="absolute inset-0 z-20 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-5 animate-fadeIn">
            <div className="w-full max-w-xs rounded-3xl bg-white dark:bg-mapo-surfaceDark p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-100 dark:bg-orange-950/70 text-[#FF5A36] flex items-center justify-center">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Xóa kỷ niệm này khỏi bản đồ?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Hành động này không thể hoàn tác. Ghim trên bản đồ và dữ liệu lưu trữ sẽ bị gỡ bỏ ngay lập tức.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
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
  );
};
