import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ScrollView, ActivityIndicator, RefreshControl, StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../screens/supabase';
import { useRole } from '../utils/useRole';

const PAGE = 30;
const STATUS_FILTERS = [
  { key: null, label: 'Tất cả' },
  { key: 'active', label: 'Đang dùng' },
  { key: 'hidden', label: 'Đã ẩn' },
];

export default function CatalogList({
  navigation, title, rpcName, permission, categories, describe, editRoute,
  searchPlaceholder, emptyText = 'Không có mục phù hợp.', accent = '#0F766E',
}) {
  const { can, loading: roleLoading } = useRole();
  const [status, setStatus] = useState(null);
  const [category, setCategory] = useState(null);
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
      const { data, error: rpcError } = await supabase.rpc(rpcName, {
        p_search: query || null, p_category: category, p_status: status, p_limit: PAGE, p_offset: offset,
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
      console.log('Lỗi tải danh sách:', err.message);
      setError('network');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [rpcName, query, category, status]);

  useFocusEffect(useCallback(() => { setLoading(true); load(0); }, [load]));

  const loadMore = () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    load(items.length);
  };

  const renderItem = ({ item }) => {
    const d = describe(item);
    return (
      <TouchableOpacity style={[styles.card, !item.is_active && styles.cardHidden]} activeOpacity={0.8}
        onPress={() => navigation.navigate(editRoute, { id: item.id })}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle} numberOfLines={2}>{d.title}</Text>
          {!!d.subtitle && <Text style={styles.cardSub} numberOfLines={1}>{d.subtitle}</Text>}
          <Text style={styles.metrics} numberOfLines={1}>{d.metrics}</Text>
          <View style={styles.badgeRow}>
            {d.badges.map((b) => (
              <Text key={b.text} style={[styles.badge, b.tone === 'green' && styles.badgeGreen, b.tone === 'red' && styles.badgeRed, b.tone === 'gray' && styles.badgeGray]}>{b.text}</Text>
            ))}
            {!item.is_active && <Text style={[styles.badge, styles.badgeRed]}>Đã ẩn</Text>}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
      </TouchableOpacity>
    );
  };

  const denied = error === 'forbidden' || (!roleLoading && !can(permission));

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={20} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title}</Text>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: accent, borderColor: accent }]}
          onPress={() => navigation.navigate(editRoute, { id: null })}
          accessibilityLabel="Thêm mới"
          testID="catalog-add"
        >
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder={searchPlaceholder}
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

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={{ paddingHorizontal: 16 }}>
        <TouchableOpacity style={[styles.chip, category === null && { backgroundColor: accent, borderColor: accent }]} onPress={() => { setItems([]); setCategory(null); }}>
          <Text style={[styles.chipText, category === null && styles.chipTextActive]}>Mọi danh mục</Text>
        </TouchableOpacity>
        {categories.map((c) => (
          <TouchableOpacity key={c} style={[styles.chip, category === c && { backgroundColor: accent, borderColor: accent }]} onPress={() => { setItems([]); setCategory(c); }}>
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.statusRow}>
        {STATUS_FILTERS.map((f) => (
          <TouchableOpacity key={f.label} style={[styles.chipSmall, status === f.key && styles.chipSmallActive]} onPress={() => { setItems([]); setStatus(f.key); }}>
            <Text style={[styles.chipSmallText, status === f.key && styles.chipSmallTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading || roleLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={accent} /></View>
      ) : denied ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Bạn không có quyền truy cập khu vực này.</Text>
        </View>
      ) : error === 'network' ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Không tải được dữ liệu.</Text>
          <TouchableOpacity style={[styles.retryBtn, { backgroundColor: accent }]} onPress={() => { setLoading(true); load(0); }}>
            <Text style={styles.retryText}>Thử lại</Text>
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(0); }} colors={[accent]} />}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 16 }} color={accent} /> : null}
          ListEmptyComponent={<View style={styles.center}><Text style={styles.emptyText}>{emptyText}</Text></View>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1F2937' },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1,
    borderColor: '#E5E7EB', paddingHorizontal: 12, height: 44, marginHorizontal: 16, marginBottom: 10,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: '#111827', paddingVertical: 0 },
  chipScroll: { maxHeight: 44, marginBottom: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', marginRight: 8, height: 36, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#FFFFFF' },
  statusRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  chipSmall: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#F3F4F6' },
  chipSmallActive: { backgroundColor: '#CCFBF1' },
  chipSmallText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  chipSmallTextActive: { color: '#0F766E' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 70, paddingHorizontal: 30 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  retryBtn: { marginTop: 16, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  cardHidden: { opacity: 0.6 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#1F2937' },
  cardSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  metrics: { fontSize: 12, color: '#374151', marginTop: 4 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  badge: { fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', backgroundColor: '#E0F2FE', color: '#0369A1' },
  badgeGreen: { backgroundColor: '#D1FAE5', color: '#047857' },
  badgeRed: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  badgeGray: { backgroundColor: '#F3F4F6', color: '#4B5563' },
});