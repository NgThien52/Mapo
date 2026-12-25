import type { GeoPoint, PhotoCheckIn, PhotoMood } from '../types/mapo';

export const MOOD_META: Record<
  PhotoMood,
  { label: string; emoji: string; color: string; bgClass: string; badgeText: string }
> = {
  chill: {
    label: 'Chill',
    emoji: '☕',
    color: '#0EA5E9',
    bgClass: 'bg-sky-500',
    badgeText: 'Chill ☕',
  },
  scenic: {
    label: 'Cảnh đẹp',
    emoji: '🌄',
    color: '#F59E0B',
    bgClass: 'bg-amber-500',
    badgeText: 'Cảnh đẹp 🌄',
  },
  food: {
    label: 'Ẩm thực',
    emoji: '🍜',
    color: '#10B981',
    bgClass: 'bg-emerald-500',
    badgeText: 'Ẩm thực 🍜',
  },
  alert: {
    label: 'Cảnh báo',
    emoji: '⚠️',
    color: '#FF5A36',
    bgClass: 'bg-[#FF5A36]',
    badgeText: 'Cảnh báo ⚠️',
  },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 4 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trim()}...`;
}

export function formatCoordStamp(coords: GeoPoint): string {
  const latDir = coords.lat >= 0 ? 'N' : 'S';
  const lngDir = coords.lng >= 0 ? 'E' : 'W';
  return `${Math.abs(coords.lat).toFixed(4)}°${latDir}, ${Math.abs(coords.lng).toFixed(4)}°${lngDir}`;
}

export function formatDateTimeVN(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm} ${dd}/${mo}/${yyyy}`;
}

export interface ProcessPhotoOptions {
  sourceDataUrl: string;
  caption: string;
  mood: PhotoMood;
  locationName: string;
  coords: GeoPoint;
  aspectRatio?: 'square' | 'portrait';
  timestamp?: number;
}

/**
 * Clean single-pass watermark renderer (no duplicate text or overlapping coordinates).
 */
export async function renderWatermarkedImage(options: ProcessPhotoOptions): Promise<string> {
  const {
    sourceDataUrl,
    mood,
    locationName,
    coords,
    aspectRatio = 'portrait',
    timestamp = Date.now(),
  } = options;

  const width = 1080;
  const height = aspectRatio === 'square' ? 1080 : 1350;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể khởi tạo HTML5 Canvas');

  // 1. Clear canvas cleanly before drawing
  ctx.clearRect(0, 0, width, height);

  // 2. Draw centered object-cover source image
  const sourceImg = await loadImage(sourceDataUrl);
  drawCoverImage(ctx, sourceImg, 0, 0, width, height);

  // 3. Smooth dark gradient at bottom 22% of the image
  const gradHeight = Math.round(height * 0.22);
  const gradTop = height - gradHeight;
  const bottomGrad = ctx.createLinearGradient(0, gradTop, 0, height);
  bottomGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  bottomGrad.addColorStop(0.45, 'rgba(15, 23, 42, 0.58)');
  bottomGrad.addColorStop(1, 'rgba(15, 23, 42, 0.9)');
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, gradTop, width, gradHeight);

  // 4. Top-right mood badge
  const moodInfo = MOOD_META[mood];
  ctx.font = '700 30px "Be Vietnam Pro", system-ui, sans-serif';
  const badgeLabel = moodInfo.badgeText;
  const badgeW = ctx.measureText(badgeLabel).width + 48;
  const badgeH = 56;
  const badgeX = width - badgeW - 40;
  const badgeY = 40;

  ctx.save();
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 28);
  ctx.fillStyle = moodInfo.color;
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(badgeLabel, badgeX + 24, badgeY + badgeH / 2 + 1);

  // 5. Single clean watermark block at bottom
  const padX = 44;
  const line2Y = height - 46;
  const line1Y = height - 96;
  const maxTextW = width - padX * 2;

  // Line 1: Vector pin icon + Location name (single draw, auto-truncated with ...)
  ctx.save();
  const pinCx = padX + 16;
  const pinCy = line1Y - 12;
  ctx.beginPath();
  ctx.arc(pinCx, pinCy, 11, Math.PI, 0, false);
  ctx.lineTo(pinCx, pinCy + 19);
  ctx.closePath();
  ctx.fillStyle = '#FACC15';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pinCx, pinCy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.restore();

  ctx.font = '800 36px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'alphabetic';
  const safeLocation = truncateText(ctx, locationName || 'Việt Nam', maxTextW - 46);
  ctx.fillText(safeLocation, padX + 42, line1Y);

  // Line 2: GPS coords • Timestamp • Mapo
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
  const metaText = truncateText(
    ctx,
    `${formatCoordStamp(coords)}  •  ${formatDateTimeVN(timestamp)}  •  Mapo`,
    maxTextW
  );
  ctx.fillText(metaText, padX, line2Y);

  return canvas.toDataURL('image/jpeg', 0.88);
}

