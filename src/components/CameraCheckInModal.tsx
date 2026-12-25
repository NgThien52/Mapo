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
  Square,
  Video,
  X,
} from 'lucide-react';
import type { GeoPoint, PhotoCheckIn, PhotoMediaType, PhotoMood } from '../types/mapo';
import { reverseGeocode } from '../services/mapService';
import {
  extractVideoThumbnail,
  formatCoordStamp,
  formatDateTimeVN,
  MOOD_META,
  renderWatermarkedImage,
} from '../services/imageProcessor';

interface CameraCheckInModalProps {
  isOpen: boolean;
  userLocation: GeoPoint;
  userName: string;
  userAvatar: string;
  onClose: () => void;
  onSavePhoto: (photo: PhotoCheckIn) => void;
}

const MOOD_LIST: PhotoMood[] = ['chill', 'scenic', 'food', 'alert'];
const MAX_VIDEO_SECONDS = 10;

function pickSupportedVideoMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Không thể đọc dữ liệu video'));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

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
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [captureMode, setCaptureMode] = useState<PhotoMediaType>('image');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraLoading, setIsCameraLoading] = useState(false);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsedMs, setRecordElapsedMs] = useState(0);

  // Preview Media state
  const [previewMediaType, setPreviewMediaType] = useState<PhotoMediaType>('image');
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [watermarkedUrl, setWatermarkedUrl] = useState<string | null>(null);
  const [videoDataUrl, setVideoDataUrl] = useState<string | null>(null);
  const [videoThumbUrl, setVideoThumbUrl] = useState<string | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);

  const [caption, setCaption] = useState('');
  const [mood, setMood] = useState<PhotoMood>('chill');
  const [aspectRatio, setAspectRatio] = useState<'portrait' | 'square'>('portrait');
  const [locationName, setLocationName] = useState('Đang định vị địa chỉ...');
  const [captureTimestamp, setCaptureTimestamp] = useState<number>(Date.now());

  const hasCapturedMedia = previewMediaType === 'video' ? Boolean(videoDataUrl) : Boolean(rawImageUrl);

  const stopRecordingTimer = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopRecordingTimer();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordElapsedMs(0);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, [stopRecordingTimer]);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user', needAudio: boolean) => {
      stopCamera();
      setCameraError(null);
      setIsCameraLoading(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Trình duyệt chưa hỗ trợ Camera trực tiếp. Hãy chọn ảnh hoặc video từ thiết bị.'
        );
        setIsCameraLoading(false);
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 1280 },
            },
            audio: needAudio,
          });
        } catch {
          // Retry video-only if microphone permission is denied
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 1280 },
            },
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        setCameraError(
          'Không truy cập được Camera (chưa cấp quyền hoặc thiết bị không có webcam). Bạn có thể tải ảnh/video từ máy để test ngay!'
        );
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
      setVideoDataUrl(null);
      setVideoThumbUrl(null);
      setVideoDurationSec(0);
      setCaption('');
      setMood('chill');
      setCaptureMode('image');
      setPreviewMediaType('image');
      return;
    }

    setCaptureTimestamp(Date.now());
    let active = true;
    reverseGeocode(userLocation).then((name) => {
      if (active) setLocationName(name);
    });

    if (!hasCapturedMedia) {
      startCamera(facingMode, captureMode === 'video');
    }

    return () => {
      active = false;
      stopCamera();
    };
  }, [isOpen, facingMode, captureMode, hasCapturedMedia, startCamera, stopCamera, userLocation]);

  // Burn live single-pass Canvas watermark preview for static images
  useEffect(() => {
    if (previewMediaType !== 'image' || !rawImageUrl) {
      setWatermarkedUrl(null);
      return;
    }

    let cancelled = false;
    setIsProcessing(true);

    const timer = window.setTimeout(async () => {
      try {
        const out = await renderWatermarkedImage({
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
  }, [
    previewMediaType,
    rawImageUrl,
    caption,
    mood,
    locationName,
    userLocation,
    aspectRatio,
    captureTimestamp,
  ]);

  const handleCapturePhoto = () => {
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
    setPreviewMediaType('image');
    setRawImageUrl(canvas.toDataURL('image/jpeg', 0.92));
    stopCamera();
  };

  const stopVideoRecording = useCallback(() => {
    stopRecordingTimer();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    setIsRecording(false);
  }, [stopRecordingTimer]);

  const startVideoRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setCameraError('Trình duyệt không hỗ trợ ghi video MediaRecorder. Hãy chọn file video từ máy.');
      return;
    }

    recordedChunksRef.current = [];
    const mimeType = pickSupportedVideoMimeType();

    try {
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_400_000 })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopRecordingTimer();
        setIsRecording(false);
        const chunks = recordedChunksRef.current;
        if (chunks.length === 0) return;

        setIsProcessing(true);
        try {
          const finalType = mimeType || chunks[0].type || 'video/webm';
          const videoBlob = new Blob(chunks, { type: finalType });
          const dataUrl = await blobToDataUrl(videoBlob);
          const elapsedSec = Math.min(
            MAX_VIDEO_SECONDS,
            Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000))
          );

          const { thumbnailDataUrl, durationSeconds } = await extractVideoThumbnail(dataUrl);
          setCaptureTimestamp(Date.now());
          setPreviewMediaType('video');
          setVideoDataUrl(dataUrl);
          setVideoThumbUrl(thumbnailDataUrl);
          setVideoDurationSec(Math.min(MAX_VIDEO_SECONDS, durationSeconds || elapsedSec));
          stopCamera();
        } catch (err) {
          console.error('Lỗi xuất video check-in:', err);
        } finally {
          setIsProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setRecordElapsedMs(0);
      setIsRecording(true);
      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - recordStartRef.current;
        if (elapsed >= MAX_VIDEO_SECONDS * 1000) {
          setRecordElapsedMs(MAX_VIDEO_SECONDS * 1000);
          stopVideoRecording();
        } else {
          setRecordElapsedMs(elapsed);
        }
      }, 80);
    } catch {
      setCameraError('Không thể bắt đầu quay video trên thiết bị này. Hãy thử chọn file video có sẵn.');
    }
  }, [stopCamera, stopRecordingTimer, stopVideoRecording]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.type.startsWith('video/')) {
      setIsProcessing(true);
      try {
        const dataUrl = await blobToDataUrl(file);
        const { thumbnailDataUrl, durationSeconds } = await extractVideoThumbnail(dataUrl);
        setCaptureTimestamp(Date.now());
        setPreviewMediaType('video');
        setVideoDataUrl(dataUrl);
        setVideoThumbUrl(thumbnailDataUrl);
        setVideoDurationSec(Math.min(MAX_VIDEO_SECONDS, durationSeconds || 5));
        stopCamera();
      } catch (err) {
        console.error('Lỗi đọc file video:', err);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCaptureTimestamp(Date.now());
        setPreviewMediaType('image');
        setRawImageUrl(reader.result);
        stopCamera();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRetake = () => {
    setRawImageUrl(null);
    setWatermarkedUrl(null);
    setVideoDataUrl(null);
    setVideoThumbUrl(null);
    setVideoDurationSec(0);
    setRecordElapsedMs(0);
  };

  const handleConfirmPin = async () => {
    setIsProcessing(true);
    try {
      if (previewMediaType === 'video' && videoDataUrl) {
        const newVideoCheckIn: PhotoCheckIn = {
          id: `checkin-vid-${Date.now()}`,
          userId: 'current-user',
          userName,
          userAvatar,
          mediaType: 'video',
          imageDataUrl: videoThumbUrl || './logo.png',
          videoDataUrl,
          durationSeconds: Math.max(1, videoDurationSec || 3),
          caption: caption.trim() || `Video check-in tại ${locationName}`,
          mood,
          locationName,
          coords: { lat: userLocation.lat, lng: userLocation.lng },
          timestamp: captureTimestamp,
          likes: 1,
          isLiked: true,
          reactions: ['🔥'],
        };
        onSavePhoto(newVideoCheckIn);
        onClose();
        return;
      }

      if (!rawImageUrl) return;
      const finalImage =
        watermarkedUrl ||
        (await renderWatermarkedImage({
          sourceDataUrl: rawImageUrl,
          caption,
          mood,
          locationName,
          coords: userLocation,
          aspectRatio,
          timestamp: captureTimestamp,
        }));

      const newPhotoCheckIn: PhotoCheckIn = {
        id: `checkin-img-${Date.now()}`,
        userId: 'current-user',
        userName,
        userAvatar,
        mediaType: 'image',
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

      onSavePhoto(newPhotoCheckIn);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  const progressRatio = Math.min(1, recordElapsedMs / (MAX_VIDEO_SECONDS * 1000));
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);
  const elapsedSecondsDisplay = String(Math.floor(recordElapsedMs / 1000)).padStart(2, '0');
  const moodInfo = MOOD_META[mood];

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
            <h2 className="text-sm font-extrabold leading-tight">
              {captureMode === 'video' ? 'Quay Video Check-in' : 'Check-in Tức Thời'}
            </h2>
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
          {/* Hidden File Input supporting both Images & Videos */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {!hasCapturedMedia ? (
            /* STEP 1: LIVE CAMERA VIEWFINDER (PHOTO OR 10S VIDEO) */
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
                      <span>Chọn ảnh / video từ máy</span>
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
                        <span className="text-xs font-semibold text-slate-300">
                          Đang mở camera...
                        </span>
                      </div>
                    )}

                    {/* Recording Timer Pill */}
                    {isRecording && (
                      <div className="absolute top-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-mapo-alert text-white text-xs font-extrabold flex items-center gap-2 shadow-lg animate-pulse">
                        <span className="w-2.5 h-2.5 rounded-full bg-white" />
                        <span className="font-mono">
                          00:{elapsedSecondsDisplay} / 00:{MAX_VIDEO_SECONDS}
                        </span>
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

              {/* Photo / Video (10s) Mode Switcher */}
              <div className="flex justify-center">
                <div className="inline-flex items-center p-1 rounded-full bg-white/10 border border-white/15">
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => setCaptureMode('image')}
                    className={`px-4 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                      captureMode === 'image'
                        ? 'bg-mapo-primary text-white shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Ảnh</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => setCaptureMode('video')}
                    className={`px-4 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                      captureMode === 'video'
                        ? 'bg-mapo-alert text-white shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Video (10s)</span>
                  </button>
                </div>
              </div>

              {/* Camera Action Controls */}
              <div className="flex items-center justify-around pt-1">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-1.5 text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold">Tải lên</span>
                </button>

                {captureMode === 'image' ? (
                  <button
                    type="button"
                    disabled={!!cameraError || isCameraLoading}
                    onClick={handleCapturePhoto}
                    aria-label="Chụp ảnh"
                    className="w-20 h-20 rounded-full bg-white p-1.5 shadow-xl shadow-sky-500/30 disabled:opacity-40 active:scale-95 transition-transform"
                  >
                    <div className="w-full h-full rounded-full bg-mapo-primary border-4 border-slate-900 flex items-center justify-center">
                      <Camera className="w-7 h-7 text-white" />
                    </div>
                  </button>
                ) : (
                  /* Video Record Button with Circular SVG Progress Ring */
                  <button
                    type="button"
                    disabled={!!cameraError || isCameraLoading}
                    onClick={() => (isRecording ? stopVideoRecording() : startVideoRecording())}
                    aria-label={isRecording ? 'Dừng quay video' : 'Bắt đầu quay video 10 giây'}
                    className="relative w-[86px] h-[86px] flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform"
                  >
                    <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 86 86">
                      <circle
                        cx="43"
                        cy="43"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="5"
                      />
                      <circle
                        cx="43"
                        cy="43"
                        r={ringRadius}
                        fill="none"
                        stroke="#FF5A36"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                      />
                    </svg>
                    <div
                      className={`w-16 h-16 rounded-full flex items-center justify-center shadow-xl transition-all ${
                        isRecording
                          ? 'bg-mapo-alert/25 border-2 border-mapo-alert'
                          : 'bg-mapo-alert shadow-orange-500/40'
                      }`}
                    >
                      {isRecording ? (
                        <Square className="w-6 h-6 text-mapo-alert fill-current rounded-sm" />
                      ) : (
                        <Video className="w-7 h-7 text-white" />
                      )}
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() =>
                    setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                  }
                  className="flex flex-col items-center gap-1.5 text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold">Lật camera</span>
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: PREVIEW (WATERMARKED PHOTO OR LOOPING VIDEO) + MOOD & CAPTION */
            <div className="space-y-4">
              {previewMediaType === 'video' && videoDataUrl ? (
                <div className="relative rounded-[28px] overflow-hidden bg-slate-900 border-2 border-orange-400/50 shadow-2xl aspect-[4/5] max-h-[52dvh] mx-auto">
                  <video
                    src={videoDataUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />

                  {/* Top-left Video Duration Badge */}
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-mapo-alert text-white text-[11px] font-extrabold flex items-center gap-1 shadow">
                    <Video className="w-3 h-3" />
                    <span>{videoDurationSec}s</span>
                  </div>

                  {/* Top-right Mood Badge */}
                  <div
                    className="absolute top-3 right-3 px-3 py-1 rounded-full text-white text-xs font-extrabold shadow"
                    style={{ backgroundColor: moodInfo.color }}
                  >
                    {moodInfo.badgeText}
                  </div>

                  {/* Clean Synced Bottom Watermark Overlay */}
                  <div className="absolute inset-x-0 bottom-0 pt-10 pb-3.5 px-4 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent">
                    <p className="text-sm font-extrabold text-white flex items-center gap-1.5 truncate">
                      <MapPin className="w-4 h-4 text-mapo-accent shrink-0" />
                      <span className="truncate">{locationName}</span>
                    </p>
                    <p className="text-[11px] text-slate-200 font-medium mt-0.5 truncate">
                      {formatCoordStamp(userLocation)} • {formatDateTimeVN(captureTimestamp)} • Mapo
                    </p>
                  </div>
                </div>
              ) : (
                <div className="relative rounded-[28px] overflow-hidden bg-slate-900 border-2 border-sky-400/40 shadow-2xl">
                  <img
                    src={watermarkedUrl || rawImageUrl || ''}
                    alt="Xem trước ảnh có watermark Mapo"
                    className="w-full h-auto max-h-[52dvh] object-contain mx-auto bg-slate-950"
                  />
                  {isProcessing && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang tạo Watermark...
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
              )}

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
                  onClick={handleRetake}
                  className="col-span-1 h-12 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{previewMediaType === 'video' ? 'Quay lại' : 'Chụp lại'}</span>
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
                  <span>
                    {previewMediaType === 'video'
                      ? 'Ghim video lên bản đồ'
                      : 'Ghim ảnh lên bản đồ'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
