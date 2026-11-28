import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, StatusBar, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { useRole } from '../utils/useRole';
import { useModerationActions } from '../components/ModerationActions';
import { REPORT_REASON_LABELS, RESOLUTION_LABELS, timeAgo, rpcErrorMessage } from '../utils/moderation';

const PAGE = 30;
const TABS = [
  { key: 'pending', label: 'Chờ xử lý' },
  { key: 'closed', label: 'Đã xử lý' },
];

export default function AdminReportsScreen({ navigation }) {
  const { role, can, loading: roleLoading } = useRole();
  const [tab, setTab] = useState('pending');
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null); // 'forbidden' | 'network'
  const [expanded, setExpanded] = useState({});

  const load = useCallback(async (status = tab, offset = 0) => {
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_list_reports', {
        p_status: status, p_limit: PAGE, p_offset: offset,
      });
      if (rpcError) {
        const forbidden = rpcError.code === '42501' || /forbidden/i.test(rpcError.message || '');
        setError(forbidden ? 'forbidden' : 'network');
        return;
      }
      setError(null);
      const rows = data ?? [];
      setItems((prev) => (offset === 0 ? rows : [...prev, ...rows]));
      setHasMore(rows.length === PAGE);
    } catch (err) {
      console.log('Lỗi tải báo cáo:', err.message);
      setError('network');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [tab]);

  useFocusEffect(useCallback(() => { setLoading(true); load(tab, 0); }, [load, tab]));

  const { open, element: modal } = useModerationActions(() => load(tab, 0));

  const changeTab = (key) => {
    if (key === tab) return;
    setItems([]);
    setTab(key);
  };

  const loadMore = () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    load(tab, items.length);
  };

  const renderItem = ({ item }) => {
    const target = { postId: item.post_id, userId: item.user_id, userName: item.user_name };
    const locked = item.author_is_staff && role !== 'admin';
    const isOpen = !!expanded[item.post_id];
    const reasons = Object.entries(item.reasons || {}).sort((a, b) => b[1] - a[1]);

    return (
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.author}>
              {item.user_name || 'Người dùng EatB'}
              {item.author_is_staff ? '  · Nhân viên' : ''}
            </Text>
            <Text style={styles.meta}>Báo cáo gần nhất {timeAgo(item.last_reported_at)}</Text>
          </View>
          <View style={styles.countBadge}>
            <Ionicons name="flag" size={12} color="#B91C1C" />
            <Text style={styles.countText}>{item.reports_count}</Text>
          </View>
        </View>

        <TouchableOpacity onPress={() => setExpanded((e) => ({ ...e, [item.post_id]: !isOpen }))} activeOpacity={0.8}>
          <Text style={styles.content} numberOfLines={isOpen ? undefined : 5}>{item.content}</Text>
          <Text style={styles.expandText}>{isOpen ? 'Thu gọn' : 'Xem đầy đủ'}</Text>
        </TouchableOpacity>

        <View style={styles.chipRow}>
          {reasons.map(([key, n]) => (
            <Text key={key} style={styles.reasonChip}>{REPORT_REASON_LABELS[key] ?? key} · {n}</Text>
          ))}
        </View>

        <View style={styles.flagRow}>
          {item.post_status === 'hidden' && <Text style={[styles.flag, styles.flagRed]}>Bài đang bị ẩn</Text>}
          {item.strikes > 0 && <Text style={[styles.flag, styles.flagAmber]}>{item.strikes} lần vi phạm trước đó</Text>}
          {item.muted && <Text style={[styles.flag, styles.flagRed]}>Đang bị cấm đăng bài</Text>}
          {tab === 'closed' && !!item.resolution && (
            <Text style={[styles.flag, styles.flagGray]}>{RESOLUTION_LABELS[item.resolution] ?? item.resolution}</Text>
          )}
        </View>

        {locked ? (
          <Text style={styles.lockedNote}>Bài của nhân viên: chỉ quản trị viên được xử lý.</Text>
        ) : (
          <View style={styles.actions}>
            {tab === 'pending' && (
              <>
                {item.post_status === 'visible' && (
                  <TouchableOpacity style={[styles.btn, styles.btnRed]} onPress={() => open('hide', target)}>
                    <Text style={styles.btnTextLight}>Ẩn bài</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={[styles.btn, styles.btnAmber]} onPress={() => open('warn', target)}>
                  <Text style={styles.btnTextLight}>Cảnh cáo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, styles.btnGray]} onPress={() => open('dismiss', target)}>
                  <Text style={styles.btnTextDark}>Bỏ qua</Text>
                </TouchableOpacity>
              </>
            )}
            {item.post_status === 'hidden' && (
              <TouchableOpacity style={[styles.btn, styles.btnGreen]} onPress={() => open('restore', target)}>
                <Text style={styles.btnTextLight}>Khôi phục</Text>
              </TouchableOpacity>
            )}
            {!item.muted && !item.author_is_staff && (
              <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => open('mute', target)}>
                <Text style={styles.btnTextDark}>Cấm đăng bài</Text>
              </TouchableOpacity>
            )}
            {item.muted && (
              <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => open('unmute', target)}>
                <Text style={styles.btnTextDark}>Bỏ cấm</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  const denied = error === 'forbidden' || (!roleLoading && !can('reports'));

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
        <Text style={styles.headerTitle}>Báo cáo bài viết</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity key={t.key} style={[styles.tab, tab === t.key && styles.tabActive]} onPress={() => changeTab(t.key)}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading || roleLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0F766E" /></View>
      ) : denied ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Bạn không có quyền truy cập khu vực này.</Text>
        </View>
      ) : error === 'network' ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Không tải được dữ liệu.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => { setLoading(true); load(tab, 0); }}>
            <Text style={styles.btnTextLight}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.post_id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(tab, 0); }} colors={['#0F766E']} />}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 16 }} color="#0F766E" /> : null}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="checkmark-done-outline" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>{tab === 'pending' ? 'Không có báo cáo nào đang chờ xử lý.' : 'Chưa có báo cáo nào được xử lý.'}</Text>
            </View>
          }
        />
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
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  tab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  tabActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  tabTextActive: { color: '#FFFFFF' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 70, paddingHorizontal: 30 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  retryBtn: { marginTop: 16, backgroundColor: '#0F766E', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 40 },

  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#F1F5F9' },
  cardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  author: { fontSize: 14, fontWeight: '800', color: '#1F2937' },
  meta: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  countBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEE2E2', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, gap: 4 },
  countText: { fontSize: 12, fontWeight: '800', color: '#B91C1C' },
  content: { fontSize: 14, color: '#374151', lineHeight: 21 },
  expandText: { fontSize: 12, color: '#0F766E', fontWeight: '600', marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  reasonChip: { fontSize: 11, color: '#92400E', backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  flagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  flag: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  flagRed: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  flagAmber: { backgroundColor: '#FFEDD5', color: '#C2410C' },
  flagGray: { backgroundColor: '#F3F4F6', color: '#4B5563' },
  lockedNote: { fontSize: 12, color: '#9CA3AF', marginTop: 12, fontStyle: 'italic' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  btn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  btnRed: { backgroundColor: '#DC2626' },
  btnAmber: { backgroundColor: '#F59E0B' },
  btnGreen: { backgroundColor: '#10B981' },
  btnGray: { backgroundColor: '#F3F4F6' },
  btnOutline: { borderWidth: 1, borderColor: '#D1D5DB' },
  btnTextLight: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  btnTextDark: { color: '#374151', fontSize: 13, fontWeight: '700' },
});