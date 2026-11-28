import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl, StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { useRole } from '../utils/useRole';
import { useModerationActions } from '../components/ModerationActions';
import { timeAgo } from '../utils/moderation';

const PAGE = 30;
const FILTERS = [
  { key: null, label: 'Tất cả' },
  { key: 'visible', label: 'Đang hiện' },
  { key: 'hidden', label: 'Đã ẩn' },
];

export default function AdminPostsScreen({ navigation }) {
  const { role, can, loading: roleLoading } = useRole();
  const [status, setStatus] = useState(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState(''); // từ khóa đã được "debounce"
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (offset = 0) => {
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_list_posts', {
        p_status: status, p_search: query || null, p_limit: PAGE, p_offset: offset,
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
      console.log('Lỗi tải bài viết:', err.message);
      setError('network');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [status, query]);

  useFocusEffect(useCallback(() => { setLoading(true); load(0); }, [load]));

  const { open, element: modal } = useModerationActions(() => load(0));

  const loadMore = () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    load(items.length);
  };

  const renderItem = ({ item }) => {
    const target = { postId: item.id, userId: item.user_id, userName: item.user_name };
    const locked = item.author_is_staff && role !== 'admin';
    const hidden = item.status === 'hidden';
    return (
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.author}>{item.user_name || 'Người dùng EatB'}{item.author_is_staff ? '  · Nhân viên' : ''}</Text>
            <Text style={styles.meta}>{timeAgo(item.created_at)} · ♥ {item.likes}</Text>
          </View>
          {hidden ? (
            <Text style={[styles.badge, styles.badgeRed]}>Đã ẩn</Text>
          ) : (
            <Text style={[styles.badge, styles.badgeGreen]}>Đang hiện</Text>
          )}
        </View>

        <Text style={styles.content} numberOfLines={6}>{item.content}</Text>

        <View style={styles.flagRow}>
          {item.pending_reports > 0 && <Text style={[styles.flag, styles.flagRed]}>{item.pending_reports} báo cáo chờ xử lý</Text>}
          {item.muted && <Text style={[styles.flag, styles.flagRed]}>Tác giả đang bị cấm đăng bài</Text>}
          {hidden && !!item.hidden_reason && <Text style={[styles.flag, styles.flagGray]}>Lý do ẩn: {item.hidden_reason}</Text>}
        </View>

        {locked ? (
          <Text style={styles.lockedNote}>Bài của nhân viên: chỉ quản trị viên được xử lý.</Text>
        ) : (
          <View style={styles.actions}>
            {hidden ? (
              <TouchableOpacity style={[styles.btn, styles.btnGreen]} onPress={() => open('restore', target)}>
                <Text style={styles.btnTextLight}>Khôi phục</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.btn, styles.btnRed]} onPress={() => open('hide', target)}>
                <Text style={styles.btnTextLight}>Ẩn bài</Text>
              </TouchableOpacity>
            )}
            {!item.author_is_staff && (item.muted ? (
              <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => open('unmute', target)}>
                <Text style={styles.btnTextDark}>Bỏ cấm</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => open('mute', target)}>
                <Text style={styles.btnTextDark}>Cấm đăng bài</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    );
  };

  const denied = error === 'forbidden' || (!roleLoading && !can('posts'));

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
        <Text style={styles.headerTitle}>Bài viết cộng đồng</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm theo nội dung hoặc tên tác giả"
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {!!search && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <TouchableOpacity key={f.label} style={[styles.chip, status === f.key && styles.chipActive]} onPress={() => { setItems([]); setStatus(f.key); }}>
            <Text style={[styles.chipText, status === f.key && styles.chipTextActive]}>{f.label}</Text>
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
          <TouchableOpacity style={styles.retryBtn} onPress={() => { setLoading(true); load(0); }}>
            <Text style={styles.btnTextLight}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(0); }} colors={['#0F766E']} />}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 16 }} color="#0F766E" /> : null}
          ListEmptyComponent={<View style={styles.center}><Text style={styles.emptyText}>Không có bài viết phù hợp.</Text></View>}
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
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1,
    borderColor: '#E5E7EB', paddingHorizontal: 12, height: 44, marginHorizontal: 16, marginBottom: 10,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: '#111827', paddingVertical: 0 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  chipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#FFFFFF' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 70, paddingHorizontal: 30 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  retryBtn: { marginTop: 16, backgroundColor: '#0F766E', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 40 },

  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#F1F5F9' },
  cardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  author: { fontSize: 14, fontWeight: '800', color: '#1F2937' },
  meta: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  badge: { fontSize: 11, fontWeight: '800', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  badgeRed: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  badgeGreen: { backgroundColor: '#D1FAE5', color: '#047857' },
  content: { fontSize: 14, color: '#374151', lineHeight: 21 },
  flagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  flag: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  flagRed: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  flagGray: { backgroundColor: '#F3F4F6', color: '#4B5563' },
  lockedNote: { fontSize: 12, color: '#9CA3AF', marginTop: 12, fontStyle: 'italic' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  btn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  btnRed: { backgroundColor: '#DC2626' },
  btnGreen: { backgroundColor: '#10B981' },
  btnOutline: { borderWidth: 1, borderColor: '#D1D5DB' },
  btnTextLight: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  btnTextDark: { color: '#374151', fontSize: 13, fontWeight: '700' },
});