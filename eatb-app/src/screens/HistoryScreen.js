import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, FlatList, TouchableOpacity,
  ActivityIndicator, SafeAreaView, RefreshControl, StatusBar, Platform
} from 'react-native';
import { supabase } from './supabase';
import { Ionicons } from '@expo/vector-icons';

export default function HistoryScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('food'); // 'food' hoặc 'workout'
  const [foodLogs, setFoodLogs] = useState([]);
  const [workoutLogs, setWorkoutLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchHistoryData();
  }, [activeTab]);

  const fetchHistoryData = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (activeTab === 'food') {
        const { data, error } = await supabase
          .from('user_food_logs')
          .select('*, foods(name, name_vi, calories, category)')
          .eq('user_id', user.id)
          .or('is_eaten.eq.true,is_liked.eq.true')
          .order('logged_at', { ascending: false })
          .limit(100); // chỉ tải 100 mục gần nhất (bản cũ tải toàn bộ lịch sử)

        if (error) throw error;
        setFoodLogs(data || []);
      } else {
        const { data, error } = await supabase
          .from('user_workout_logs')
          .select('*, workouts(title, title_vi, category)')
          .eq('user_id', user.id)
          .order('logged_at', { ascending: false })
          .limit(100); // chỉ tải 100 mục gần nhất (bản cũ tải toàn bộ lịch sử)

        if (error) throw error;
        setWorkoutLogs(data || []);
      }
    } catch (error) {
      console.error("Lỗi lấy lịch sử:", error.message);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistoryData();
  };

  const formatDate = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const day = date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return `${time} - ${day}`;
  };

  const getMealTypeName = (type) => {
    switch (type?.toLowerCase()) {
      case 'breakfast': return 'Bữa sáng 🍳';
      case 'lunch': return 'Bữa trưa 🥗';
      case 'dinner': return 'Bữa tối 🍲';
      default: return 'Bữa phụ 🍎';
    }
  };

  const renderFoodItem = ({ item }) => (
    <View style={styles.card}>
      <View style={[styles.iconBox, { backgroundColor: '#ECFDF5' }]}>
        <Ionicons name="restaurant-outline" size={22} color="#10B981" />
      </View>
      <View style={styles.cardContent}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.mealBadge}>
            {item.is_eaten ? getMealTypeName(item.meal_type) : 'Món yêu thích ❤️'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {item.is_eaten && <Ionicons name="checkmark-circle" size={16} color="#10B981" />}
            {item.is_liked && <Ionicons name="heart" size={16} color="#EF4444" />}
          </View>
        </View>
        <Text style={styles.cardTitle}>
          {item.foods?.name_vi || item.foods?.name || `Món ăn #${item.food_id}`}
        </Text>
        <View style={styles.cardFooterRow}>
          <Text style={styles.cardSubtitle}>
            {item.foods?.calories ? `${Math.round(item.foods.calories)} kcal` : ''}
          </Text>
          <Text style={styles.timeText}>{formatDate(item.logged_at)}</Text>
        </View>
      </View>
    </View>
  );

  const renderWorkoutItem = ({ item }) => (
    <View style={styles.card}>
      <View style={[styles.iconBox, { backgroundColor: '#FCE7F3' }]}>
        <Ionicons name="fitness-outline" size={22} color="#EC4899" />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>
          {item.workouts?.title_vi || item.workouts?.title || `Bài tập #${item.workout_id}`}
        </Text>
        <View style={styles.statsRow}>
          <Text style={styles.statTag}>⏱ {item.duration_minutes || 0} phút</Text>
          <Text style={styles.statTag}>🔥 {item.calories_burned || 0} kcal</Text>
        </View>
        <Text style={[styles.timeText, { marginTop: 4 }]}>{formatDate(item.logged_at)}</Text>
      </View>
    </View>
  );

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
        <Text style={styles.headerTitle}>Lịch sử hoạt động</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs chuyển đổi */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'food' && styles.activeTab]}
          onPress={() => setActiveTab('food')}
          activeOpacity={0.8}
        >
          <Ionicons name="fast-food-outline" size={18} color={activeTab === 'food' ? '#2D8A6E' : '#6B7280'} />
          <Text style={[styles.tabText, activeTab === 'food' && styles.activeTabText]}>Món ăn AI</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'workout' && styles.activeTab]}
          onPress={() => setActiveTab('workout')}
          activeOpacity={0.8}
        >
          <Ionicons name="barbell-outline" size={18} color={activeTab === 'workout' ? '#2D8A6E' : '#6B7280'} />
          <Text style={[styles.tabText, activeTab === 'workout' && styles.activeTabText]}>Tập luyện</Text>
        </TouchableOpacity>
      </View>

      {/* Danh sách */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2D8A6E" />
        </View>
      ) : (
        <FlatList
          data={activeTab === 'food' ? foodLogs : workoutLogs}
          keyExtractor={(item) => item.id.toString()}
          renderItem={activeTab === 'food' ? renderFoodItem : renderWorkoutItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2D8A6E']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="time-outline" size={50} color="#D1D5DB" />
              <Text style={styles.emptyText}>Chưa có lịch sử được ghi nhận</Text>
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 20) + 10 : 12,
    paddingBottom: 15,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF',
    justifyContent: 'center', alignItems: 'center', elevation: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  tabContainer: {
    flexDirection: 'row', marginHorizontal: 20, marginBottom: 15,
    backgroundColor: '#E2E8F0', borderRadius: 14, padding: 4
  },
  tabButton: {
    flex: 1, flexDirection: 'row', height: 40, alignItems: 'center',
    justifyContent: 'center', borderRadius: 10, gap: 6
  },
  activeTab: { backgroundColor: '#FFF', elevation: 2 },
  tabText: { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  activeTabText: { color: '#2D8A6E', fontWeight: '700' },
  listContainer: { paddingHorizontal: 20, paddingBottom: 30 },
  card: {
    flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 16, padding: 14,
    marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 6, alignItems: 'center'
  },
  iconBox: { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardContent: { flex: 1 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  mealBadge: { fontSize: 12, fontWeight: '700', color: '#059669' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937', marginVertical: 2 },
  cardFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  cardSubtitle: { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  timeText: { fontSize: 11, color: '#9CA3AF' },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  statTag: { fontSize: 12, fontWeight: '600', color: '#4B5563', backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 60, gap: 10 },
  emptyText: { fontSize: 14, color: '#9CA3AF', fontWeight: '500' }
});