import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator,
  Alert, RefreshControl, StatusBar, Keyboard
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { todayLocal } from '../utils/date';
import { addGroceryItems, planIngredientLines, replacePlanItems } from '../utils/grocery';
import { consolidateIngredients } from '../utils/ingredients';

export default function GroceryListScreen({ navigation }) {
  const [userId, setUserId] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [busy, setBusy] = useState(false);

  const loadItems = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      const { data, error } = await supabase
        .from('grocery_items')
        .select('*')
        .eq('user_id', user.id)
        .order('is_checked', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(300);
      if (error) throw error;
      setItems(data ?? []);
    } catch (err) {
      console.log('Lỗi tải danh sách mua sắm:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadItems(); }, [loadItems]));

  const toBuy = useMemo(() => items.filter((i) => !i.is_checked), [items]);
  const bought = useMemo(() => items.filter((i) => i.is_checked), [items]);

  const rows = useMemo(() => {
    const out = [];
    if (toBuy.length > 0) out.push({ type: 'header', key: 'h-buy', title: `Cần mua (${toBuy.length})` });
    toBuy.forEach((i) => out.push({ type: 'item', key: `i-${i.id}`, item: i }));
    if (bought.length > 0) out.push({ type: 'header', key: 'h-bought', title: `Đã mua (${bought.length})`, clearable: true });
    bought.forEach((i) => out.push({ type: 'item', key: `i-${i.id}`, item: i }));
    return out;
  }, [toBuy, bought]);

  const handleAdd = async () => {
    const name = newItem.trim();
    if (!name || !userId) return;
    setBusy(true);
    try {
      const { added } = await addGroceryItems(userId, [name]);
      if (added === 0) {
        Alert.alert('Đã có trong danh sách', `"${name}" đang nằm trong mục Cần mua.`);
      } else {
        setNewItem('');
        Keyboard.dismiss();
        await loadItems();
      }
    } catch (err) {
      console.log('Lỗi thêm món:', err.message);
      Alert.alert('Lỗi', 'Không thể thêm vào danh sách lúc này.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddFromPlan = async () => {
    if (!userId) return;
    setBusy(true);
    try {
      const today = todayLocal();
      const { data, error } = await supabase
        .from('meal_plans')
        .select('breakfast, lunch, dinner')
        .eq('user_id', userId)
        .eq('date', today)
        .order('id', { ascending: false })
        .limit(1);
      if (error) throw error;

      const plan = data?.[0];
      const mealCount = plan ? ['breakfast', 'lunch', 'dinner'].filter((m) => plan[m]).length : 0;
      if (mealCount === 0) {
        Alert.alert('Chưa có thực đơn', 'Hôm nay bạn chưa có thực đơn. Hãy vào tab Food để nhờ AI lên thực đơn trước nhé.');
        return;
      }

      const run = async () => {
        setBusy(true);
        try {
          const lines = planIngredientLines(plan);
          const merged = consolidateIngredients(lines);
          const result = await replacePlanItems(userId, today, merged);
          Alert.alert(
            'Đã gom nguyên liệu 🛒',
            `${lines.length} dòng nguyên liệu của ${mealCount} bữa được gom thành ${merged.length} mục` +
              (result.merged > 0 ? ` (cộng dồn ${result.merged} loại trùng).` : '.')
          );
          await loadItems();
        } catch (err) {
          console.log('Lỗi gom nguyên liệu:', err.message);
          Alert.alert('Lỗi', 'Không thể gom nguyên liệu lúc này.');
        } finally {
          setBusy(false);
        }
      };

      if (mealCount < 3) {
        Alert.alert(
          'Thực đơn chưa đủ 3 bữa',
          `Hôm nay mới có ${mealCount}/3 bữa. Nên lên đủ 3 bữa rồi hãy gom để danh sách mua sắm đầy đủ.`,
          [
            { text: 'Để sau', style: 'cancel' },
            { text: 'Vẫn gom', onPress: run },
          ]
        );
        return;
      }
      await run();
    } catch (err) {
      console.log('Lỗi đọc thực đơn:', err.message);
      Alert.alert('Lỗi', 'Không thể đọc thực đơn lúc này.');
    } finally {
      setBusy(false);
    }
  };

  const toggleItem = async (item) => {
    const next = !item.is_checked;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_checked: next } : i)));
    const { error } = await supabase.from('grocery_items').update({ is_checked: next }).eq('id', item.id);
    if (error) {
      console.log('Lỗi cập nhật:', error.message);
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_checked: !next } : i)));
      Alert.alert('Lỗi', 'Không thể cập nhật mục này.');
    }
  };

  const deleteItem = async (item) => {
    const { error } = await supabase.from('grocery_items').delete().eq('id', item.id);
    if (error) {
      Alert.alert('Lỗi', 'Không thể xóa mục này.');
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  };

  const clearBought = () => {
    Alert.alert('Xóa mục đã mua', `Xóa ${bought.length} mục đã mua khỏi danh sách?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('grocery_items').delete().eq('user_id', userId).eq('is_checked', true);
          if (error) {
            Alert.alert('Lỗi', 'Không thể xóa lúc này.');
            return;
          }
          setItems((prev) => prev.filter((i) => !i.is_checked));
        },
      },
    ]);
  };

  const renderRow = ({ item: row }) => {
    if (row.type === 'header') {
      return (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{row.title}</Text>
          {row.clearable && (
            <TouchableOpacity onPress={clearBought}>
              <Text style={styles.clearText}>Xóa mục đã mua</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }
    const item = row.item;
    return (
      <View style={styles.itemRow}>
        <TouchableOpacity style={styles.itemMain} onPress={() => toggleItem(item)} activeOpacity={0.7}>
          <Ionicons
            name={item.is_checked ? 'checkmark-circle' : 'ellipse-outline'}
            size={24}
            color={item.is_checked ? '#10B981' : '#9CA3AF'}
          />
          <Text style={[styles.itemText, item.is_checked && styles.itemTextDone]}>{item.name}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => deleteItem(item)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="trash-outline" size={20} color="#9CA3AF" />
        </TouchableOpacity>
      </View>
    );
  };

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
        <Text style={styles.headerTitle}>Danh sách mua sắm</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Ô thêm món */}
      <View style={styles.addRow}>
        <TextInput
          style={styles.addInput}
          placeholder="Thêm món cần mua (VD: 500g ức gà)"
          placeholderTextColor="#9CA3AF"
          value={newItem}
          onChangeText={setNewItem}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
          maxLength={200}
        />
        <TouchableOpacity
          style={[styles.addBtn, (!newItem.trim() || busy) && { opacity: 0.5 }]}
          onPress={handleAdd}
          disabled={!newItem.trim() || busy}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.planBtn} onPress={handleAddFromPlan} disabled={busy} activeOpacity={0.8}>
        <Ionicons name="restaurant-outline" size={18} color="#B45309" />
        <Text style={styles.planBtnText}>Gom nguyên liệu từ thực đơn hôm nay</Text>
      </TouchableOpacity>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F59E0B" />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={renderRow}
          contentContainerStyle={styles.listContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadItems(); }} colors={['#F59E0B']} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="cart-outline" size={50} color="#D1D5DB" />
              <Text style={styles.emptyText}>Danh sách đang trống.{'\n'}Thêm món cần mua hoặc gom nguyên liệu từ thực đơn hôm nay.</Text>
            </View>
          }
        />
      )}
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
  center: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 30 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14, textAlign: 'center', lineHeight: 21 },

  addRow: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 10 },
  addInput: {
    flex: 1, height: 48, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 14, fontSize: 14, color: '#111827',
  },
  addBtn: {
    width: 48, height: 48, borderRadius: 14, backgroundColor: '#F59E0B',
    justifyContent: 'center', alignItems: 'center', marginLeft: 10,
  },
  planBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginHorizontal: 16, marginBottom: 6,
    paddingVertical: 12, borderRadius: 14, backgroundColor: '#FEF3C7',
  },
  planBtnText: { marginLeft: 8, fontSize: 13, fontWeight: '700', color: '#B45309' },

  listContainer: { paddingHorizontal: 16, paddingBottom: 40 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5 },
  clearText: { fontSize: 12, fontWeight: '600', color: '#EF4444' },
  itemRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14,
    paddingVertical: 14, paddingHorizontal: 14, marginBottom: 8, borderWidth: 1, borderColor: '#F1F5F9',
  },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 10 },
  itemText: { flex: 1, marginLeft: 12, fontSize: 14, color: '#1F2937', lineHeight: 20 },
  itemTextDone: { color: '#9CA3AF', textDecorationLine: 'line-through' },
});