import type { DemoScenarioId, FeatureGuideItem } from '../types/mapo';

export const DEMO_SCENARIO_LABELS: Record<DemoScenarioId, string> = {
  none: 'Không chạy mô phỏng',
  full_tour: 'Full Tour (Toàn bộ tính năng)',
  nav_scenic_drive: 'Đang mô phỏng chuyến đi',
  friend_radar_party: 'Radar bạn bè mẫu',
  locket_checkin_feed: 'Bộ kỷ niệm check-in mẫu',
  off_route_reroute: 'Kiểm thử lệch tuyến & tính lại đường',
};

export const FEATURE_GUIDE_ITEMS: FeatureGuideItem[] = [
  {
    id: 'guide-layers',
    badge: 'Bản đồ & Lớp phủ',
    title: 'Bản đồ Đa lớp & Giao thông Thời gian thực',
    summary:
      'Chuyển mượt giữa Bản đồ Mặc định (Sáng/Tối dịu mắt chuẩn Google Maps), Vệ tinh Retina sắc nét, Địa hình, lớp phủ Giao thông và Công cụ đo khoảng cách.',
    howToUseSteps: [
      'Bấm biểu tượng Lớp bản đồ ở góc phải thanh tìm kiếm.',
      'Chọn nền Mặc định, Vệ tinh hoặc Địa hình, rồi bật thêm Giao thông trực tiếp.',
      'Chọn "Đo lường khoảng cách" để chạm nhiều điểm liên tiếp trên bản đồ.',
    ],
    demoScenarioId: 'none',
    demoButtonLabel: 'Mở bảng Lớp bản đồ',
    accentColor: '#0EA5E9',
  },
  {
    id: 'guide-locket',
    badge: 'Check-in Locket',
    title: 'Check-in Ảnh & Video Ngắn Đóng Dấu Tọa Độ',
    summary:
      'Chụp ảnh hoặc quay video 10 giây, tự động đóng dấu tên đường, tọa độ GPS và thời gian thực rồi ghim thẳng lên bản đồ để lưu trữ offline.',
    howToUseSteps: [
      'Bấm nút Camera tròn màu xanh nổi bật ở giữa thanh đáy.',
      'Chọn chế độ Ảnh hoặc Video (10s), hoặc tải sẵn ảnh/video từ thiết bị.',
      'Chọn cảm xúc, viết chú thích ngắn rồi bấm "Ghim lên bản đồ".',
    ],
    demoScenarioId: 'none',
    demoButtonLabel: 'Mở Camera Check-in',
    accentColor: '#FF5A36',
  },
  {
    id: 'guide-friends',
    badge: 'Kết nối Bạn bè Thật',
    title: 'Radar Bạn Bè & Kết Nối Qua Mã Mời',
    summary:
      'Chia sẻ mã cá nhân MAPO-XXXX để kết bạn thật, xem vị trí trực tiếp, khoảng cách Haversine, chỉ đường tới bạn và bật/tắt quyền riêng tư bất cứ lúc nào.',
    howToUseSteps: [
      'Mở tab "Bạn bè" trên thanh đáy để xem mã MAPO-XXXX của riêng bạn.',
      'Bấm "Sao chép mã" hoặc "Chia sẻ lời mời" gửi cho hội bạn thân.',
      'Nhập mã của bạn bè vào ô Kết bạn để đồng bộ vị trí & check-in.',
    ],
    demoScenarioId: 'friend_radar_party',
    demoButtonLabel: 'Thử Radar bạn bè ảo',
    accentColor: '#10B981',
  },
  {
    id: 'guide-navigation',
    badge: 'Dẫn đường thông minh',
    title: 'Dẫn Đường Từng Chặng & Gợi Ý Cảnh Đẹp',
    summary:
      'Chỉ đường OSRM bám tim đường, đếm ngược từng mét tới ngã rẽ kèm dải "Sau đó", tự báo trước 200m khi sắp qua góc cảnh đẹp và tự ẩn khi đi qua.',
    howToUseSteps: [
      'Tìm điểm đến trên thanh tìm kiếm rồi bấm "Bắt đầu dẫn đường".',
      'Theo dõi mũi tên rẽ trắng, đồng hồ tốc độ và gợi ý cảnh đẹp dọc tuyến.',
      'Tự do zoom/kéo xem bản đồ rồi bấm nút "Về giữa" để khóa lại camera 3D.',
    ],
    demoScenarioId: 'nav_scenic_drive',
    demoButtonLabel: 'Chạy thử chuyến đi giả lập',
    accentColor: '#0EA5E9',
  },
  {
    id: 'guide-search',
    badge: 'Tìm kiếm & Định vị',
    title: 'Tìm Kiếm Địa Chỉ Thông Minh & Ghim Điểm Đến',
    summary:
      'Tìm nhanh địa danh, quán cà phê, tên đường tại Việt Nam kèm khoảng cách thực tế, tự động vẽ lộ trình OSRM chỉ với 1 chạm.',
    howToUseSteps: [
      'Gõ tên địa điểm hoặc đường phố vào thanh tìm kiếm nổi phía trên.',
      'Chọn gợi ý phù hợp để bản đồ tự động vẽ tuyến đường và ước tính thời gian.',
      'Bấm nút tâm ngắm góc dưới phải để bay tức thì về vị trí GPS của bạn.',
    ],
    demoScenarioId: 'none',
    demoButtonLabel: 'Thử tìm Landmark 81',
    accentColor: '#F59E0B',
  },
  {
    id: 'guide-timeline',
    badge: 'Nhật ký & Share Card',
    title: 'Nhật Ký Hành Trình & Thẻ Chia Sẻ Kỷ Niệm',
    summary:
      'Xem lại toàn bộ các điểm đã ghé qua theo dòng thời gian, thống kê tổng km và xuất ảnh poster Share Card sắc nét để đăng mạng xã hội.',
    howToUseSteps: [
      'Mở tab "Nhật ký" ở góc phải thanh đáy để xem dòng thời gian cá nhân.',
      'Bấm "Tạo thẻ kỷ niệm (Share Card)" để ghép ảnh, tọa độ và thống kê chuyến đi.',
      'Tải ảnh về máy hoặc chia sẻ trực tiếp qua nút Chia sẻ ngay.',
    ],
    demoScenarioId: 'locket_checkin_feed',
    demoButtonLabel: 'Xem Nhật ký mẫu',
    accentColor: '#8B5CF6',
  },
];
