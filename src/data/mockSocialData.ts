import type { FriendProfile, PhotoCheckIn, RoadAlert } from '../types/mapo';

/**
 * Generates an inline SVG travel postcard data URL as guaranteed visual fallback
 * and rich instant preview without external broken links.
 */
function makeIllustratedCard(
  title: string,
  subtitle: string,
  skyTop: string,
  skyBottom: string,
  accent: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="100%" stop-color="${skyBottom}"/>
      </linearGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(15,23,42,0)"/>
        <stop offset="100%" stop-color="rgba(15,23,42,0.88)"/>
      </linearGradient>
    </defs>
    <rect width="800" height="1000" fill="url(#sky)"/>
    <circle cx="620" cy="210" r="90" fill="${accent}" opacity="0.9"/>
    <path d="M0 640 Q180 490 380 590 T800 540 L800 1000 L0 1000 Z" fill="#0F172A" opacity="0.45"/>
    <path d="M0 730 Q220 620 460 700 T800 660 L800 1000 L0 1000 Z" fill="#0F172A" opacity="0.72"/>
    <rect y="640" width="800" height="360" fill="url(#fade)"/>
    <text x="48" y="885" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="38" font-weight="800">${title}</text>
    <text x="48" y="936" fill="#CBD5E1" font-family="system-ui, sans-serif" font-size="24" font-weight="600">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const FALLBACK_PHOTO_URLS = {
  saigonSunset: makeIllustratedCard(
    'Bến Bạch Đằng • Quận 1',
    '10.7736°N, 106.7068°E • Mapo Live',
    '#0284C7',
    '#FB923C',
    '#FACC15'
  ),
  dalatLake: makeIllustratedCard(
    'Hồ Xuân Hương • Đà Lạt',
    '11.9404°N, 108.4453°E • Mapo Live',
    '#0EA5E9',
    '#38BDF8',
    '#FEF08A'
  ),
  vungtauSea: makeIllustratedCard(
    'Hải Đăng Vũng Tàu',
    '10.3364°N, 107.0772°E • Mapo Live',
    '#0369A1',
    '#22D3EE',
    '#FACC15'
  ),
  thaodienCafe: makeIllustratedCard(
    'Thảo Điền • TP. Thủ Đức',
    '10.8038°N, 106.7336°E • Mapo Live',
    '#1E293B',
    '#0EA5E9',
    '#F59E0B'
  ),
  basonBridge: makeIllustratedCard(
    'Công viên Bờ sông Thủ Thiêm',
    '10.7805°N, 106.7115°E • Mapo Live',
    '#7C2D12',
    '#F97316',
    '#FACC15'
  ),
};

export const INITIAL_FRIENDS: FriendProfile[] = [
  {
    id: 'friend-minh-anh',
    name: 'Minh Anh',
    handle: '@minhanh.trips',
    avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=MinhAnh&backgroundColor=fde68a',
    statusText: 'Đang chill cà phê ven Hồ Xuân Hương ☕',
    batteryLevel: 84,
    isMoving: false,
    speedKmh: 0,
    coords: { lat: 11.9404, lng: 108.4453 },
    lastUpdated: '2 phút trước',
    latestPhotoId: 'photo-dalat-1',
  },
  {
    id: 'friend-khanh-linh',
    name: 'Khánh Linh',
    handle: '@klinh.wander',
    avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=KhanhLinh&backgroundColor=bae6fd',
    statusText: 'Săn hoàng hôn bờ sông Sài Gòn 🌅',
    batteryLevel: 72,
    isMoving: true,
    speedKmh: 28,
    coords: { lat: 10.7745, lng: 106.7068 },
    lastUpdated: 'Vừa xong',
    latestPhotoId: 'photo-hcm-1',
  },
  {
    id: 'friend-quoc-bao',
    name: 'Quốc Bảo',
    handle: '@baorider',
    avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=QuocBao&backgroundColor=c7d2fe',
    statusText: 'Đang vi vu Thảo Điền tìm quán ngon 🍜',
    batteryLevel: 91,
    isMoving: true,
    speedKmh: 38,
    coords: { lat: 10.8034, lng: 106.7331 },
    lastUpdated: '1 phút trước',
    latestPhotoId: 'photo-hcm-2',
  },
  {
    id: 'friend-gia-huy',
    name: 'Gia Huy',
    handle: '@huy.vungtau',
    avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=GiaHuy&backgroundColor=bbf7d0',
    statusText: 'Gió biển Bãi Sau mát rượi 🌊',
    batteryLevel: 49,
    isMoving: false,
    speedKmh: 0,
    coords: { lat: 10.3364, lng: 107.0772 },
    lastUpdated: '5 phút trước',
    latestPhotoId: 'photo-vungtau-1',
  },
  {
    id: 'friend-thao-vy',
    name: 'Thảo Vy',
    handle: '@vy.foodie',
    avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=ThaoVy&backgroundColor=fecdd3',
    statusText: 'Check-in Landmark 81 cực cháy ✨',
    batteryLevel: 63,
    isMoving: false,
    speedKmh: 0,
    coords: { lat: 10.7949, lng: 106.7218 },
    lastUpdated: '8 phút trước',
    latestPhotoId: 'photo-hcm-3',
  },
];

const now = Date.now();

export const INITIAL_PHOTOS: PhotoCheckIn[] = [
  {
    id: 'photo-hcm-1',
    userId: 'friend-khanh-linh',
    userName: 'Khánh Linh',
    userAvatar: INITIAL_FRIENDS[1].avatar,
    mediaType: 'image',
    imageDataUrl:
      'https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=900&q=80',
    caption: 'Sài Gòn lên đèn bên Bến Bạch Đằng siêu chill!',
    mood: 'scenic',
    locationName: 'Bến Bạch Đằng, Quận 1, TP.HCM',
    coords: { lat: 10.7736, lng: 106.7068 },
    timestamp: now - 1000 * 60 * 14,
    likes: 42,
    isLiked: false,
    reactions: ['❤️', '🔥', '😍'],
  },
  {
    id: 'photo-hcm-2',
    userId: 'friend-quoc-bao',
    userName: 'Quốc Bảo',
    userAvatar: INITIAL_FRIENDS[2].avatar,
    mediaType: 'image',
    imageDataUrl:
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
    caption: 'Góc cà phê nhiệt đới cực êm ở Thảo Điền ☕',
    mood: 'food',
    locationName: 'Đường Xuân Thủy, Thảo Điền, Thủ Đức',
    coords: { lat: 10.8038, lng: 106.7336 },
    timestamp: now - 1000 * 60 * 48,
    likes: 29,
    isLiked: true,
    reactions: ['😍', '🔥'],
  },
  {
    id: 'photo-hcm-3',
    userId: 'friend-thao-vy',
    userName: 'Thảo Vy',
    userAvatar: INITIAL_FRIENDS[4].avatar,
    mediaType: 'image',
    imageDataUrl:
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=900&q=80',
    caption: 'Đi dạo công viên Vinhomes ngắm toàn cảnh sông',
    mood: 'chill',
    locationName: 'Công viên Vinhomes Central Park, Bình Thạnh',
    coords: { lat: 10.7945, lng: 106.7224 },
    timestamp: now - 1000 * 60 * 95,
    likes: 56,
    isLiked: false,
    reactions: ['❤️', '😮'],
  },
  {
    id: 'photo-dalat-1',
    userId: 'friend-minh-anh',
    userName: 'Minh Anh',
    userAvatar: INITIAL_FRIENDS[0].avatar,
    mediaType: 'image',
    imageDataUrl:
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80',
    caption: 'Sương sớm Hồ Xuân Hương 16°C lạnh phê quá 🌲',
    mood: 'scenic',
    locationName: 'Hồ Xuân Hương, TP. Đà Lạt',
    coords: { lat: 11.9404, lng: 108.4453 },
    timestamp: now - 1000 * 60 * 180,
    likes: 88,
    isLiked: true,
    reactions: ['❤️', '😍', '🔥', '😮'],
  },
  {
    id: 'photo-vungtau-1',
    userId: 'friend-gia-huy',
    userName: 'Gia Huy',
    userAvatar: INITIAL_FRIENDS[3].avatar,
    mediaType: 'image',
    imageDataUrl:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
    caption: 'Đường lên Hải Đăng nắng vàng trong veo ☀️',
    mood: 'chill',
    locationName: 'Ngọn Hải Đăng, TP. Vũng Tàu',
    coords: { lat: 10.3364, lng: 107.0772 },
    timestamp: now - 1000 * 60 * 240,
    likes: 64,
    isLiked: false,
    reactions: ['❤️', '🔥'],
  },
];

export const INITIAL_ROAD_ALERTS: RoadAlert[] = [
  {
    id: 'alert-bason-scenic',
    type: 'scenic_spot',
    title: 'Góc ngắm hoàng hôn Cầu Ba Son',
    description: 'Phía trước 200m có góc ngắm hoàng hôn tuyệt đẹp hướng về trung tâm Quận 1.',
    coords: { lat: 10.7819, lng: 106.7101 },
  },
  {
    id: 'alert-le-duan-camera',
    type: 'camera',
    title: 'Camera phạt nguội ngã tư Tôn Đức Thắng',
    description: 'Khu vực có camera giám sát làn đường và tốc độ (giới hạn 50 km/h).',
    coords: { lat: 10.7812, lng: 106.7052 },
  },
  {
    id: 'alert-saigon-bridge-traffic',
    type: 'traffic',
    title: 'Lưu lượng xe đông gần Cầu Sài Gòn',
    description: 'Mật độ phương tiện tăng cao vào khung giờ tan tầm, nên giữ khoảng cách an toàn.',
    coords: { lat: 10.7988, lng: 106.7267 },
  },
  {
    id: 'alert-dalat-prenn',
    type: 'scenic_spot',
    title: 'Điểm săn mây Đồi thông Đà Lạt',
    description: 'Có bãi đỗ xe an toàn bên lề để dừng chân chụp ảnh toàn cảnh thung lũng.',
    coords: { lat: 11.9182, lng: 108.4485 },
  },
  {
    id: 'alert-vungtau-camera',
    type: 'camera',
    title: 'Camera tốc độ đường Hạ Long',
    description: 'Tuyến đường ven biển giới hạn 40 km/h, chú ý người đi bộ sang đường.',
    coords: { lat: 10.3315, lng: 107.0725 },
  },
];

export const DEMO_FRIEND_CHECKIN: PhotoCheckIn = {
  id: 'photo-demo-live',
  userId: 'friend-khanh-linh',
  userName: 'Khánh Linh',
  userAvatar: INITIAL_FRIENDS[1].avatar,
  mediaType: 'image',
  imageDataUrl: FALLBACK_PHOTO_URLS.basonBridge,
  caption: 'Hoàng hôn bên công viên bờ sông Thủ Thiêm đẹp xỉu! ✨',
  mood: 'scenic',
  locationName: 'Công viên Bờ sông Thủ Thiêm, TP. Thủ Đức',
  coords: { lat: 10.7825, lng: 106.7124 },
  timestamp: Date.now(),
  likes: 15,
  isLiked: false,
  reactions: ['🔥', '😍'],
};
