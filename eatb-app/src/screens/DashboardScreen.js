import React, { useState, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import { useDrawer } from './AppDrawer';
import { supabase } from './supabase';
import { todayLocal } from '../utils/date';
import { calcTargets } from '../utils/nutrition';
import { fetchEatenLogs, sumByDate, EMPTY_TOTALS } from '../utils/stats';
import { useProfile } from '../utils/useProfile';

const MEAL_NAME = { breakfast: 'bữa sáng', lunch: 'bữa trưa', dinner: 'bữa tối' };
const DEFAULT_FOOD_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=500&auto=format&fit=crop';

const getNextMeal = () => {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 16) return 'lunch';
  return 'dinner';
};

const ratio = (value, target) => (target > 0 ? Math.min(value / target, 1) : 0);

export default function DashboardScreen({ navigation }) {
  const { openDrawer } = useDrawer();
  const { profile, settings, displayName, reload } = useProfile();

  const [totals, setTotals] = useState(EMPTY_TOTALS);
  const [plan, setPlan] = useState(null);

  const loadData = useCallback(async () => {
    const { user } = await reload();
    if (!user) return;
    try {
      const today = todayLocal();
      const rows = await fetchEatenLogs(user.id, today, today);
      setTotals(sumByDate(rows)[today] ?? EMPTY_TOTALS);

      const { data } = await supabase
        .from('meal_plans')
        .select('breakfast, lunch, dinner')
        .eq('user_id', user.id)
        .eq('date', today)
        .order('id', { ascending: false })
        .limit(1);
      setPlan(data?.[0] ?? null);
    } catch (err) {
      console.log('Lỗi tải dữ liệu trang chủ:', err.message);
    }
  }, [reload]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const targets = calcTargets(profile, settings);
  const percent = targets.calories > 0 ? Math.round((totals.calories / targets.calories) * 100) : 0;
  const bars = [
    ratio(totals.calories, targets.calories),
    ratio(totals.protein, targets.protein),
    ratio(totals.carbs, targets.carbs),
    ratio(totals.fat, targets.fat),
  ];

  const nextMeal = getNextMeal();
  const nextFood = plan?.[nextMeal] ?? null;

  const handleSuggestionPress = () => {
    if (nextFood) {
      navigation.navigate('FoodDetail', { food: nextFood, mealType: nextMeal });
    } else {
      navigation.navigate('Food');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* --- HEADER SECTION --- */}
        <View style={styles.header}>
          <View style={styles.userInfo}>
            {/* 🌟 3. BỌC ANH AVATAR VÀO NÚT BẤM MỞ DRAWER */}
            <TouchableOpacity onPress={openDrawer} activeOpacity={0.7}>
              {profile?.avatar_url ? (
                <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitial}>{displayName.charAt(0).toUpperCase()}</Text>
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.greetingText}>Xin chào, {displayName}!</Text>
          </View>

          <View style={styles.notificationBtn}>
            <Ionicons name="notifications-outline" size={24} color="black" />
          </View>
        </View>

        {/* --- TITLE --- */}
        <Text style={styles.mainTitle}>Dinh dưỡng{"\n"}của bạn hôm nay</Text>

        {/* --- BENTO BOX GRID --- */}
        
        {/* Dòng 1: Chia 2 cột (Calo và Ảnh minh họa) */}
        <View style={styles.row}>
          {/* Cột trái: Khối màu xanh lá */}
          <View style={[styles.card, styles.greenCard, { flex: 0.4 }]}>
            <Text style={styles.percentText}>{percent}%</Text>
            <Text style={styles.subText}>Kcal mục tiêu</Text>
            <Text style={styles.kcalDetail}>{Math.round(totals.calories)}/{targets.calories}</Text>
            
            <Ionicons name="flash" size={28} color="black" style={styles.iconMargin} />
            
            {/* Thanh tiến độ: Calo, Protein, Carbs, Fat so với mục tiêu */}
            <View style={styles.barsContainer}>
              {bars.map((r, i) => (
                <View key={i} style={[styles.bar, { width: `${Math.max(r * 100, 8)}%` }]} />
              ))}
            </View>
          </View>

          {/* Cột phải: Hình ảnh món ăn */}
          <View style={[styles.card, { flex: 0.55, padding: 0, overflow: 'hidden' }]}>
            <Image 
              source={{ uri: nextFood?.image_url || DEFAULT_FOOD_IMAGE }} 
              style={styles.foodImage}
            />
          </View>
        </View>

        {/* Dòng 2: Khối màu xanh dương (Gợi ý AI) */}
        <TouchableOpacity 
          style={[styles.card, styles.blueCard, styles.horizontalCard]}
          onPress={handleSuggestionPress}
        >
          <View style={styles.blueCardContent}>
            <Text style={styles.cardTitle}>Gợi ý {MEAL_NAME[nextMeal]} từ AI</Text>
            <Text style={styles.cardDesc}>
              {nextFood
                ? `${nextFood.name_vi || nextFood.name} - ${Math.round(nextFood.calories)} Kcal`
                : 'Chưa có thực đơn hôm nay, chạm để nhờ AI lên thực đơn'}
            </Text>
          </View>
          <View style={styles.iconCircleWhite}>
            <FontAwesome5 name="robot" size={20} color="black" />
          </View>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA', // Màu nền trắng xám rất nhạt
  },
  scrollContent: {
    padding: 20,
    paddingTop: 40, // Căn lề trên để không lẹm vào tai thỏ
  },
  
  /* Header */
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  avatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    backgroundColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  greetingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  notificationBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },

  /* Title */
  mainTitle: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 24,
    lineHeight: 44,
  },

  /* Grid Layout */
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  /* Card Base Styles */
  card: {
    borderRadius: 32,
    padding: 20,
  },
  horizontalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  /* Green Card (Bên trái) */
  greenCard: {
    backgroundColor: '#E2F4D9',
  },
  percentText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
  },
  subText: {
    fontSize: 14,
    color: '#555',
    marginBottom: 4,
  },
  kcalDetail: {
    fontSize: 12,
    color: '#555',
    marginBottom: 12,
  },
  iconMargin: {
    marginBottom: 16,
  },
  barsContainer: {
    gap: 6,
  },
  bar: {
    height: 6,
    backgroundColor: '#C5E6B4',
    borderRadius: 4,
  },

  /* Image Card (Bên phải) */
  foodImage: {
    width: '100%',
    height: '100%',
    minHeight: 220,
    resizeMode: 'cover',
  },

  /* Blue Card (Gợi ý món ăn) */
  blueCard: {
    backgroundColor: '#D1EFF7',
    paddingVertical: 28,
  },
  blueCardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 8,
  },
  cardDesc: {
    fontSize: 15,
    color: '#444',
  },
  iconCircleWhite: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* Yellow Card (Camera) */
  yellowCard: {
    backgroundColor: '#FDECB2',
    paddingVertical: 16,
  },
  yellowCardText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#000',
  },
  iconCircleTrans: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  }
});