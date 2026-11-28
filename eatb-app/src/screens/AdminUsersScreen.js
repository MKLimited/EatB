import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl, StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { useRole, ROLE_LABELS } from '../utils/useRole';
import { timeAgo } from '../utils/moderation';

const PAGE = 30;
const FILTERS = [
  { key: null, label: 'Tất cả' },
  { key: 'staff', label: 'Nhân viên' },
  { key: 'banned', label: 'Bị khóa' },
  { key: 'muted', label: 'Bị cấm đăng bài' },
];

const dateOnly = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};
const displayNameOf = (u) => u.full_name || (u.email ? u.email.split('@')[0] : 'Người dùng');

export default function AdminUsersScreen({ navigation }) {
  const { can, loading: roleLoading } = useRole();
  const [filter, setFilter] = useState(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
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
      const { data, error: rpcError } = await supabase.rpc('admin_list_users', {
        p_search: query || null, p_filter: filter, p_limit: PAGE, p_offset: offset,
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
      console.log('Lỗi tải người dùng:', err.message);
      setError('network');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [query, filter]);

  useFocusEffect(useCallback(() => { setLoading(true); load(0); }, [load]));

  const loadMore = () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    load(items.length);
  };

  const renderItem = ({ item }) => {
    const name = displayNameOf(item);
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('AdminUserDetail', { userId: item.id })}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <Text style={styles.email} numberOfLines={1}>{item.email}</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {item.country ? `${item.country} · ` : ''}Tham gia {dateOnly(item.created_at)}
            {item.last_sign_in_at ? ` · Đăng nhập ${timeAgo(item.last_sign_in_at)}` : ''}
          </Text>
          <View style={styles.badgeRow}>
            {!!item.role && <Text style={[styles.badge, styles.badgeTeal]}>{ROLE_LABELS[item.role]}</Text>}
            {item.is_banned && <Text style={[styles.badge, styles.badgeRed]}>Bị khóa</Text>}
            {item.muted && <Text style={[styles.badge, styles.badgeAmber]}>Bị cấm đăng bài</Text>}
            {item.strikes > 0 && <Text style={[styles.badge, styles.badgeGray]}>{item.strikes} vi phạm</Text>}
            {item.posts_count > 0 && <Text style={[styles.badge, styles.badgeGray]}>{item.posts_count} bài</Text>}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
      </TouchableOpacity>
    );
  };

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
        <Text style={styles.headerTitle}>Người dùng</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm theo email, họ tên hoặc mã người dùng"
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
          <TouchableOpacity key={f.label} style={[styles.chip, filter === f.key && styles.chipActive]} onPress={() => { setItems([]); setFilter(f.key); }}>
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading || roleLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0F766E" /></View>
      ) : denied ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Chỉ quản trị viên được quản lý người dùng.</Text>
        </View>
      ) : error === 'network' ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Không tải được dữ liệu.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => { setLoading(true); load(0); }}>
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(0); }} colors={['#0F766E']} />}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 16 }} color="#0F766E" /> : null}
          ListEmptyComponent={<View style={styles.center}><Text style={styles.emptyText}>Không có người dùng phù hợp.</Text></View>}
        />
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
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1,
    borderColor: '#E5E7EB', paddingHorizontal: 12, height: 44, marginHorizontal: 16, marginBottom: 10,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: '#111827', paddingVertical: 0 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  chipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#FFFFFF' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 70, paddingHorizontal: 30 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  retryBtn: { marginTop: 16, backgroundColor: '#0F766E', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingBottom: 40 },

  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9',
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#38BDF8', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 18 },
  name: { fontSize: 15, fontWeight: '800', color: '#1F2937' },
  email: { fontSize: 12, color: '#6B7280', marginTop: 1 },
  meta: { fontSize: 11, color: '#9CA3AF', marginTop: 3 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  badge: { fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  badgeTeal: { backgroundColor: '#CCFBF1', color: '#0F766E' },
  badgeRed: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  badgeAmber: { backgroundColor: '#FFEDD5', color: '#C2410C' },
  badgeGray: { backgroundColor: '#F3F4F6', color: '#4B5563' },
});