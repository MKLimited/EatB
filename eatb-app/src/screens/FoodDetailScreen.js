import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, Linking, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from './supabase';
import { todayLocal } from '../utils/date';
import { markMealEaten } from '../utils/foodLog';
import { addGroceryItems } from '../utils/grocery';

export default function FoodDetailScreen({ route, navigation }) {
  const { food, mealType } = route.params;
  const [isLiked, setIsLiked] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const [isEaten, setIsEaten] = useState(false);
  const [isMarking, setIsMarking] = useState(false);
  const [isAddingGrocery, setIsAddingGrocery] = useState(false);

  const name = food.name_vi || food.name || food.Name || 'Món ăn dinh dưỡng';
  const calories = food.calories || food.Calories || 0;
  const protein = food.protein || food.Protein || 0;
  const carbs = food.carbs || food.Carbs || 0;
  const fat = food.fat || food.Fat || 0;
  const category = food.category || 'Món ăn';
  const isVegan = food.is_vegan ?? false;
  
  const ingredientList = String(food.ingredients || '')
    .split(/,\s*(?=[\d¼½¾⅐-⅞])/)
    .map((x) => x.trim())
    .filter(Boolean);
  const recipeUrl = food.recipe_url || food.url || '';

  const imageUrl = food.image_url || food.image || 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=800';

  useEffect(() => {
    checkIfLiked();
    checkIfEaten();
  }, []);

  const checkIfLiked = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('user_food_logs')
        .select('id')
        .eq('user_id', user.id)
        .eq('food_id', food.id)
        .eq('is_liked', true)
        .limit(1);

      if (data && data.length > 0) setIsLiked(true);
    } catch (err) {
      console.log('Lỗi kiểm tra thả tim:', err);
    }
  };

  const checkIfEaten = async () => {
    if (!mealType) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('user_food_logs')
        .select('id')
        .eq('user_id', user.id)
        .eq('food_id', food.id)
        .eq('log_date', todayLocal())
        .eq('meal_type', mealType)
        .eq('is_eaten', true)
        .limit(1);

      if (data && data.length > 0) setIsEaten(true);
    } catch (err) {
      console.log('Lỗi kiểm tra đã ăn:', err);
    }
  };

  const toggleLike = async () => {
    setIsLiking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Thông báo', 'Vui lòng đăng nhập để lưu món ăn yêu thích!');
        return;
      }

      const newLiked = !isLiked;

      const { data: updated, error } = await supabase
        .from('user_food_logs')
        .update({ is_liked: newLiked })
        .eq('user_id', user.id)
        .eq('food_id', food.id)
        .select('id');
      if (error) throw error;

      if (newLiked && (!updated || updated.length === 0)) {
        const { error: insErr } = await supabase.from('user_food_logs').insert({
          user_id: user.id,
          food_id: food.id,
          meal_type: 'other',
          log_date: todayLocal(),
          is_liked: true,
        });
        if (insErr) throw insErr;
      }

      setIsLiked(newLiked);
    } catch (err) {
      console.log('Lỗi thả tim:', err.message);
      Alert.alert('Lỗi', 'Không thể lưu tương tác.');
    } finally {
      setIsLiking(false);
    }
  };

  const handleAddToGrocery = async () => {
    if (ingredientList.length === 0) {
      Alert.alert('Thông báo', 'Món này chưa có danh sách nguyên liệu.');
      return;
    }
    setIsAddingGrocery(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Thông báo', 'Vui lòng đăng nhập để dùng danh sách mua sắm.');
        return;
      }
      const { added, skipped } = await addGroceryItems(user.id, ingredientList, food.id);
      Alert.alert(
        'Đã thêm vào danh sách mua sắm 🛒',
        skipped > 0 ? `Thêm ${added} nguyên liệu mới (${skipped} mục đã có sẵn).` : `Thêm ${added} nguyên liệu.`
      );
    } catch (err) {
      console.log('Lỗi thêm vào danh sách mua sắm:', err.message);
      Alert.alert('Lỗi', 'Không thể thêm vào danh sách mua sắm lúc này.');
    } finally {
      setIsAddingGrocery(false);
    }
  };

  const handleMarkEaten = async () => {
    if (!mealType || isEaten) return;
    setIsMarking(true);
    try {
      await markMealEaten(food.id, mealType);
      setIsEaten(true);
    } catch (err) {
      console.log('Lỗi ghi nhận bữa ăn:', err.message);
      Alert.alert('Lỗi', 'Không thể ghi nhận bữa ăn.');
    } finally {
      setIsMarking(false);
    }
  };

  const openRecipeLink = () => {
    if (recipeUrl && recipeUrl.trim() !== '') {
      Linking.openURL(recipeUrl).catch(() => Alert.alert('Lỗi', 'Không thể mở đường dẫn này!'));
    } else {
      Alert.alert('Thông báo', 'Món này hiện chưa có link công thức bên ngoài.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.imageContainer}>
          <Image source={{ uri: imageUrl }} style={styles.image} />
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.likeBtn} onPress={toggleLike} disabled={isLiking}>
            {isLiking ? (
              <ActivityIndicator size="small" color="#EF4444" />
            ) : (
              <Ionicons name={isLiked ? "heart" : "heart-outline"} size={24} color={isLiked ? "#EF4444" : "#374151"} />
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>{name}</Text>
          </View>

          <View style={styles.badgeRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{category}</Text>
            </View>
            {isVegan && (
              <View style={styles.veganBadge}>
                <Text style={styles.veganText}>🌱 Món Chay</Text>
              </View>
            )}
          </View>

          {/* Bảng phân tích dinh dưỡng Macro */}
          <Text style={styles.sectionTitle}>📊 Giá trị Dinh dưỡng (Macro)</Text>
          <View style={styles.macroGrid}>
            <View style={[styles.macroCard, { backgroundColor: '#FEF3C7' }]}>
              <Text style={styles.macroValue}>🔥 {calories}</Text>
              <Text style={styles.macroLabel}>Kcal</Text>
            </View>
            <View style={[styles.macroCard, { backgroundColor: '#E0E7FF' }]}>
              <Text style={styles.macroValue}>🥩 {protein}g</Text>
              <Text style={styles.macroLabel}>Protein</Text>
            </View>
            <View style={[styles.macroCard, { backgroundColor: '#D1FAE5' }]}>
              <Text style={styles.macroValue}>🍞 {carbs}g</Text>
              <Text style={styles.macroLabel}>Carbs</Text>
            </View>
            <View style={[styles.macroCard, { backgroundColor: '#FCE7F3' }]}>
              <Text style={styles.macroValue}>🥑 {fat}g</Text>
              <Text style={styles.macroLabel}>Chất béo</Text>
            </View>
          </View>

          {/* Thành phần món ăn */}
          <Text style={styles.sectionTitle}>🛒 Thành phần nguyên liệu</Text>
          <View style={styles.card}>
            <Text style={styles.paragraph}>
              {ingredientList.length
                ? ingredientList.map((i) => `• ${i}`).join('\n')
                : 'Đang cập nhật nguyên liệu...'}
            </Text>
            {ingredientList.length > 0 && (
              <TouchableOpacity style={styles.groceryBtn} onPress={handleAddToGrocery} disabled={isAddingGrocery}>
                {isAddingGrocery ? (
                  <ActivityIndicator color="#B45309" />
                ) : (
                  <Text style={styles.groceryBtnText}>🛒 Thêm vào danh sách mua sắm</Text>
                )}
              </TouchableOpacity>
            )}
          </View>

          <View style={{ height: mealType ? 170 : 100 }} />
        </View>
      </ScrollView>

      {/* Nút bấm nổi bên dưới để mở công thức */}
      <View style={styles.bottomBar}>
        {mealType && (
          <TouchableOpacity
            style={[styles.eatBtn, isEaten && styles.eatBtnDone]}
            onPress={handleMarkEaten}
            disabled={isMarking || isEaten}
          >
            {isMarking ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.eatBtnText}>
                {isEaten ? '✅ Đã ghi nhận bữa này' : 'Tôi đã ăn món này'}
              </Text>
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[styles.openWebBtn, mealType && { marginTop: 10 }]} onPress={openRecipeLink}>
          <Ionicons name="globe-outline" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.openWebText}>Xem Hướng Dẫn Chi Tiết</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  imageContainer: { position: 'relative', width: '100%', height: 280 },
  image: { width: '100%', height: '100%', resizeMode: 'cover' },
  backBtn: { position: 'absolute', top: 50, left: 16, backgroundColor: 'rgba(0,0,0,0.5)', padding: 10, borderRadius: 20 },
  likeBtn: { position: 'absolute', top: 50, right: 16, backgroundColor: '#FFFFFF', padding: 10, borderRadius: 20, elevation: 4 },
  
  content: { padding: 20, backgroundColor: '#F9FAFB', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: '#111827', flex: 1 },
  
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  categoryBadge: { backgroundColor: '#ECFDF5', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#10B981' },
  categoryText: { color: '#059669', fontWeight: '700', fontSize: 12 },
  veganBadge: { backgroundColor: '#D1FAE5', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8 },
  veganText: { color: '#047857', fontWeight: '700', fontSize: 12 },
  
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#374151', marginBottom: 12, marginTop: 10 },
  macroGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 16 },
  macroCard: { flex: 1, padding: 12, borderRadius: 12, alignItems: 'center' },
  macroValue: { fontSize: 14, fontWeight: '800', color: '#1F2937' },
  macroLabel: { fontSize: 11, color: '#6B7280', marginTop: 2, fontWeight: '600' },
  
  card: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB' },
  paragraph: { fontSize: 14, lineHeight: 22, color: '#4B5563' },
  
  bottomBar: { position: 'absolute', bottom: 0, width: '100%', padding: 16, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderColor: '#E5E7EB' },
  openWebBtn: { backgroundColor: '#10B981', paddingVertical: 14, borderRadius: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  openWebText: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
  eatBtn: { backgroundColor: '#10B981', height: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  eatBtnDone: { backgroundColor: '#9CA3AF' },
  groceryBtn: { marginTop: 14, backgroundColor: '#FEF3C7', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  groceryBtnText: { color: '#B45309', fontSize: 14, fontWeight: '700' },
  eatBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' }
});