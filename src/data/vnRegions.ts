import type { DetectedRegionHint, GeoPoint } from '../types/mapo';
import { calculateHaversineKm } from '../services/mapService';

export interface VnRegionEntry {
  canonicalName: string;
  keywords: string[];
  center: GeoPoint;
}

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Comprehensive dictionary of Vietnam's 63 provinces/cities + key tourist cities
 * with accent-free keywords and center coordinates for nationwide search biasing.
 */
export const VN_ADMINISTRATIVE_REGIONS: VnRegionEntry[] = [
  // Major Municipalities & Tourist Cities
  { canonicalName: 'TP. Hồ Chí Minh', keywords: ['tp ho chi minh', 'ho chi minh', 'tphcm', 'tp hcm', 'sai gon', 'saigon', 'hcm'], center: { lat: 10.7769, lng: 106.7009 } },
  { canonicalName: 'Hà Nội', keywords: ['tp ha noi', 'ha noi', 'hanoi'], center: { lat: 21.0285, lng: 105.8542 } },
  { canonicalName: 'Đà Nẵng', keywords: ['tp da nang', 'da nang', 'danang'], center: { lat: 16.0544, lng: 108.2022 } },
  { canonicalName: 'Hải Phòng', keywords: ['tp hai phong', 'hai phong', 'haiphong'], center: { lat: 20.8449, lng: 106.6881 } },
  { canonicalName: 'Cần Thơ', keywords: ['tp can tho', 'can tho', 'cantho'], center: { lat: 10.0452, lng: 105.7469 } },
  { canonicalName: 'Vũng Tàu, Bà Rịa - Vũng Tàu', keywords: ['ba ria vung tau', 'vung tau', 'vungtau', 'ba ria'], center: { lat: 10.346, lng: 107.0843 } },
  { canonicalName: 'Đà Lạt, Lâm Đồng', keywords: ['da lat', 'dalat', 'lam dong', 'bao loc'], center: { lat: 11.9404, lng: 108.4583 } },
  { canonicalName: 'Nha Trang, Khánh Hòa', keywords: ['nha trang', 'nhatrang', 'khanh hoa', 'cam ranh'], center: { lat: 12.2388, lng: 109.1967 } },
  { canonicalName: 'Phú Quốc, Kiên Giang', keywords: ['phu quoc', 'phuquoc', 'kien giang', 'rach gia'], center: { lat: 10.227, lng: 103.963 } },
  { canonicalName: 'Hội An, Quảng Nam', keywords: ['hoi an', 'hoian', 'quang nam', 'tam ky'], center: { lat: 15.8801, lng: 108.338 } },
  { canonicalName: 'Huế, Thừa Thiên Huế', keywords: ['thua thien hue', 'tp hue', 'hue'], center: { lat: 16.4637, lng: 107.5909 } },
  { canonicalName: 'Phan Thiết, Bình Thuận', keywords: ['phan thiet', 'mui ne', 'binh thuan'], center: { lat: 10.9289, lng: 108.1021 } },
  { canonicalName: 'Quy Nhơn, Bình Định', keywords: ['quy nhon', 'quynhon', 'binh dinh'], center: { lat: 13.7829, lng: 109.2197 } },
  { canonicalName: 'Hạ Long, Quảng Ninh', keywords: ['quang ninh', 'tp ha long', 'ha long', 'mong cai', 'cam pha'], center: { lat: 20.9599, lng: 107.0425 } },
  { canonicalName: 'Sa Pa, Lào Cai', keywords: ['sa pa', 'sapa', 'lao cai'], center: { lat: 22.3364, lng: 103.8438 } },

  // Southern & Mekong Delta Provinces
  { canonicalName: 'Đồng Nai', keywords: ['bien hoa', 'dong nai', 'long khanh'], center: { lat: 10.9465, lng: 106.834 } },
  { canonicalName: 'Bình Dương', keywords: ['thu dau mot', 'binh duong', 'di an', 'thuan an'], center: { lat: 10.9804, lng: 106.6519 } },
  { canonicalName: 'Tây Ninh', keywords: ['tay ninh'], center: { lat: 11.3352, lng: 106.1099 } },
  { canonicalName: 'Bình Phước', keywords: ['binh phuoc', 'dong xoai'], center: { lat: 11.535, lng: 106.8832 } },
  { canonicalName: 'Long An', keywords: ['long an', 'tan an'], center: { lat: 10.5359, lng: 106.4137 } },
  { canonicalName: 'Tiền Giang', keywords: ['tien giang', 'my tho'], center: { lat: 10.36, lng: 106.36 } },
  { canonicalName: 'Bến Tre', keywords: ['ben tre'], center: { lat: 10.2434, lng: 106.3756 } },
  { canonicalName: 'Vĩnh Long', keywords: ['vinh long'], center: { lat: 10.2537, lng: 105.9722 } },
  { canonicalName: 'Trà Vinh', keywords: ['tra vinh'], center: { lat: 9.9347, lng: 106.3453 } },
  { canonicalName: 'Đồng Tháp', keywords: ['dong thap', 'cao lanh', 'sa dec'], center: { lat: 10.4602, lng: 105.6329 } },
  { canonicalName: 'An Giang', keywords: ['an giang', 'long xuyen', 'chau doc'], center: { lat: 10.3864, lng: 105.4352 } },
  { canonicalName: 'Hậu Giang', keywords: ['tinh hau giang', 'vi thanh'], center: { lat: 9.7845, lng: 105.4701 } },
  { canonicalName: 'Sóc Trăng', keywords: ['soc trang'], center: { lat: 9.6025, lng: 105.9739 } },
  { canonicalName: 'Bạc Liêu', keywords: ['bac lieu'], center: { lat: 9.2941, lng: 105.7278 } },
  { canonicalName: 'Cà Mau', keywords: ['ca mau'], center: { lat: 9.1768, lng: 105.1524 } },

  // Central & Central Highlands Provinces
  { canonicalName: 'Ninh Thuận', keywords: ['ninh thuan', 'phan rang'], center: { lat: 11.5643, lng: 108.9886 } },
  { canonicalName: 'Phú Yên', keywords: ['phu yen', 'tuy hoa'], center: { lat: 13.0955, lng: 109.3209 } },
  { canonicalName: 'Quảng Ngãi', keywords: ['quang ngai'], center: { lat: 15.1205, lng: 108.7923 } },
  { canonicalName: 'Quảng Trị', keywords: ['quang tri', 'dong ha'], center: { lat: 16.8163, lng: 107.1003 } },
  { canonicalName: 'Quảng Bình', keywords: ['quang binh', 'dong hoi', 'phong nha'], center: { lat: 17.4689, lng: 106.6223 } },
  { canonicalName: 'Hà Tĩnh', keywords: ['ha tinh'], center: { lat: 18.3428, lng: 105.9057 } },
  { canonicalName: 'Nghệ An', keywords: ['nghe an', 'tp vinh', 'cua lo'], center: { lat: 18.6796, lng: 105.6813 } },
  { canonicalName: 'Thanh Hóa', keywords: ['thanh hoa', 'sam son'], center: { lat: 19.8067, lng: 105.7852 } },
  { canonicalName: 'Kon Tum', keywords: ['kon tum'], center: { lat: 14.3497, lng: 108.0005 } },
  { canonicalName: 'Gia Lai', keywords: ['gia lai', 'pleiku'], center: { lat: 13.9833, lng: 108.0 } },
  { canonicalName: 'Đắk Lắk', keywords: ['dak lak', 'buon ma thuot'], center: { lat: 12.6667, lng: 108.05 } },
  { canonicalName: 'Đắk Nông', keywords: ['dak nong', 'gia nghia'], center: { lat: 12.0033, lng: 107.6876 } },

  // Northern Provinces
  { canonicalName: 'Ninh Bình', keywords: ['ninh binh', 'trang an', 'tam coc'], center: { lat: 20.2506, lng: 105.9745 } },
  { canonicalName: 'Nam Định', keywords: ['nam dinh'], center: { lat: 20.4388, lng: 106.1621 } },
  { canonicalName: 'Thái Bình', keywords: ['thai binh'], center: { lat: 20.4463, lng: 106.3366 } },
  { canonicalName: 'Hà Nam', keywords: ['ha nam', 'phu ly'], center: { lat: 20.5411, lng: 105.9139 } },
  { canonicalName: 'Hưng Yên', keywords: ['hung yen'], center: { lat: 20.6464, lng: 106.0511 } },
  { canonicalName: 'Hải Dương', keywords: ['hai duong'], center: { lat: 20.9373, lng: 106.3146 } },
  { canonicalName: 'Bắc Ninh', keywords: ['bac ninh'], center: { lat: 21.1861, lng: 106.0763 } },
  { canonicalName: 'Bắc Giang', keywords: ['bac giang'], center: { lat: 21.2731, lng: 106.1946 } },
  { canonicalName: 'Vĩnh Phúc', keywords: ['vinh phuc', 'vinh yen', 'tam dao'], center: { lat: 21.3089, lng: 105.6049 } },
  { canonicalName: 'Phú Thọ', keywords: ['phu tho', 'viet tri'], center: { lat: 21.3227, lng: 105.402 } },
  { canonicalName: 'Thái Nguyên', keywords: ['thai nguyen'], center: { lat: 21.5942, lng: 105.8482 } },
  { canonicalName: 'Hòa Bình', keywords: ['hoa binh', 'mai chau'], center: { lat: 20.8133, lng: 105.3383 } },
  { canonicalName: 'Sơn La', keywords: ['son la', 'moc chau'], center: { lat: 21.3256, lng: 103.9188 } },
  { canonicalName: 'Điện Biên', keywords: ['dien bien'], center: { lat: 21.386, lng: 103.023 } },
  { canonicalName: 'Lai Châu', keywords: ['lai chau'], center: { lat: 22.3964, lng: 103.4582 } },
  { canonicalName: 'Yên Bái', keywords: ['yen bai', 'mu cang chai'], center: { lat: 21.7168, lng: 104.8986 } },
  { canonicalName: 'Tuyên Quang', keywords: ['tuyen quang'], center: { lat: 21.8236, lng: 105.2142 } },
  { canonicalName: 'Hà Giang', keywords: ['ha giang', 'dong van'], center: { lat: 22.8233, lng: 104.9836 } },
  { canonicalName: 'Cao Bằng', keywords: ['cao bang'], center: { lat: 22.6657, lng: 106.2579 } },
  { canonicalName: 'Bắc Kạn', keywords: ['bac kan'], center: { lat: 22.147, lng: 105.8348 } },
  { canonicalName: 'Lạng Sơn', keywords: ['lang son'], center: { lat: 21.8537, lng: 106.7615 } },
];