// Keep alias for backwards compatibility
export const processCheckInImage = renderWatermarkedImage;

/**
 * Extracts a crisp first-frame JPEG thumbnail and duration from a video DataURL/Blob URL.
 */
export async function extractVideoThumbnail(
  videoSrc: string
): Promise<{ thumbnailDataUrl: string; durationSeconds: number }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';

    let settled = false;
    const finish = (thumb: string, dur: number) => {
      if (settled) return;
      settled = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
      resolve({
        thumbnailDataUrl: thumb,
        durationSeconds: Math.min(10, Math.max(1, Math.round(dur || 3))),
      });
    };

    const captureFrame = () => {
      const vw = video.videoWidth || 720;
      const vh = video.videoHeight || 900;
      const canvas = document.createElement('canvas');
      canvas.width = 540;
      canvas.height = 675;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        finish('', video.duration);
        return;
      }

      const videoRatio = vw / Math.max(1, vh);
      const targetRatio = canvas.width / canvas.height;
      let sx = 0;
      let sy = 0;
      let sw = vw;
      let sh = vh;
      if (videoRatio > targetRatio) {
        sw = vh * targetRatio;
        sx = (vw - sw) / 2;
      } else {
        sh = vw / targetRatio;
        sy = (vh - sh) / 2;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      finish(canvas.toDataURL('image/jpeg', 0.82), video.duration);
    };

    video.onloadeddata = () => {
      try {
        if (video.duration && video.duration > 0.25) {
          video.currentTime = 0.15;
        } else {
          captureFrame();
        }
      } catch {
        captureFrame();
      }
    };

    video.onseeked = () => captureFrame();
    video.onerror = () => finish('', 3);

    window.setTimeout(() => {
      if (!settled) captureFrame();
    }, 2500);

    video.src = videoSrc;
    video.load();
  });
}

export interface ShareCardOptions {
  photos: PhotoCheckIn[];
  totalDistanceKm: number;
  userName: string;
}

