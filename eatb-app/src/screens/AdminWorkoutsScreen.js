import React from 'react';
import CatalogList from '../components/CatalogList';

export const WORKOUT_CATEGORIES = ['Cardio', 'Sức mạnh', 'HIIT', 'Yoga & Giãn cơ', 'Thể thao'];
export const WORKOUT_MUSCLES = ['Ngực', 'Lưng', 'Vai', 'Tay', 'Bụng', 'Chân', 'Toàn thân'];
export const WORKOUT_DIFFICULTIES = ['Dễ', 'Trung bình', 'Khó'];

const describe = (w) => ({
  title: w.title_vi || w.title,
  subtitle: w.title_vi ? w.title : null,
  metrics: `MET ${w.met_value ?? '–'} · ${w.target_muscle || '–'} · ${w.difficulty || '–'}`,
  badges: [{ text: w.category || 'Chưa có danh mục' }],
});

export default function AdminWorkoutsScreen({ navigation }) {
  return (
    <CatalogList
      navigation={navigation}
      title="Bài tập"
      rpcName="admin_list_workouts"
      permission="workouts"
      categories={WORKOUT_CATEGORIES}
      describe={describe}
      editRoute="AdminWorkoutEdit"
      searchPlaceholder="Tìm theo tên tiếng Anh hoặc tiếng Việt"
      emptyText="Không có bài tập phù hợp."
      accent="#EC4899"
    />
  );
}