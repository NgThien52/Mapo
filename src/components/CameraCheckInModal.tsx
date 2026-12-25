import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { GeoPoint, PhotoCheckIn, PhotoMood } from '../types/mapo';
import { reverseGeocode } from '../services/mapService';
import { formatCoordStamp, MOOD_META, processCheckInImage } from '../services/imageProcessor';

interface CameraCheckInModalProps {
  isOpen: boolean;
  userLocation: GeoPoint;
  userName: string;
  userAvatar: string;
  onClose: () => void;
  onSavePhoto: (photo: PhotoCheckIn) => void;
}

const MOOD_LIST: PhotoMood[] = ['chill', 'scenic', 'food', 'alert'];

export const CameraCheckInModal: React.FC<CameraCheckInModalProps> = ({
  isOpen,
  userLocation,
  userName,
  userAvatar,
  onClose,
  onSavePhoto,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraLoading, setIsCameraLoading] = useState(false);

  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [watermarkedUrl, setWatermarkedUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [caption, setCaption] = useState('');
  const [mood, setMood] = useState<PhotoMood>('chill');
  const [aspectRatio, setAspectRatio] = useState<'portrait' | 'square'>('portrait');
  const [locationName, setLocationName] = useState('Đang định vị địa chỉ...');
  const [captureTimestamp, setCaptureTimestamp] = useState<number>(Date.now());

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      setCameraError(null);
      setIsCameraLoading(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Trình duyệt chưa hỗ trợ Camera trực tiếp. Hãy chọn ảnh từ thiết bị.');
        setIsCameraLoading(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        setCameraError('Không truy cập được Camera (chưa cấp quyền hoặc thiết bị không có camera). Bạn có thể tải ảnh từ máy để test ngay!');
      } finally {
        setIsCameraLoading(false);
      }
    },
    [stopCamera]
  );

  // Start camera & reverse geocode when opened
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setRawImageUrl(null);
      setWatermarkedUrl(null);
      setCaption('');
      setMood('chill');
      return;
    }

    setCaptureTimestamp(Date.now());
    let active = true;
    reverseGeocode(userLocation).then((name) => {
      if (active) setLocationName(name);
    });

    if (!rawImageUrl) {
      startCamera(facingMode);
    }

    return () => {
      active = false;
      stopCamera();
    };
  }, [isOpen, facingMode, rawImageUrl, startCamera, stopCamera, userLocation]);

  // Burn live watermark preview whenever photo, caption, mood, aspectRatio, or location changes
  useEffect(() => {
    if (!rawImageUrl) {
      setWatermarkedUrl(null);
      return;
    }

    let cancelled = false;
    setIsProcessing(true);

    const timer = window.setTimeout(async () => {
      try {
        const out = await processCheckInImage({
          sourceDataUrl: rawImageUrl,
          caption,
          mood,
          locationName,
          coords: userLocation,
          aspectRatio,
          timestamp: captureTimestamp,
        });
        if (!cancelled) {
          setWatermarkedUrl(out);
        }
      } catch (err) {
        console.error('Lỗi xử lý ảnh Canvas:', err);
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [rawImageUrl, caption, mood, locationName, userLocation, aspectRatio, captureTimestamp]);

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    setCaptureTimestamp(Date.now());
    setRawImageUrl(canvas.toDataURL('image/jpeg', 0.92));
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCaptureTimestamp(Date.now());
        setRawImageUrl(reader.result);
        stopCamera();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConfirmPin = async () => {
    if (!rawImageUrl) return;
    setIsProcessing(true);
    try {
      const finalImage =
        watermarkedUrl ||
        (await processCheckInImage({
          sourceDataUrl: rawImageUrl,
          caption,
          mood,
          locationName,
          coords: userLocation,
          aspectRatio,
          timestamp: captureTimestamp,
        }));

      const newPhoto: PhotoCheckIn = {
        id: `photo-me-${Date.now()}`,
        userId: 'me',
        userName,
        userAvatar,
        imageDataUrl: finalImage,
        caption: caption.trim() || `Check-in tại ${locationName}`,
        mood,
        locationName,
        coords: { lat: userLocation.lat, lng: userLocation.lng },
        timestamp: captureTimestamp,
        likes: 1,
        isLiked: true,
        reactions: ['❤️'],
      };

      onSavePhoto(newPhoto);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xl flex flex-col text-white animate-fadeIn">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 safe-top pb-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src="./logo.png"
            alt="Mapo"
            className="w-8 h-8 rounded-xl bg-white p-0.5 object-contain"
          />
          <div>
            <h2 className="text-sm font-extrabold leading-tight">Check-in Tức Thời</h2>
            <p className="text-[11px] text-sky-300 flex items-center gap-1 truncate max-w-[200px] sm:max-w-xs">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{locationName}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng trình chụp ảnh"
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 pb-6 mapo-scroll">
        <div className="max-w-md mx-auto space-y-4">
          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {!rawImageUrl ? (
            /* STEP 1: LIVE CAMERA VIEWFINDER OR UPLOAD */
            <div className="space-y-4">
              <div className="relative w-full aspect-[4/5] rounded-[28px] overflow-hidden bg-slate-900 border-2 border-white/15 shadow-2xl flex items-center justify-center">
                {cameraError ? (
                  <div className="p-6 text-center space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-sky-500/20 text-sky-300 flex items-center justify-center">
                      <ImagePlus className="w-8 h-8" />
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-5 py-3 rounded-2xl bg-mapo-primary hover:bg-mapo-primaryHover text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg shadow-sky-500/30"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>Chọn ảnh từ máy</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
                    />
                    {isCameraLoading && (
                      <div className="absolute inset-0 bg-slate-950/70 flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-8 h-8 text-mapo-primary animate-spin" />
                        <span className="text-xs font-semibold text-slate-300">Đang mở camera...</span>
                      </div>
                    )}
                    {/* Live GPS Overlay Preview on Viewfinder */}
                    <div className="absolute bottom-3 left-3 right-3 px-3 py-2 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/15 text-[11px] flex items-center justify-between">
                      <span className="truncate font-bold text-white">{locationName}</span>
                      <span className="shrink-0 text-sky-300 font-mono ml-2">
                        {formatCoordStamp(userLocation)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Camera Action Controls */}
              <div className="flex items-center justify-around pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold">Tải ảnh lên</span>
                </button>

                <button
                  type="button"
                  disabled={!!cameraError || isCameraLoading}
                  onClick={handleCaptureFrame}
                  aria-label="Chụp ảnh"
                  className="w-20 h-20 rounded-full bg-white p-1.5 shadow-xl shadow-sky-500/30 disabled:opacity-40 active:scale-95 transition-transform"
                >
                  <div className="w-full h-full rounded-full bg-mapo-primary border-4 border-slate-900 flex items-center justify-center">
                    <Camera className="w-7 h-7 text-white" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  className="flex flex-col items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold">Lật camera</span>
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: WATERMARK PREVIEW, MOOD & CAPTION EDITOR */
            <div className="space-y-4">
              {/* Watermarked Canvas Live Preview */}
              <div className="relative rounded-[28px] overflow-hidden bg-slate-900 border-2 border-sky-400/40 shadow-2xl">
                <img
                  src={watermarkedUrl || rawImageUrl}
                  alt="Xem trước ảnh có watermark Mapo"
                  className="w-full h-auto max-h-[52dvh] object-contain mx-auto bg-slate-950"
                />
                {isProcessing && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang đốt Watermark...
                  </div>
                )}

                {/* Aspect Ratio Toggle */}
                <div className="absolute top-3 right-3 flex bg-slate-900/80 backdrop-blur-md rounded-full p-0.5 border border-white/15">
                  <button
                    type="button"
                    onClick={() => setAspectRatio('portrait')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                      aspectRatio === 'portrait' ? 'bg-mapo-primary text-white' : 'text-slate-300'
                    }`}
                  >
                    4:5
                  </button>
                  <button
                    type="button"
                    onClick={() => setAspectRatio('square')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                      aspectRatio === 'square' ? 'bg-mapo-primary text-white' : 'text-slate-300'
                    }`}
                  >
                    1:1
                  </button>
                </div>
              </div>

              {/* Mood Selector */}
              <div>
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-mapo-accent" />
                  Chọn cảm xúc check-in
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MOOD_LIST.map((m) => {
                    const meta = MOOD_META[m];
                    const active = mood === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMood(m)}
                        className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-mapo-primary text-white border-sky-300 shadow-lg shadow-sky-500/25 scale-[1.02]'
                            : 'bg-white/8 text-slate-200 border-white/10 hover:bg-white/15'
                        }`}
                      >
                        {meta.badgeText}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Caption & Location Inputs */}
              <div className="space-y-2.5">
                <div className="relative">
                  <input
                    type="text"
                    maxLength={60}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Viết chú thích ngắn (tối đa 60 ký tự)..."
                    className="w-full h-12 pl-4 pr-14 rounded-2xl bg-white/10 border border-white/15 text-sm font-medium text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-mapo-primary"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">
                    {caption.length}/60
                  </span>
                </div>

                <div className="flex items-center gap-2 px-3.5 h-11 rounded-2xl bg-white/5 border border-white/10">
                  <MapPin className="w-4 h-4 text-mapo-primary shrink-0" />
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-slate-200 focus:outline-none"
                    placeholder="Tên địa điểm check-in"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-3 gap-2.5 pt-1 safe-bottom">
                <button
                  type="button"
                  onClick={() => {
                    setRawImageUrl(null);
                    setWatermarkedUrl(null);
                  }}
                  className="col-span-1 h-12 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chụp lại</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleConfirmPin}
                  className="col-span-2 h-12 rounded-2xl bg-gradient-to-r from-mapo-primary to-sky-500 hover:from-mapo-primaryHover hover:to-sky-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/35 disabled:opacity-60"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-5 h-5" />
                  )}
                  <span>Ghim ảnh lên bản đồ</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
