export function authError(error) {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '').toLowerCase();
  const status = error?.status;

  if (status === 429 || code.includes('rate_limit') || /rate limit|too many|security purposes|for security/.test(msg)) {
    return { kind: 'rate_limited', text: 'Bạn thao tác quá nhanh. Vui lòng đợi một lúc rồi thử lại.' };
  }
  if (code === 'user_already_exists' || /already registered|already been registered|already exists/.test(msg)) {
    return { kind: 'email_taken', text: 'Email này đã được đăng ký.' };
  }
  if (/database error saving new user|duplicate key|unique constraint/.test(msg)) {
    return { kind: 'duplicate', text: 'Email hoặc số điện thoại này có thể đã được đăng ký.' };
  }
  if (code === 'invalid_credentials' || /invalid login credentials/.test(msg)) {
    return { kind: 'invalid_credentials', text: 'Email hoặc mật khẩu không đúng.' };
  }
  if (code === 'email_not_confirmed' || /email not confirmed/.test(msg)) {
    return { kind: 'email_not_confirmed', text: 'Bạn chưa xác nhận email. Hãy kiểm tra hộp thư của bạn.' };
  }
  if (code === 'user_banned' || /banned/.test(msg)) {
    return { kind: 'banned', text: 'Tài khoản của bạn đang bị khóa. Vui lòng liên hệ quản trị viên.' };
  }
  if (/network|failed to fetch|fetch failed|timeout/.test(msg)) {
    return { kind: 'network', text: 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng.' };
  }
  return { kind: 'unknown', text: 'Đã xảy ra lỗi. Vui lòng thử lại.' };
}