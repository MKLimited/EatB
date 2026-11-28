import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { useRole, ROLE_LABELS } from '../utils/useRole';
import { useModerationActions } from '../components/ModerationActions';
import { formatDateTime, timeAgo, AUDIT_ACTION_LABELS, MODERATION_ACTION_LABELS } from '../utils/moderation';

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function AdminUserDetailScreen({ navigation, route }) {
  const userId = route?.params?.userId;
  const { can, loading: roleLoading } = useRole();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null); // 'forbidden' | 'notfound' | 'network'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: detail, error: rpcError } = await supabase.rpc('admin_user_detail', { p_user_id: userId });
      if (rpcError) {
        if (rpcError.code === '42501' || /forbidden/i.test(rpcError.message || '')) setError('forbidden');
        else if (rpcError.code === 'P0002' || /not_found/.test(rpcError.message || '')) setError('notfound');
        else setError('network');
        return;
      }
      setError(null);
      setData(detail);
    } catch (err) {
      console.log('Lỗi tải chi tiết người dùng:', err.message);
      setError('network');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const { open, element: modal } = useModerationActions(load);

  const name = data ? (data.full_name || (data.email ? data.email.split('@')[0] : 'Người dùng')) : '';
  const target = data ? { postId: null, userId: data.id, userName: name, currentRole: data.role } : null;
  const isAdminTarget = data?.role === 'admin';
  const isStaffTarget = !!data?.role;

  const denied = error === 'forbidden' || (!roleLoading && !can('users'));

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={20} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chi tiết người dùng</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading || roleLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0F766E" /></View>
      ) : denied ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Chỉ quản trị viên được xem trang này.</Text>
        </View>
      ) : error === 'notfound' ? (
        <View style={styles.center}>
          <Ionicons name="person-remove-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Người dùng không còn tồn tại (có thể đã xóa tài khoản).</Text>
        </View>
      ) : error === 'network' || !data ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Không tải được dữ liệu.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => { setLoading(true); load(); }}>
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={['#0F766E']} />}
        >
          {/* Thẻ tổng quan */}
          <View style={styles.profileCard}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text></View>
            <Text style={styles.name}>{name}{data.is_self ? '  (Bạn)' : ''}</Text>
            <Text style={styles.email}>{data.email}</Text>
            <View style={styles.badgeRow}>
              {!!data.role && <Text style={[styles.badge, styles.badgeTeal]}>{ROLE_LABELS[data.role]}</Text>}
              {data.is_banned && <Text style={[styles.badge, styles.badgeRed]}>Bị khóa{data.banned_until && new Date(data.banned_until).getFullYear() < 2100 ? ` đến ${formatDateTime(data.banned_until)}` : ' vĩnh viễn'}</Text>}
              {data.muted && <Text style={[styles.badge, styles.badgeAmber]}>Bị cấm đăng bài</Text>}
              {!data.email_confirmed && <Text style={[styles.badge, styles.badgeGray]}>Chưa xác nhận email</Text>}
            </View>
            {data.is_banned && !!data.ban_reason && <Text style={styles.reasonLine}>Lý do khóa: {data.ban_reason}</Text>}
          </View>

          {/* Thao tác */}
          <Section title="Thao tác">
            {data.is_self ? (
              <Text style={styles.note}>Đây là tài khoản của bạn. Bạn không thể tự khóa hoặc tự đổi vai trò.</Text>
            ) : (
              <View style={styles.actions}>
                <TouchableOpacity style={[styles.btn, styles.btnTeal]} onPress={() => open('setrole', target)}>
                  <Ionicons name="shield-checkmark-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.btnLight}>{data.role ? 'Đổi / thu hồi vai trò' : 'Cấp vai trò'}</Text>
                </TouchableOpacity>

                {data.is_banned ? (
                  <TouchableOpacity style={[styles.btn, styles.btnGreen]} onPress={() => open('unban', target)}>
                    <Ionicons name="lock-open-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.btnLight}>Mở khóa tài khoản</Text>
                  </TouchableOpacity>
                ) : !isAdminTarget ? (
                  <TouchableOpacity style={[styles.btn, styles.btnRed]} onPress={() => open('ban', target)}>
                    <Ionicons name="lock-closed-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.btnLight}>Khóa tài khoản</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => open('revoke', target)}>
                  <Ionicons name="log-out-outline" size={16} color="#374151" />
                  <Text style={styles.btnDark}>Buộc đăng xuất</Text>
                </TouchableOpacity>

                {!isStaffTarget && (data.muted ? (
                  <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => open('unmute', target)}>
                    <Text style={styles.btnDark}>Bỏ cấm đăng bài</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => open('mute', target)}>
                    <Text style={styles.btnDark}>Cấm đăng bài</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {isAdminTarget && !data.is_self && <Text style={styles.note}>Không thể khóa quản trị viên. Hãy hạ vai trò của họ trước.</Text>}
          </Section>

          {/* Thông tin tài khoản */}
          <Section title="Thông tin tài khoản">
            <View style={styles.card}>
              <InfoRow label="Quốc gia" value={data.country || 'Chưa chọn'} />
              <InfoRow label="Ngày đăng ký" value={formatDateTime(data.created_at)} />
              <InfoRow label="Đăng nhập gần nhất" value={data.last_sign_in_at ? `${formatDateTime(data.last_sign_in_at)} (${timeAgo(data.last_sign_in_at)})` : 'Chưa từng'} />
              <InfoRow label="Hoạt động gần nhất" value={data.last_active_at ? timeAgo(data.last_active_at) : 'Chưa có'} />
            </View>
            <Text style={styles.privacy}>Quản trị viên không xem được dữ liệu sức khỏe, nhật ký ăn uống hay tin nhắn AI của người dùng.</Text>
          </Section>

          {/* Cộng đồng */}
          <Section title="Cộng đồng">
            <View style={styles.statRow}>
              <View style={styles.stat}><Text style={styles.statValue}>{data.posts_total}</Text><Text style={styles.statLabel}>Bài đăng</Text></View>
              <View style={styles.stat}><Text style={styles.statValue}>{data.posts_hidden}</Text><Text style={styles.statLabel}>Bài bị ẩn</Text></View>
              <View style={styles.stat}><Text style={styles.statValue}>{data.reports_received}</Text><Text style={styles.statLabel}>Lượt báo cáo</Text></View>
              <View style={styles.stat}><Text style={styles.statValue}>{data.strikes}</Text><Text style={styles.statLabel}>Vi phạm</Text></View>
            </View>
          </Section>

          {/* Lịch sử */}
          <Section title="Lịch sử kiểm duyệt">
            {data.moderation_history.length === 0 ? <Text style={styles.empty}>Chưa có.</Text> : data.moderation_history.map((h, i) => (
              <View key={`m${i}`} style={styles.historyRow}>
                <Text style={styles.historyTitle}>{MODERATION_ACTION_LABELS[h.action] ?? h.action}<Text style={styles.historyTime}>  ·  {formatDateTime(h.created_at)}</Text></Text>
                {!!h.reason && <Text style={styles.historyReason}>{h.reason}</Text>}
              </View>
            ))}
          </Section>

          <Section title="Lịch sử khóa tài khoản">
            {data.ban_history.length === 0 ? <Text style={styles.empty}>Chưa có.</Text> : data.ban_history.map((b, i) => (
              <View key={`b${i}`} style={styles.historyRow}>
                <Text style={styles.historyTitle}>
                  {b.expires_at ? `Khóa đến ${formatDateTime(b.expires_at)}` : 'Khóa vĩnh viễn'}
                  <Text style={styles.historyTime}>  ·  {formatDateTime(b.created_at)}{b.revoked_at ? ' · đã mở khóa' : ''}</Text>
                </Text>
                {!!b.reason && <Text style={styles.historyReason}>{b.reason}</Text>}
              </View>
            ))}
          </Section>

          <Section title="Thao tác của quản trị viên">
            {data.admin_history.length === 0 ? <Text style={styles.empty}>Chưa có.</Text> : data.admin_history.map((a, i) => (
              <View key={`a${i}`} style={styles.historyRow}>
                <Text style={styles.historyTitle}>{AUDIT_ACTION_LABELS[a.action] ?? a.action}<Text style={styles.historyTime}>  ·  {formatDateTime(a.created_at)}</Text></Text>
                <Text style={styles.historyReason}>Bởi {a.actor_email || 'tài khoản đã xóa'}{a.reason ? ` — ${a.reason}` : ''}</Text>
              </View>
            ))}
          </Section>
        </ScrollView>
      )}
      {modal}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1F2937' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  retryBtn: { marginTop: 16, backgroundColor: '#0F766E', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  content: { paddingHorizontal: 16, paddingBottom: 50 },

  profileCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#38BDF8', justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 26 },
  name: { fontSize: 18, fontWeight: '800', color: '#1F2937', marginTop: 10 },
  email: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 10 },
  badge: { fontSize: 11, fontWeight: '800', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  badgeTeal: { backgroundColor: '#CCFBF1', color: '#0F766E' },
  badgeRed: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  badgeAmber: { backgroundColor: '#FFEDD5', color: '#C2410C' },
  badgeGray: { backgroundColor: '#F3F4F6', color: '#4B5563' },
  reasonLine: { fontSize: 12, color: '#B91C1C', marginTop: 10, textAlign: 'center' },

  section: { marginTop: 20 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#374151', marginBottom: 8 },
  note: { fontSize: 12, color: '#9CA3AF', marginTop: 8, fontStyle: 'italic' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  btnTeal: { backgroundColor: '#0F766E' },
  btnRed: { backgroundColor: '#DC2626' },
  btnGreen: { backgroundColor: '#10B981' },
  btnOutline: { borderWidth: 1, borderColor: '#D1D5DB' },
  btnLight: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  btnDark: { color: '#374151', fontSize: 13, fontWeight: '700' },

  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#F1F5F9' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  infoLabel: { fontSize: 13, color: '#6B7280' },
  infoValue: { fontSize: 13, color: '#1F2937', fontWeight: '600', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
  privacy: { fontSize: 11, color: '#9CA3AF', marginTop: 8, lineHeight: 16 },

  statRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#0F766E' },
  statLabel: { fontSize: 10, color: '#6B7280', marginTop: 2, fontWeight: '600' },

  empty: { fontSize: 12, color: '#9CA3AF' },
  historyRow: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#F1F5F9' },
  historyTitle: { fontSize: 13, fontWeight: '800', color: '#1F2937' },
  historyTime: { fontSize: 11, color: '#9CA3AF', fontWeight: '400' },
  historyReason: { fontSize: 12, color: '#4B5563', marginTop: 4, lineHeight: 18 },
});