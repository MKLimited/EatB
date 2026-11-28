import React, { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../screens/supabase';
import ReasonModal from './ReasonModal';
import { MUTE_DURATIONS, BAN_DURATIONS, ROLE_CHOICES, rpcErrorMessage } from '../utils/moderation';

const ACTIONS = {
  hide: {
    title: 'Ẩn bài viết', confirmLabel: 'Ẩn bài', destructive: true, required: true,
    subtitle: 'Lý do này sẽ được gửi tới tác giả. Bài viết chỉ bị ẩn, không bị xóa nên có thể khôi phục.',
    placeholder: 'Lý do ẩn bài (VD: quảng cáo, vi phạm quy định cộng đồng)',
    success: 'Đã ẩn bài viết.',
  },
  restore: {
    title: 'Khôi phục bài viết', confirmLabel: 'Khôi phục', destructive: false, required: true,
    subtitle: 'Bài viết sẽ hiện lại với mọi người.',
    placeholder: 'Lý do khôi phục (VD: đã xem lại, không vi phạm)',
    success: 'Đã khôi phục bài viết.',
  },
  warn: {
    title: 'Cảnh cáo tác giả', confirmLabel: 'Gửi cảnh cáo', destructive: false, required: true,
    subtitle: 'Tác giả sẽ nhận cảnh cáo kèm lý do này. Bài viết vẫn được giữ nguyên.',
    placeholder: 'Nội dung cảnh cáo',
    success: 'Đã gửi cảnh cáo.',
  },
  dismiss: {
    title: 'Bỏ qua báo cáo', confirmLabel: 'Bỏ qua', destructive: false, required: false,
    subtitle: 'Bài viết không vi phạm. Các báo cáo đang chờ sẽ được đóng lại.',
    placeholder: 'Ghi chú (không bắt buộc)',
    success: 'Đã bỏ qua báo cáo.',
  },
  mute: {
    title: 'Cấm đăng bài', confirmLabel: 'Cấm đăng bài', destructive: true, required: true,
    subtitle: 'Người dùng không thể đăng bài mới trong thời gian cấm. Họ nhận thông báo kèm lý do này.',
    placeholder: 'Lý do cấm đăng bài', durations: MUTE_DURATIONS,
    success: 'Đã cấm đăng bài.',
  },
  ban: {
    title: 'Khóa tài khoản', confirmLabel: 'Khóa tài khoản', destructive: true, required: true,
    subtitle: 'Người dùng bị đăng xuất khỏi mọi thiết bị và không thể đăng nhập trong thời gian khóa. Phiên đang mở có thể còn dùng tối đa khoảng 1 giờ.',
    placeholder: 'Lý do khóa tài khoản (được lưu trong nhật ký)', durations: BAN_DURATIONS,
    success: 'Đã khóa tài khoản.',
  },
  unban: {
    title: 'Mở khóa tài khoản', confirmLabel: 'Mở khóa', destructive: false, required: true,
    subtitle: 'Người dùng có thể đăng nhập trở lại.',
    placeholder: 'Lý do mở khóa',
    success: 'Đã mở khóa tài khoản.',
  },
  revoke: {
    title: 'Buộc đăng xuất', confirmLabel: 'Đăng xuất mọi thiết bị', destructive: true, required: true,
    subtitle: 'Mọi phiên đăng nhập của người dùng bị hủy. Họ vẫn có thể đăng nhập lại bằng mật khẩu.',
    placeholder: 'Lý do (VD: nghi ngờ bị lộ tài khoản)',
    success: 'Đã buộc đăng xuất.',
  },
  setrole: {
    title: 'Cấp / đổi vai trò', confirmLabel: 'Lưu vai trò', destructive: false, required: true,
    subtitle: 'Vai trò mới có hiệu lực ngay khi người dùng mở lại menu. Mọi thay đổi được ghi vào nhật ký.',
    placeholder: 'Lý do thay đổi vai trò',
    success: 'Đã cập nhật vai trò.',
  },
  food_hide: {
    title: 'Ẩn món ăn', confirmLabel: 'Ẩn món', destructive: true, required: true,
    subtitle: 'Món sẽ không còn được trợ lý AI gợi ý. Nhật ký ăn uống cũ của người dùng vẫn giữ nguyên và bạn có thể hiện lại bất cứ lúc nào.',
    placeholder: 'Lý do ẩn (VD: công thức sai, trùng lặp)',
    success: 'Đã ẩn món ăn.',
  },
  food_show: {
    title: 'Hiện lại món ăn', confirmLabel: 'Hiện lại', destructive: false, required: true,
    subtitle: 'Món sẽ được gợi ý trở lại.',
    placeholder: 'Lý do hiện lại',
    success: 'Đã hiện lại món ăn.',
  },
  workout_hide: {
    title: 'Ẩn bài tập', confirmLabel: 'Ẩn bài tập', destructive: true, required: true,
    subtitle: 'Bài tập sẽ không còn trong danh sách chọn. Lịch sử tập luyện cũ của người dùng vẫn giữ nguyên.',
    placeholder: 'Lý do ẩn (VD: sai MET, trùng lặp)',
    success: 'Đã ẩn bài tập.',
  },
  workout_show: {
    title: 'Hiện lại bài tập', confirmLabel: 'Hiện lại', destructive: false, required: true,
    subtitle: 'Bài tập sẽ xuất hiện trở lại trong danh sách.',
    placeholder: 'Lý do hiện lại',
    success: 'Đã hiện lại bài tập.',
  },
  unmute: {
    title: 'Bỏ cấm đăng bài', confirmLabel: 'Bỏ cấm', destructive: false, required: true,
    subtitle: 'Người dùng được đăng bài trở lại.',
    placeholder: 'Lý do bỏ cấm',
    success: 'Đã bỏ cấm đăng bài.',
  },
};

export function useModerationActions(onDone) {
  const [pending, setPending] = useState(null); // { type, target }
  const [busy, setBusy] = useState(false);

  const open = useCallback((type, target) => setPending({ type, target }), []);
  const close = useCallback(() => { if (!busy) setPending(null); }, [busy]);

  const confirm = useCallback(async ({ reason, hours, choice }) => {
    if (!pending) return;
    const { type, target } = pending;
    setBusy(true);
    try {
      let result;
      if (type === 'hide') result = await supabase.rpc('moderate_hide_post', { p_post_id: target.postId, p_reason: reason });
      else if (type === 'restore') result = await supabase.rpc('moderate_restore_post', { p_post_id: target.postId, p_reason: reason });
      else if (type === 'warn') result = await supabase.rpc('moderate_resolve_reports', { p_post_id: target.postId, p_decision: 'warn', p_reason: reason });
      else if (type === 'dismiss') result = await supabase.rpc('moderate_resolve_reports', { p_post_id: target.postId, p_decision: 'dismiss', p_reason: reason || null });
      else if (type === 'mute') result = await supabase.rpc('moderate_mute_user', { p_user_id: target.userId, p_hours: hours, p_reason: reason });
      else if (type === 'unmute') result = await supabase.rpc('moderate_unmute_user', { p_user_id: target.userId, p_reason: reason });
      else if (type === 'food_hide') result = await supabase.rpc('admin_set_food_active', { p_id: target.itemId, p_active: false, p_reason: reason });
      else if (type === 'food_show') result = await supabase.rpc('admin_set_food_active', { p_id: target.itemId, p_active: true, p_reason: reason });
      else if (type === 'workout_hide') result = await supabase.rpc('admin_set_workout_active', { p_id: target.itemId, p_active: false, p_reason: reason });
      else if (type === 'workout_show') result = await supabase.rpc('admin_set_workout_active', { p_id: target.itemId, p_active: true, p_reason: reason });
      else if (type === 'ban') result = await supabase.rpc('admin_ban_user', { p_user_id: target.userId, p_hours: hours, p_reason: reason });
      else if (type === 'unban') result = await supabase.rpc('admin_unban_user', { p_user_id: target.userId, p_reason: reason });
      else if (type === 'revoke') result = await supabase.rpc('admin_revoke_sessions', { p_user_id: target.userId, p_reason: reason });
      else if (type === 'setrole') result = await supabase.rpc('admin_set_role', { p_user_id: target.userId, p_role: choice === 'none' ? null : choice, p_reason: reason });

      if (result?.error) throw result.error;
      setPending(null);
      Alert.alert('Hoàn tất', ACTIONS[type].success);
      if (onDone) await onDone();
    } catch (err) {
      console.log('Lỗi kiểm duyệt:', err?.message);
      Alert.alert('Chưa thực hiện được', rpcErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [pending, onDone]);

  const cfg = pending ? ACTIONS[pending.type] : null;
  const roleChoices = pending && pending.type === 'setrole'
    ? ROLE_CHOICES.filter((c) => c.value !== pending.target.currentRole && (c.value !== 'none' || pending.target.currentRole))
    : null;
  const element = (
    <ReasonModal
      visible={!!pending}
      title={cfg?.title}
      subtitle={pending ? `${pending.target.userName ? `Tác giả: ${pending.target.userName}. ` : ''}${cfg.subtitle}` : ''}
      placeholder={cfg?.placeholder}
      confirmLabel={cfg?.confirmLabel}
      required={cfg ? cfg.required : true}
      destructive={cfg?.destructive}
      durations={cfg?.durations ?? null}
      choices={roleChoices}
      busy={busy}
      onConfirm={confirm}
      onCancel={close}
    />
  );
  return { open, element };
}