export async function generateShareCard(options: ShareCardOptions): Promise<{
  dataUrl: string;
  blob: Blob;
}> {
  const { photos, totalDistanceKm, userName } = options;
  const width = 1080;
  const height = 1440;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể khởi tạo Canvas cho Share Card');

  ctx.clearRect(0, 0, width, height);

  // Rich atmospheric gradient background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(0.55, '#0C4A6E');
  bg.addColorStop(1, '#0F172A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const orb1 = ctx.createRadialGradient(160, 180, 20, 160, 180, 360);
  orb1.addColorStop(0, 'rgba(14, 165, 233, 0.35)');
  orb1.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(920, 1280, 20, 920, 1280, 380);
  orb2.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
  orb2.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);

  // Header brand bar
  const logoBoxX = 64;
  const logoBoxY = 58;
  ctx.save();
  drawRoundedRect(ctx, logoBoxX, logoBoxY, 84, 84, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();
  try {
    const logo = await loadImage('./logo.png');
    ctx.drawImage(logo, logoBoxX + 4, logoBoxY + 4, 76, 76);
  } catch {
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(logoBoxX, logoBoxY, 84, 84);
  }
  ctx.restore();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Mapo', 168, 102);

  ctx.fillStyle = '#7DD3FC';
  ctx.font = '600 24px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('NHẬT KÝ HÀNH TRÌNH DU LỊCH', 168, 134);

  const todayStr = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  ctx.save();
  drawRoundedRect(ctx, width - 270, 72, 206, 56, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(todayStr, width - 167, 108);
  ctx.textAlign = 'left';

  // Main Hero Photo Card
  const heroX = 64;
  const heroY = 180;
  const heroW = width - 128;
  const heroH = 660;
  const latestPhoto = photos[0];

  ctx.save();
  drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 36);
  ctx.fillStyle = '#1E293B';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 30;
  ctx.fill();
  ctx.clip();

  if (latestPhoto) {
    try {
      const heroImg = await loadImage(latestPhoto.imageDataUrl);
      drawCoverImage(ctx, heroImg, heroX, heroY, heroW, heroH);
    } catch {
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(heroX, heroY, heroW, heroH);
    }
  }

  const heroGrad = ctx.createLinearGradient(0, heroY + heroH - 220, 0, heroY + heroH);
  heroGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  heroGrad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
  ctx.fillStyle = heroGrad;
  ctx.fillRect(heroX, heroY + heroH - 220, heroW, 220);

  if (latestPhoto) {
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 24px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(
      `ĐIỂM CHECK-IN MỚI NHẤT  •  ${MOOD_META[latestPhoto.mood].badgeText}`,
      heroX + 36,
      heroY + heroH - 96
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, latestPhoto.locationName, heroW - 72), heroX + 36, heroY + heroH - 46);
  }
  ctx.restore();

  // Mini Stylized Map Radar & Check-in Trail Card
  const mapX = 64;
  const mapY = 876;
  const mapW = width - 128;
  const mapH = 220;

  ctx.save();
  drawRoundedRect(ctx, mapX, mapY, mapW, mapH, 28);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1.5;
  for (let gx = mapX + 40; gx < mapX + mapW; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, mapY);
    ctx.lineTo(gx, mapY + mapH);
    ctx.stroke();
  }
  for (let gy = mapY + 40; gy < mapY + mapH; gy += 55) {
    ctx.beginPath();
    ctx.moveTo(mapX, gy);
    ctx.lineTo(mapX + mapW, gy);
    ctx.stroke();
  }

  const points = photos.slice(0, 6);
  if (points.length > 0) {
    const lats = points.map((p) => p.coords.lat);
    const lngs = points.map((p) => p.coords.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(0.01, maxLat - minLat);
    const lngSpan = Math.max(0.01, maxLng - minLng);

    const plotted = points.map((p, idx) => {
      const nx = points.length === 1 ? 0.5 : (p.coords.lng - minLng) / lngSpan;
      const ny = points.length === 1 ? 0.5 : 1 - (p.coords.lat - minLat) / latSpan;
      return {
        x: mapX + 100 + nx * (mapW - 200),
        y: mapY + 55 + ny * (mapH - 110),
        isFirst: idx === 0,
      };
    });

    ctx.beginPath();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = '#0EA5E9';
    ctx.lineWidth = 5;
    plotted.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    plotted.forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.isFirst ? 14 : 9, 0, Math.PI * 2);
      ctx.fillStyle = pt.isFirst ? '#FACC15' : '#0EA5E9';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    });
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('BẢN ĐỒ TỌA ĐỘ HÀNH TRÌNH', mapX + 28, mapY + 38);
  if (latestPhoto) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(formatCoordStamp(latestPhoto.coords), mapX + mapW - 28, mapY + 38);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // Stats Row
  const statY = 1132;
  const statGap = 24;
  const statW = (width - 128 - statGap * 2) / 3;
  const statH = 165;
  const uniqueMoods = new Set(photos.map((p) => p.mood)).size;

  const statItems = [
    { label: 'QUÃNG ĐƯỜNG', value: `${totalDistanceKm.toFixed(1)} km`, color: '#38BDF8' },
    { label: 'ĐIỂM CHECK-IN', value: `${photos.length} nơi`, color: '#FACC15' },
    { label: 'TRẢI NGHIỆM', value: `${uniqueMoods} chủ đề`, color: '#FF5A36' },
  ];

  statItems.forEach((st, idx) => {
    const sx = 64 + idx * (statW + statGap);
    ctx.save();
    drawRoundedRect(ctx, sx, statY, statW, statH, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 20px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(st.label, sx + 26, statY + 52);

    ctx.fillStyle = st.color;
    ctx.font = '800 42px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(st.value, sx + 26, statY + 122);
  });

  // Footer
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.font = '600 26px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(`Hành trình của ${userName}`, 64, height - 64);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('mapo.app • #MapoCheckIn', width - 64, height - 64);
  ctx.textAlign = 'left';

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không xuất được Blob ảnh'))), 'image/png');
  });

  return { dataUrl, blob };
}
