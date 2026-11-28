import React from 'react';
import CatalogList from '../components/CatalogList';

export const FOOD_CATEGORIES = ['Món chính', 'Món súp / Lẩu', 'Món Salad', 'Bữa sáng', 'Món tráng miệng', 'Đồ uống'];

const num = (v) => (v === null || v === undefined ? '–' : Math.round(Number(v) * 10) / 10);

const describe = (f) => ({
  title: f.name_vi || f.name,
  subtitle: f.name_vi ? f.name : null,
  metrics: `${num(f.calories)} kcal · Đạm ${num(f.protein)}g · Carbs ${num(f.carbs)}g · Béo ${num(f.fat)}g`,
  badges: [{ text: f.category || 'Chưa có danh mục' }, ...(f.is_vegan ? [{ text: 'Món chay', tone: 'green' }] : [])],
});

export default function AdminFoodsScreen({ navigation }) {
  return (
    <CatalogList
      navigation={navigation}
      title="Món ăn"
      rpcName="admin_list_foods"
      permission="foods"
      categories={FOOD_CATEGORIES}
      describe={describe}
      editRoute="AdminFoodEdit"
      searchPlaceholder="Tìm theo tên tiếng Anh hoặc tiếng Việt"
      emptyText="Không có món ăn phù hợp."
      accent="#10B981"
    />
  );
}