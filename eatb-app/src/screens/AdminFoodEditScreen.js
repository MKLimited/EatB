import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import CatalogForm from '../components/CatalogForm';
import { FOOD_CATEGORIES } from './AdminFoodsScreen';

const FIELDS = [
  { key: 'name', label: 'Tên món (tiếng Anh)', type: 'text', required: true, min: 2, max: 200, hint: 'Tên gốc, dùng để tìm kiếm và phân tích nguyên liệu.' },
  { key: 'name_vi', label: 'Tên tiếng Việt', type: 'text', max: 200, hint: 'Nếu có, app sẽ hiển thị tên này thay cho tên tiếng Anh.' },
  { key: 'category', label: 'Danh mục', type: 'choice', required: true, options: FOOD_CATEGORIES, hint: 'Trợ lý AI chọn món theo danh mục này (bữa sáng, bữa trưa, bữa tối).' },
  { key: 'calories', label: 'Calo (kcal)', type: 'number', required: true, min: 0.01, max: 5000 },
  { key: 'protein', label: 'Đạm / Protein (g)', type: 'number', min: 0, max: 1000 },
  { key: 'carbs', label: 'Tinh bột / Carbs (g)', type: 'number', min: 0, max: 1000 },
  { key: 'fat', label: 'Chất béo (g)', type: 'number', min: 0, max: 1000 },
  { key: 'is_vegan', label: 'Món chay', type: 'toggle', hint: 'Người ăn chay chỉ được gợi ý các món có đánh dấu này.' },
  { key: 'ingredients', label: 'Nguyên liệu', type: 'multiline', max: 5000, hint: 'Mỗi nguyên liệu cách nhau bằng dấu phẩy, ví dụ: 2 cups flour, 1 lb chicken. Danh sách mua sắm dựa vào định dạng này.' },
  { key: 'recipe_url', label: 'Link công thức', type: 'text', url: true, max: 500, placeholder: 'https://...' },
];

const usage = (food) => (
  <View style={styles.usage}>
    <Text style={styles.usageText}>Đã được ăn {food.times_eaten ?? 0} lần · được thích {food.times_liked ?? 0} lần</Text>
  </View>
);

export default function AdminFoodEditScreen({ navigation, route }) {
  return (
    <CatalogForm
      navigation={navigation}
      route={route}
      titleNew="Thêm món ăn"
      titleEdit="Sửa món ăn"
      fields={FIELDS}
      getRpc="admin_get_food"
      saveRpc="admin_save_food"
      hideAction="food_hide"
      showAction="food_show"
      permission="foods"
      nameKey="name"
      extra={usage}
    />
  );
}

const styles = StyleSheet.create({
  usage: { backgroundColor: '#ECFDF5', borderRadius: 12, padding: 10, marginBottom: 14 },
  usageText: { fontSize: 12, color: '#047857', fontWeight: '600', textAlign: 'center' },
});