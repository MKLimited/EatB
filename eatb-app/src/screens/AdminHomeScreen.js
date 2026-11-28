import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, StatusBar, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { useRole, ROLE_LABELS } from '../utils/useRole';
import { StatCard, MiniBars, BarList, SectionTitle } from '../components/AdminUI';

const PERIODS = [7, 30, 90];

const DAILY_CHARTS = [
  { key: 'active', label: 'Người dùng hoạt động', color: '#10B981', mode: 'avg' },
  { key: 'signups', label: 'Đăng ký mới', color: '#3B82F6', mode: 'sum' },
  { key: 'meals', label: 'Bữa ăn đã ghi nhận', color: '#F59E0B', mode: 'sum' },
  { key: 'workouts', label: 'Buổi tập', color: '#EC4899', mode: 'sum' },
  { key: 'cups', label: 'Ly nước', color: '#0EA5E9', mode: 'sum' },
  { key: 'chats', label: 'Tin nhắn gửi AI', color: '#8B5CF6', mode: 'sum' },
  { key: 'posts', label: 'Bài đăng cộng đồng', color: '#EF4444', mode: 'sum' },
];

const MODULES = [
  { key: 'reports', label: 'Báo cáo', icon: 'flag-outline', color: '#EF4444', route: 'AdminReports' },
  { key: 'posts', label: 'Bài viết', icon: 'chatbubbles-outline', color: '#F59E0B', route: 'AdminPosts' },
  { key: 'users', label: 'Người dùng', icon: 'people-outline', color: '#3B82F6', route: 'AdminUsers' },
  { key: 'foods', label: 'Món ăn', icon: 'restaurant-outline', color: '#10B981', route: 'AdminFoods' },
  { key: 'workouts', label: 'Bài tập', icon: 'barbell-outline', color: '#EC4899', route: 'AdminWorkouts' },
  { key: 'audit', label: 'Nhật ký', icon: 'document-text-outline', color: '#6B7280', route: 'AdminAuditLog' },
];

const shortDate = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const fmt = (n) => Number(n ?? 0).toLocaleString('vi-VN');

