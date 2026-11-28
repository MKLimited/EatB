import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, TextInput,
  ActivityIndicator, Alert, RefreshControl, StatusBar, Image,
  KeyboardAvoidingView, Platform, ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { exerciseImageUrl, exerciseImages } from '../utils/exerciseImage';

const ALL = 'Tất cả';
const DEFAULT_WEIGHT = 60; // dùng khi hồ sơ chưa có cân nặng
const QUICK_MINUTES = [15, 30, 45, 60];

const calcBurn = (met, weight, minutes) => Math.round((Number(met) || 0) * weight * (minutes / 60));

const startOfTodayISO = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

const difficultyColor = (text) => {
  const t = String(text || '').toLowerCase();
  if (t.includes('dễ') || t.includes('easy')) return { bg: '#D1FAE5', fg: '#047857' };
  if (t.includes('khó') || t.includes('hard')) return { bg: '#FEE2E2', fg: '#B91C1C' };
  if (t) return { bg: '#FEF3C7', fg: '#B45309' };
  return { bg: '#F3F4F6', fg: '#6B7280' };
};

function WorkoutThumb({ path, size = 56 }) {
  const [failed, setFailed] = useState(false);
  const uri = exerciseImageUrl(path);
  if (!uri || failed) {
    return (
      <View style={[styles.thumbFallback, { width: size, height: size }]}>
        <Ionicons name="fitness-outline" size={22} color="#EC4899" />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[styles.thumb, { width: size, height: size }]}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function WorkoutsScreen({ navigation }) {
  const [workouts, setWorkouts] = useState([]);
  const [weight, setWeight] = useState(null);
  const [today, setToday] = useState({ minutes: 0, calories: 0, count: 0 });
  const [category, setCategory] = useState(ALL);
  const [muscle, setMuscle] = useState(ALL);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selected, setSelected] = useState(null);
  const [minutes, setMinutes] = useState('30');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [workoutRes, profileRes, logRes] = await Promise.all([
        supabase.from('workouts').select('*').eq('is_active', true).order('category').order('title'),
        supabase.from('profiles').select('weight').eq('id', user.id).maybeSingle(),
        supabase.from('user_workout_logs')
          .select('duration_minutes, calories_burned')
          .eq('user_id', user.id)
          .gte('logged_at', startOfTodayISO()),
      ]);

      if (workoutRes.error) throw workoutRes.error;
      setWorkouts(workoutRes.data ?? []);
      setWeight(profileRes.data?.weight ?? null);

      const logs = logRes.data ?? [];
      setToday({
        minutes: logs.reduce((s, l) => s + (l.duration_minutes || 0), 0),
        calories: Math.round(logs.reduce((s, l) => s + (l.calories_burned || 0), 0)),
        count: logs.length,
      });
    } catch (err) {
      console.log('Lỗi tải bài tập:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const categories = useMemo(() => {
    const set = new Set(workouts.map((w) => w.category).filter(Boolean));
    return [ALL, ...set];
  }, [workouts]);

  const muscles = useMemo(() => {
    const set = new Set(workouts.map((w) => w.target_muscle).filter(Boolean));
    return [ALL, ...set];
  }, [workouts]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workouts.filter(
      (w) =>
        (category === ALL || w.category === category) &&
        (muscle === ALL || w.target_muscle === muscle) &&
        (!q || `${w.title} ${w.title_vi || ''}`.toLowerCase().includes(q))
    );
  }, [workouts, category, muscle, search]);

  const effectiveWeight = weight || DEFAULT_WEIGHT;
  const parsedMinutes = parseInt(minutes, 10);
  const minutesValid = Number.isInteger(parsedMinutes) && parsedMinutes >= 1 && parsedMinutes <= 600;
  const previewBurn = selected && minutesValid ? calcBurn(selected.met_value, effectiveWeight, parsedMinutes) : 0;

  const openLogModal = (workout) => {
    setSelected(workout);
    setMinutes('30');
  };

  const handleSave = async () => {
    if (!selected) return;
    if (!minutesValid) {
      Alert.alert('Thời gian chưa hợp lệ', 'Vui lòng nhập số phút từ 1 đến 600.');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Thông báo', 'Vui lòng đăng nhập lại.');
        return;
      }

      const burned = calcBurn(selected.met_value, effectiveWeight, parsedMinutes);
      const { error } = await supabase.from('user_workout_logs').insert({
        user_id: user.id,
        workout_id: selected.id,
        duration_minutes: parsedMinutes,
        calories_burned: burned,
      });
      if (error) throw error;

      setSelected(null);
      Alert.alert('Đã ghi nhận 💪', `${selected.title_vi || selected.title}: ${parsedMinutes} phút, khoảng ${burned} kcal.`);
      loadData();
    } catch (err) {
      console.log('Lỗi lưu buổi tập:', err.message);
      Alert.alert('Lỗi', 'Không thể lưu buổi tập lúc này.');
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({ item }) => {
    const diff = difficultyColor(item.difficulty);
    return (
      <TouchableOpacity style={styles.card} onPress={() => openLogModal(item)} activeOpacity={0.8}>
        <View style={styles.iconBox}>
          <WorkoutThumb path={item.image_path} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{item.title_vi || item.title}</Text>
          <View style={styles.tagRow}>
            {!!item.category && <Text style={styles.tag}>{item.category}</Text>}
            {!!item.target_muscle && <Text style={styles.tag}>🎯 {item.target_muscle}</Text>}
            {!!item.difficulty && (
              <Text style={[styles.tag, { backgroundColor: diff.bg, color: diff.fg }]}>{item.difficulty}</Text>
            )}
          </View>
        </View>
        <View style={styles.addBtn}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={20} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tập luyện</Text>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.navigate('HistoryScreen')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="time-outline" size={20} color="#1F2937" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#EC4899" />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={15}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#EC4899']} />}
          ListHeaderComponent={
            <View>
              {/* Tổng kết hôm nay */}
              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Hôm nay bạn đã tập</Text>
                <View style={styles.summaryRow}>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryValue}>{today.minutes}</Text>
                    <Text style={styles.summaryLabel}>phút</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryValue}>{today.calories}</Text>
                    <Text style={styles.summaryLabel}>kcal đã đốt</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryValue}>{today.count}</Text>
                    <Text style={styles.summaryLabel}>buổi tập</Text>
                  </View>
                </View>
              </View>

              {/* Tìm kiếm */}
              <View style={styles.searchBox}>
                <Ionicons name="search" size={18} color="#9CA3AF" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Tìm bài tập (VD: squat, push-up)"
                  placeholderTextColor="#9CA3AF"
                  value={search}
                  onChangeText={setSearch}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                />
                {!!search && (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <Ionicons name="close-circle" size={18} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Bộ lọc theo loại */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                {categories.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.chip, category === c && styles.chipActive]}
                    onPress={() => setCategory(c)}
                  >
                    <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Bộ lọc theo nhóm cơ */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                {muscles.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.chipSmall, muscle === m && styles.chipSmallActive]}
                    onPress={() => setMuscle(m)}
                  >
                    <Text style={[styles.chipSmallText, muscle === m && styles.chipSmallTextActive]}>
                      {m === ALL ? 'Mọi nhóm cơ' : `🎯 ${m}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.resultCount}>{visible.length} bài tập</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="barbell-outline" size={50} color="#D1D5DB" />
              <Text style={styles.emptyText}>
                {workouts.length === 0 ? 'Chưa có bài tập nào' : 'Không tìm thấy bài tập phù hợp'}
              </Text>
            </View>
          }
        />
      )}

      {/* Hộp thoại ghi nhận buổi tập */}
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selected?.title_vi || selected?.title}</Text>
              <TouchableOpacity onPress={() => setSelected(null)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {exerciseImages(selected).length > 0 && (
              <View style={styles.photoRow}>
                {exerciseImages(selected).map((uri, idx) => (
                  <Image key={uri} source={{ uri }} style={styles.photo} resizeMode="contain" accessibilityLabel={`Ảnh minh họa ${idx + 1}`} />
                ))}
              </View>
            )}
            {!!selected?.difficulty && (
              <Text style={styles.modalMeta}>
                {[selected.category, selected.target_muscle && `🎯 ${selected.target_muscle}`, selected.difficulty].filter(Boolean).join('  •  ')}
              </Text>
            )}

            <Text style={styles.fieldLabel}>Thời gian tập (phút)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              maxLength={3}
              value={minutes}
              onChangeText={setMinutes}
            />
            <View style={styles.quickRow}>
              {QUICK_MINUTES.map((m) => (
                <TouchableOpacity key={m} style={styles.quickChip} onPress={() => setMinutes(String(m))}>
                  <Text style={styles.quickText}>{m}'</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.previewBox}>
              <Text style={styles.previewValue}>≈ {previewBurn} kcal</Text>
              <Text style={styles.previewNote}>
                {weight
                  ? `Tính theo cân nặng ${weight} kg trong hồ sơ`
                  : `Hồ sơ chưa có cân nặng, tạm tính theo ${DEFAULT_WEIGHT} kg`}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, (!minutesValid || saving) && { opacity: 0.5 }]}
              onPress={handleSave}
              disabled={!minutesValid || saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Ghi nhận buổi tập</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1F2937' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 60 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14 },
  listContainer: { paddingHorizontal: 16, paddingBottom: 40 },

  summaryCard: { backgroundColor: '#FDF2F8', borderRadius: 20, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#FBCFE8' },
  summaryTitle: { fontSize: 14, fontWeight: '700', color: '#9D174D', marginBottom: 10 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: 24, fontWeight: '800', color: '#1F2937' },
  summaryLabel: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14,
    borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 12, height: 46, marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#111827', marginLeft: 8, paddingVertical: 0 },
  chipScroll: { marginBottom: 10 },
  chipSmall: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#F3F4F6', marginRight: 8,
  },
  chipSmallActive: { backgroundColor: '#FBCFE8' },
  chipSmallText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  chipSmallTextActive: { color: '#9D174D' },
  resultCount: { fontSize: 12, color: '#9CA3AF', marginBottom: 8, marginLeft: 2 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#E5E7EB', marginRight: 8,
  },
  chipActive: { backgroundColor: '#EC4899', borderColor: '#EC4899' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#FFFFFF' },

  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16,
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9',
  },
  iconBox: { marginRight: 12 },
  thumb: { borderRadius: 14, backgroundColor: '#F3F4F6' },
  thumbFallback: {
    borderRadius: 14, backgroundColor: '#FCE7F3', justifyContent: 'center', alignItems: 'center',
  },
  photoRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  photo: { flex: 1, height: 150, borderRadius: 14, backgroundColor: '#F3F4F6' },
  modalMeta: { fontSize: 12, color: '#6B7280', marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937', marginBottom: 6 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    fontSize: 11, fontWeight: '600', color: '#4B5563', backgroundColor: '#F3F4F6',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden',
  },
  addBtn: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: '#EC4899',
    justifyContent: 'center', alignItems: 'center', marginLeft: 8,
  },

  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { flex: 1, fontSize: 18, fontWeight: '800', color: '#1F2937', marginRight: 10 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: {
    height: 52, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, paddingHorizontal: 16, fontSize: 18, fontWeight: '700', color: '#111827',
  },
  quickRow: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 16 },
  quickChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, backgroundColor: '#F3F4F6' },
  quickText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  previewBox: { backgroundColor: '#FDF2F8', borderRadius: 14, padding: 14, alignItems: 'center', marginBottom: 16 },
  previewValue: { fontSize: 22, fontWeight: '800', color: '#BE185D' },
  previewNote: { fontSize: 12, color: '#6B7280', marginTop: 4, textAlign: 'center' },
  saveBtn: { backgroundColor: '#EC4899', height: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});