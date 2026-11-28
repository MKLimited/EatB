import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import CatalogForm from '../components/CatalogForm';
import { supabase } from './supabase';
import { WORKOUT_CATEGORIES, WORKOUT_MUSCLES, WORKOUT_DIFFICULTIES } from './AdminWorkoutsScreen';

const FIELDS = [
  { key: 'title', label: 'Tên bài tập (tiếng Anh)', type: 'text', required: true, min: 2, max: 200, hint: 'Mỗi tên chỉ được dùng một lần.' },
  { key: 'title_vi', label: 'Tên tiếng Việt', type: 'text', max: 200, hint: 'Nếu có, app sẽ hiển thị tên này thay cho tên tiếng Anh.' },
  { key: 'category', label: 'Loại bài tập', type: 'choice', required: true, options: WORKOUT_CATEGORIES },
  { key: 'met_value', label: 'MET (cường độ)', type: 'number', required: true, min: 1, max: 20, hint: 'Calo đốt = MET × cân nặng (kg) × số giờ tập. Giá trị thường gặp: đi bộ 3.5, chạy bộ 8 đến 10, yoga 2.5.' },
  { key: 'target_muscle', label: 'Nhóm cơ chính', type: 'choice', required: true, options: WORKOUT_MUSCLES },
  { key: 'difficulty', label: 'Độ khó', type: 'choice', required: true, options: WORKOUT_DIFFICULTIES },
];

const imageUrl = (path) => (path ? supabase.storage.from('exercise-images').getPublicUrl(path).data?.publicUrl ?? null : null);

const extra = (w) => {
  const urls = [w.image_path, w.image_path_peak].map(imageUrl).filter(Boolean);
  return (
    <View style={styles.box}>
      {urls.length > 0 ? (
        <View style={styles.row}>
          {urls.map((u) => <Image key={u} source={{ uri: u }} style={styles.photo} resizeMode="contain" />)}
        </View>
      ) : (
        <Text style={styles.note}>Bài tập này chưa có ảnh minh họa.</Text>
      )}
      <Text style={styles.note}>Đã được ghi nhận {w.sessions_total ?? 0} buổi tập.</Text>
    </View>
  );
};

export default function AdminWorkoutEditScreen({ navigation, route }) {
  return (
    <CatalogForm
      navigation={navigation}
      route={route}
      titleNew="Thêm bài tập"
      titleEdit="Sửa bài tập"
      fields={FIELDS}
      getRpc="admin_get_workout"
      saveRpc="admin_save_workout"
      hideAction="workout_hide"
      showAction="workout_show"
      permission="workouts"
      nameKey="title"
      extra={extra}
    />
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#F1F5F9' },
  row: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  photo: { flex: 1, height: 130, borderRadius: 10, backgroundColor: '#F3F4F6' },
  note: { fontSize: 12, color: '#6B7280', textAlign: 'center' },
});