export default function AdminHomeScreen({ navigation }) {
  const { role, can, loading: roleLoading, reload: reloadRole } = useRole();
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null); // 'forbidden' | 'network'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_stats', { p_days: days });
      if (rpcError) {
        const forbidden = rpcError.code === '42501' || /forbidden/i.test(rpcError.message || '');
        setError(forbidden ? 'forbidden' : 'network');
        setStats(null);
      } else {
        setError(null);
        setStats(data);
      }
    } catch (err) {
      console.log('Lỗi tải thống kê:', err.message);
      setError('network');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [days]);

  useFocusEffect(useCallback(() => { reloadRole(); load(); }, [reloadRole, load]));

  const daily = stats?.daily ?? null;
  const charts = useMemo(() => {
    if (!daily) return [];
    return DAILY_CHARTS.map((c) => {
      const values = daily.map((d) => d[c.key] ?? 0);
      const total = values.reduce((s, v) => s + v, 0);
      return {
        ...c,
        data: daily.map((d) => ({ label: shortDate(d.date), value: d[c.key] ?? 0 })),
        summary: c.mode === 'avg' ? `TB ${(total / Math.max(values.length, 1)).toFixed(1)}/ngày` : `${fmt(total)} trong kỳ`,
      };
    });
  }, [daily]);

  const openModule = (m) => {
    if (m.route) navigation.navigate(m.route);
    else Alert.alert(m.label, 'Module này sẽ có ở các đợt phát triển tiếp theo.');
  };

  const visibleModules = MODULES.filter((m) => can(m.key));
  const pendingReports = Number(stats?.community?.reports_pending ?? 0);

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
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.headerTitle}>Quản trị</Text>
          {!!role && <Text style={styles.roleBadge}>{ROLE_LABELS[role]}</Text>}
        </View>
        <View style={{ width: 40 }} />
      </View>

      {loading || roleLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0F766E" /></View>
      ) : error === 'forbidden' || (!role && !roleLoading) ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color="#D1D5DB" />
          <Text style={styles.noticeTitle}>Bạn không có quyền truy cập</Text>
          <Text style={styles.noticeText}>Khu vực này chỉ dành cho tài khoản quản trị.</Text>
        </View>
      ) : error === 'network' ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color="#D1D5DB" />
          <Text style={styles.noticeTitle}>Không tải được dữ liệu</Text>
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
          {/* Chọn khoảng thời gian */}
          <View style={styles.periodRow}>
            {PERIODS.map((p) => (
              <TouchableOpacity key={p} style={[styles.periodChip, days === p && styles.periodChipActive]} onPress={() => setDays(p)}>
                <Text style={[styles.periodText, days === p && styles.periodTextActive]}>{p} ngày</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Module quản trị */}
          <SectionTitle>Quản lý</SectionTitle>
          <View style={styles.moduleGrid}>
            {visibleModules.map((m) => (
              <TouchableOpacity key={m.key} style={styles.moduleCard} onPress={() => openModule(m)} activeOpacity={0.8}>
                <View style={[styles.moduleIcon, { backgroundColor: `${m.color}1A` }]}>
                  <Ionicons name={m.icon} size={22} color={m.color} />
                </View>
                <Text style={styles.moduleLabel}>{m.label}</Text>
                {!m.route && <Text style={styles.soon}>Sắp có</Text>}
                {m.key === 'reports' && pendingReports > 0 && (
                  <View style={styles.badge}><Text style={styles.badgeText}>{pendingReports > 99 ? '99+' : pendingReports}</Text></View>
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Người dùng (admin) */}
          {stats?.users && (
            <>
              <SectionTitle>Người dùng</SectionTitle>
              <View style={styles.cardRow}>
                <StatCard label="Tổng người dùng" value={fmt(stats.users.total)} />
                <StatCard label="Mới hôm nay" value={fmt(stats.users.new_today)} color="#3B82F6" />
                <StatCard label="Mới 7 ngày" value={fmt(stats.users.new_7d)} color="#3B82F6" />
              </View>
              <View style={[styles.cardRow, { marginTop: 8 }]}>
                <StatCard label="Hoạt động hôm nay" value={fmt(stats.users.dau)} hint="DAU" color="#10B981" />
                <StatCard label="Hoạt động 7 ngày" value={fmt(stats.users.wau)} hint="WAU" color="#10B981" />
                <StatCard label="Hoạt động 30 ngày" value={fmt(stats.users.mau)} hint="MAU" color="#10B981" />
              </View>
              {stats.users.banned !== undefined && (
                <View style={[styles.cardRow, { marginTop: 8 }]}>
                  <StatCard label="Đang bị khóa" value={fmt(stats.users.banned)} color="#DC2626" />
                  <StatCard label="Nhân viên" value={fmt(stats.users.staff)} color="#0F766E" />
                </View>
              )}
            </>
          )}

          {/* Biểu đồ theo ngày (admin) */}
          {charts.length > 0 && (
            <>
              <SectionTitle>Hoạt động {days} ngày qua</SectionTitle>
              {charts.map((c) => (
                <View key={c.key} style={styles.chartCard}>
                  <View style={styles.chartHead}>
                    <Text style={styles.chartTitle}>{c.label}</Text>
                    <Text style={styles.chartSummary}>{c.summary}</Text>
                  </View>
                  <MiniBars data={c.data} color={c.color} />
                </View>
              ))}
            </>
          )}

          {/* Cộng đồng (admin, moderator) */}
          {stats?.community && (
            <>
              <SectionTitle>Cộng đồng</SectionTitle>
              <View style={styles.cardRow}>
                <StatCard label="Tổng bài viết" value={fmt(stats.community.posts_total)} color="#EF4444" />
                <StatCard label={`Bài mới (${days} ngày)`} value={fmt(stats.community.posts_period)} color="#EF4444" />
                <StatCard label="Tổng lượt thích" value={fmt(stats.community.likes_total)} color="#EF4444" />
              </View>
              {stats.community.reports_pending !== undefined && (
                <View style={[styles.cardRow, { marginTop: 8 }]}>
                  <StatCard label="Báo cáo chờ xử lý" value={fmt(stats.community.reports_pending)} color="#DC2626" />
                  <StatCard label="Bài đang bị ẩn" value={fmt(stats.community.posts_hidden)} color="#F59E0B" />
                  <StatCard label="Đang bị cấm đăng bài" value={fmt(stats.community.active_mutes)} color="#6B7280" />
                </View>
              )}
              {!stats.daily && stats.community.posts_daily && (
                <View style={[styles.chartCard, { marginTop: 10 }]}>
                  <Text style={styles.chartTitle}>Bài đăng mỗi ngày</Text>
                  <MiniBars
                    data={stats.community.posts_daily.map((d) => ({ label: shortDate(d.date), value: d.count }))}
                    color="#EF4444"
                  />
                </View>
              )}
            </>
          )}

          {/* Nội dung (admin, editor) */}
          {stats?.content && (
            <>
              <SectionTitle>Nội dung</SectionTitle>
              <View style={styles.cardRow}>
                <StatCard label="Món ăn" value={fmt(stats.content.foods_total)} color="#10B981" />
                <StatCard label="Bài tập" value={fmt(stats.content.workouts_total)} color="#EC4899" />
              </View>
              {stats.content.foods_hidden !== undefined && (
                <View style={[styles.cardRow, { marginTop: 8 }]}>
                  <StatCard label="Món đang ẩn" value={fmt(stats.content.foods_hidden)} color="#F59E0B" />
                  <StatCard label="Bài tập đang ẩn" value={fmt(stats.content.workouts_hidden)} color="#F59E0B" />
                </View>
              )}
              <Text style={styles.subTitle}>Món được ăn nhiều nhất ({days} ngày)</Text>
              {stats.content.top_foods.length === 0 ? (
                <Text style={styles.emptyText}>Chưa có dữ liệu</Text>
              ) : (
                <View style={styles.chartCard}>
                  <BarList items={stats.content.top_foods.map((f) => ({ label: f.name, count: f.count }))} color="#10B981" />
                </View>
              )}
              <Text style={styles.subTitle}>Bài tập được tập nhiều nhất ({days} ngày)</Text>
              {stats.content.top_workouts.length === 0 ? (
                <Text style={styles.emptyText}>Chưa có dữ liệu</Text>
              ) : (
                <View style={styles.chartCard}>
                  <BarList items={stats.content.top_workouts.map((w) => ({ label: w.title, count: w.count }))} color="#EC4899" />
                </View>
              )}
            </>
          )}

          {/* Phân bố người dùng (admin) */}
          {stats?.countries && (
            <>
              <SectionTitle>Quốc gia</SectionTitle>
              <View style={styles.chartCard}><BarList items={stats.countries} color="#3B82F6" /></View>
              <SectionTitle>Nhóm tuổi</SectionTitle>
              <View style={styles.chartCard}><BarList items={stats.age_groups} color="#8B5CF6" /></View>
              <Text style={styles.privacyNote}>
                Chỉ hiển thị số liệu tổng hợp. Nhóm dưới 5 người được gộp vào "Khác" để bảo vệ danh tính người dùng.
              </Text>
            </>
          )}
        </ScrollView>
      )}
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
  roleBadge: { fontSize: 11, fontWeight: '700', color: '#0F766E', backgroundColor: '#CCFBF1', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10, marginTop: 4, overflow: 'hidden' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 30 },
  noticeTitle: { fontSize: 16, fontWeight: '800', color: '#374151', marginTop: 14 },
  noticeText: { fontSize: 13, color: '#9CA3AF', marginTop: 6, textAlign: 'center' },
  retryBtn: { marginTop: 16, backgroundColor: '#0F766E', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  content: { paddingHorizontal: 16, paddingBottom: 40 },

  periodRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  periodChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  periodChipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  periodText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  periodTextActive: { color: '#FFFFFF' },

  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  moduleCard: {
    width: '31%', backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 14, alignItems: 'center',
    borderWidth: 1, borderColor: '#F1F5F9',
  },
  moduleIcon: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  moduleLabel: { fontSize: 12, fontWeight: '700', color: '#1F2937', marginTop: 8 },
  soon: { fontSize: 9, color: '#9CA3AF', marginTop: 2 },
  badge: { position: 'absolute', top: 6, right: 8, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#DC2626', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },

  cardRow: { flexDirection: 'row', gap: 8 },
  chartCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  chartHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  chartTitle: { fontSize: 13, fontWeight: '700', color: '#1F2937' },
  chartSummary: { fontSize: 12, color: '#6B7280' },
  subTitle: { fontSize: 13, fontWeight: '700', color: '#4B5563', marginTop: 14, marginBottom: 8 },
  emptyText: { fontSize: 12, color: '#9CA3AF', marginBottom: 8 },
  privacyNote: { fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 8, lineHeight: 16 },
});