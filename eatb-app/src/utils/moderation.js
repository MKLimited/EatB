export const REPORT_REASONS = [
  { key: 'spam', label: 'Spam hoặc quảng cáo' },
  { key: 'harassment', label: 'Quấy rối hoặc xúc phạm' },
  { key: 'sensitive', label: 'Nội dung nhạy cảm' },
  { key: 'misinformation', label: 'Thông tin sai lệch' },
  { key: 'other', label: 'Lý do khác' },
];
export const REPORT_REASON_LABELS = Object.fromEntries(REPORT_REASONS.map((r) => [r.key, r.label]));

export const MUTE_DURATIONS = [
  { label: '1 ngày', hours: 24 },
  { label: '7 ngày', hours: 24 * 7 },
  { label: '30 ngày', hours: 24 * 30 },
  { label: 'Vĩnh viễn', hours: 0 },
];

export const AUDIT_ACTION_LABELS = {
  'role.grant': 'Cấp vai trò',
  'role.revoke': 'Thu hồi vai trò',
  'post.hide': 'Ẩn bài viết',
  'post.restore': 'Khôi phục bài viết',
  'report.dismiss': 'Bỏ qua báo cáo',
  'report.resolve': 'Xử lý báo cáo',
  'user.warn': 'Cảnh cáo người dùng',
  'user.mute': 'Cấm đăng bài',
  'user.unmute': 'Bỏ cấm đăng bài',
  'user.ban': 'Khóa tài khoản',
  'user.unban': 'Mở khóa tài khoản',
  'user.revoke_sessions': 'Buộc đăng xuất',
  'food.create': 'Thêm món ăn',
  'food.update': 'Sửa món ăn',
  'food.hide': 'Ẩn món ăn',
  'food.show': 'Hiện lại món ăn',
  'workout.create': 'Thêm bài tập',
  'workout.update': 'Sửa bài tập',
  'workout.hide': 'Ẩn bài tập',
  'workout.show': 'Hiện lại bài tập',
};

export const MODERATION_ACTION_LABELS = {
  warn: 'Cảnh cáo', hide: 'Ẩn bài viết', restore: 'Khôi phục bài viết', mute: 'Cấm đăng bài', unmute: 'Bỏ cấm đăng bài',
};

export const ROLE_CHOICES = [
  { label: 'Quản trị viên', value: 'admin' },
  { label: 'Kiểm duyệt viên', value: 'moderator' },
  { label: 'Biên tập nội dung', value: 'editor' },
  { label: 'Thu hồi vai trò', value: 'none' },
];

export const BAN_DURATIONS = [
  { label: '1 ngày', hours: 24 },
  { label: '7 ngày', hours: 24 * 7 },
  { label: '30 ngày', hours: 24 * 30 },
  { label: 'Vĩnh viễn', hours: 0 },
];

export const RESOLUTION_LABELS = {
  hidden: 'Đã ẩn bài',
  warned: 'Đã cảnh cáo',
  dismissed: 'Đã bỏ qua',
};

export function noticeText(n) {
  const reason = n.reason ? `\nLý do: ${n.reason}` : '';
  switch (n.action) {
    case 'warn': return `⚠️ Bạn nhận một cảnh cáo vì vi phạm quy định cộng đồng.${reason}`;
    case 'hide': return `🚫 Một bài viết của bạn đã bị ẩn.${reason}`;
    case 'restore': return `✅ Một bài viết của bạn đã được khôi phục.${reason}`;
    case 'mute': return `🔇 Bạn bị tạm cấm đăng bài.${reason}`;
    case 'unmute': return `🔊 Bạn đã được phép đăng bài trở lại.${reason}`;
    default: return n.reason || '';
  }
}

export function rpcErrorMessage(error) {
  const msg = String(error?.message || '');
  if (/invalid_reason/.test(msg)) return 'Lý do cần từ 3 đến 300 ký tự.';
  if (/invalid_duration/.test(msg)) return 'Thời hạn cấm không hợp lệ.';
  if (/invalid_name/.test(msg)) return 'Tên cần từ 2 đến 200 ký tự.';
  if (/invalid_category/.test(msg)) return 'Danh mục không hợp lệ.';
  if (/invalid_calories/.test(msg)) return 'Calo phải lớn hơn 0 và tối đa 5000.';
  if (/invalid_macros/.test(msg)) return 'Đạm, tinh bột và chất béo phải từ 0 đến 1000 g.';
  if (/invalid_url/.test(msg)) return 'Link công thức phải bắt đầu bằng http:// hoặc https://.';
  if (/invalid_ingredients/.test(msg)) return 'Danh sách nguyên liệu quá dài (tối đa 5000 ký tự).';
  if (/invalid_met/.test(msg)) return 'MET phải từ 1 đến 20.';
  if (/invalid_muscle/.test(msg)) return 'Nhóm cơ không hợp lệ.';
  if (/invalid_difficulty/.test(msg)) return 'Độ khó không hợp lệ.';
  if (/duplicate_title/.test(msg)) return 'Đã có bài tập trùng tên này.';
  if (/missing_required/.test(msg)) return 'Vui lòng điền đủ các ô bắt buộc.';
  if (/invalid_data/.test(msg)) return 'Dữ liệu không hợp lệ.';
  if (/cannot_ban_admin/.test(msg)) return 'Không thể khóa tài khoản quản trị viên. Hãy hạ vai trò của họ trước.';
  if (/last_admin/.test(msg)) return 'Hệ thống phải luôn còn ít nhất một quản trị viên.';
  if (/invalid_role/.test(msg)) return 'Vai trò không hợp lệ.';
  if (/cannot_moderate_staff/.test(msg)) return 'Bạn không thể tác động lên bài viết hoặc tài khoản của nhân viên khác.';
  if (/cannot_moderate_self/.test(msg)) return 'Bạn không thể tự xử lý bài viết hoặc tài khoản của chính mình.';
  if (/not_found/.test(msg) || error?.code === 'P0002') return 'Bài viết hoặc người dùng không còn tồn tại.';
  if (/forbidden/.test(msg) || error?.code === '42501') return 'Bạn không có quyền thực hiện thao tác này.';
  return 'Không thể thực hiện lúc này. Vui lòng thử lại.';
}

export const formatDateTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const timeAgo = (iso) => {
  const time = new Date(iso).getTime();
  if (!time) return '';
  const minutes = Math.floor(Math.max(0, Date.now() - time) / 60000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(time).toLocaleDateString('vi-VN');
};