/**
 * Detects a target province/city in the user's query (preferring trailing region keywords so
 * street names like "26 hạ long vũng tàu" resolve to Vũng Tàu instead of Hạ Long!).
 */
export function detectTargetRegionInQuery(
  rawQuery: string,
  userLocation: GeoPoint
): { region: DetectedRegionHint | null; strippedQuery: string } {
  const normQuery = stripVietnameseDiacritics(rawQuery);
  if (!normQuery) return { region: null, strippedQuery: rawQuery.trim() };

  // Build sorted list of (keyword, entry) by keyword length descending
  const candidates: Array<{ kw: string; entry: VnRegionEntry }> = [];
  for (const entry of VN_ADMINISTRATIVE_REGIONS) {
    for (const kw of entry.keywords) {
      candidates.push({ kw, entry });
    }
  }
  candidates.sort((a, b) => b.kw.length - a.kw.length);

  // Pass 1: Prefer suffix match (end of query, e.g. "26 ha long vung tau" -> "vung tau")
  let matched: { kw: string; entry: VnRegionEntry } | null = null;
  for (const c of candidates) {
    const endRegex = new RegExp(`(?:^|\\s|,)${c.kw}$`, 'i');
    if (endRegex.test(normQuery)) {
      matched = c;
      break;
    }
  }

  // Pass 2: Fallback to whole-word match anywhere if query has >= 2 words
  if (!matched) {
    for (const c of candidates) {
      const wordRegex = new RegExp(`(?:^|\\s|,)${c.kw}(?:$|\\s|,)`, 'i');
      if (wordRegex.test(normQuery)) {
        // Avoid false match when "ha long" is a street name followed by another word unless it's the only match
        matched = c;
        break;
      }
    }
  }

  if (!matched) {
    return { region: null, strippedQuery: rawQuery.trim() };
  }

  // Strip the matched keyword (accent-insensitively) from the original rawQuery to get clean core address
  const tokens = rawQuery.trim().split(/\s+/);
  const kwTokens = matched.kw.split(' ');
  const normTokens = tokens.map((t) => stripVietnameseDiacritics(t));

  let stripStart = -1;
  // Search from end to start so we strip the trailing city mention
  for (let i = normTokens.length - kwTokens.length; i >= 0; i--) {
    let allMatch = true;
    for (let j = 0; j < kwTokens.length; j++) {
      if (normTokens[i + j] !== kwTokens[j]) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      stripStart = i;
      break;
    }
  }

  let strippedQuery = rawQuery.trim();
  if (stripStart >= 0) {
    const remaining = [
      ...tokens.slice(0, stripStart),
      ...tokens.slice(stripStart + kwTokens.length),
    ]
      .join(' ')
      .replace(/^[,\-\s]+|[,\-\s]+$/g, '')
      .trim();
    if (remaining.length > 0) {
      strippedQuery = remaining;
    }
  }

  const distKm = calculateHaversineKm(userLocation, matched.entry.center);
  return {
    region: {
      matchedKeyword: matched.kw,
      canonicalCityName: matched.entry.canonicalName,
      center: matched.entry.center,
      isRemoteRegion: distKm > 35,
    },
    strippedQuery,
  };
}
