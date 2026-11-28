import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { todayLocal, addDays, dayLabel, daysInMonthOf } from '../utils/date';
import { calcTargets, waterTargetCups } from '../utils/nutrition';
import { fetchEatenLogs, sumByDate, calcStreak, EMPTY_TOTALS } from '../utils/stats';
import { fetchWaterRows, addWaterCup, removeWaterRow, migrateLocalWater, ML_PER_CUP } from '../utils/water';

const HISTORY_DAYS = 60; // đủ để tính chuỗi ngày liên tiếp và cả tháng hiện tại
const MAX_WATER_CUPS = 20;
const waterCupsOf = (rows) => Math.round(rows.reduce((s, r) => s + (Number(r.amount_ml) || 0), 0) / ML_PER_CUP);

export default function ProgressScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState('week'); // 'week' | 'month'

  const [profile, setProfile] = useState(null);
  const [settings, setSettings] = useState(null);
  const [byDate, setByDate] = useState({}); // { 'YYYY-MM-DD': { calories, protein, carbs, fat, count } }
  const [waterRows, setWaterRows] = useState([]); // mỗi dòng = một ly, lưu trong bảng water_logs

  const fetchProgressData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = todayLocal();

      const { data: profileData } = await supabase
        .from('profiles').select('*').eq('id', user.id).maybeSingle();
      setProfile(profileData ?? null);

      const { data: settingsData } = await supabase
        .from('user_settings').select('*').eq('user_id', user.id).maybeSingle();
      setSettings(settingsData ?? null);

      const rows = await fetchEatenLogs(user.id, addDays(today, -(HISTORY_DAYS - 1)), today);
      setByDate(sumByDate(rows));

      let rowsToday = await fetchWaterRows(user.id, today);
      if (await migrateLocalWater(user.id, today, rowsToday.length)) {
        rowsToday = await fetchWaterRows(user.id, today);
      }
      setWaterRows(rowsToday);
    } catch (error) {
      console.error('Lỗi tải dữ liệu tiến độ:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchProgressData();
    }, [fetchProgressData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchProgressData();
  }, [fetchProgressData]);

  const waterCups = waterCupsOf(waterRows);

  const changeWater = async (delta) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (delta > 0) {
        if (waterCups >= MAX_WATER_CUPS) return;
        const row = await addWaterCup(user.id, todayLocal());
        setWaterRows((prev) => [...prev, row]);
      } else {
        const last = waterRows[waterRows.length - 1];
        if (!last) return;
        setWaterRows((prev) => prev.filter((r) => r.id !== last.id));
        try {
          await removeWaterRow(last.id);
        } catch (err) {
          setWaterRows((prev) => [...prev, last]);
          throw err;
        }
      }
    } catch (e) {
      console.log('Không lưu được lượng nước:', e.message);
    }
  };

  const today = todayLocal();
  const targets = useMemo(() => calcTargets(profile, settings), [profile, settings]);
  const waterTarget = waterTargetCups(profile, settings);
  const todayTotals = byDate[today] ?? EMPTY_TOTALS;
  const streakDays = useMemo(() => calcStreak(byDate, today), [byDate, today]);

  const stats = {
    caloriesConsumed: Math.round(todayTotals.calories),
    caloriesTarget: targets.calories,
    protein: { current: Math.round(todayTotals.protein), target: targets.protein },
    carbs: { current: Math.round(todayTotals.carbs), target: targets.carbs },
    fat: { current: Math.round(todayTotals.fat), target: targets.fat },
  };

  const chartData = useMemo(() => {
    if (period === 'week') {
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(today, i - 6);
        return { label: dayLabel(d), calories: Math.round(byDate[d]?.calories ?? 0), target: targets.calories };
      });
    }
    const monthPrefix = today.slice(0, 8); // 'YYYY-MM-'
    const totalDays = daysInMonthOf(today);
    const weeks = [];
    for (let start = 1; start <= totalDays; start += 7) {
      const end = Math.min(start + 6, totalDays);
      let sum = 0;
      let daysWithData = 0;
      for (let day = start; day <= end; day++) {
        const entry = byDate[`${monthPrefix}${String(day).padStart(2, '0')}`];
        if (entry) {
          sum += entry.calories;
          daysWithData += 1;
        }
      }
      weeks.push({
        label: `${start}-${end}`,
        calories: daysWithData > 0 ? Math.round(sum / daysWithData) : 0,
        target: targets.calories,
      });
    }
    return weeks;
  }, [period, byDate, today, targets.calories]);

  const calPercentage = stats.caloriesTarget > 0
    ? Math.min(Math.round((stats.caloriesConsumed / stats.caloriesTarget) * 100), 100)
    : 0;
  const maxChartCal = Math.max(...chartData.map(d => d.calories), stats.caloriesTarget, 1);
  const macroPercent = (m) => (m.target > 0 ? Math.min((m.current / m.target) * 100, 100) : 0);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10B981" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10B981" />}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Phân tích Tiến độ</Text>
            <Text style={styles.headerSubtitle}>Theo dõi chỉ số dinh dưỡng & mục tiêu</Text>
          </View>
          <View style={styles.streakBadge}>
            <Ionicons name="flame" size={18} color="#F59E0B" />
            <Text style={styles.streakText}>{streakDays} Ngày liên tiếp</Text>
          </View>
        </View>

        {/* Chuyển đổi khoảng thời gian */}
        <View style={styles.periodToggle}>
          <TouchableOpacity
            style={[styles.toggleBtn, period === 'week' && styles.toggleBtnActive]}
            onPress={() => setPeriod('week')}
          >
            <Text style={[styles.toggleText, period === 'week' && styles.toggleTextActive]}>Tuần này</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, period === 'month' && styles.toggleBtnActive]}
            onPress={() => setPeriod('month')}
          >
            <Text style={[styles.toggleText, period === 'month' && styles.toggleTextActive]}>Tháng này</Text>
          </TouchableOpacity>
        </View>

        {/* Thẻ Calo Chính */}
        <View style={styles.calorieCard}>
          <View style={styles.calorieHeader}>
            <Text style={styles.calorieCardTitle}>Năng lượng hôm nay</Text>
            <Text style={styles.caloriePercentText}>{calPercentage}% Mục tiêu</Text>
          </View>
          
          <View style={styles.calorieNumbers}>
            <Text style={styles.currentCalText}>{stats.caloriesConsumed}</Text>
            <Text style={styles.targetCalText}> / {stats.caloriesTarget} Kcal</Text>
          </View>

          {/* Thanh tiến độ Calo */}
          <View style={styles.progressBarBackground}>
            <View style={[styles.progressBarFill, { width: `${calPercentage}%` }]} />
          </View>

          {todayTotals.count === 0 && (
            <Text style={styles.hintText}>
              Hôm nay bạn chưa ghi nhận bữa nào. Vào tab Food, mở một món và bấm "Tôi đã ăn món này".
            </Text>
          )}

          <View style={styles.calorieFooter}>
            <View style={styles.statItem}>
              <Ionicons name="arrow-down-circle" size={16} color="#10B981" />
              <Text style={styles.statLabel}>Còn lại: {Math.max(stats.caloriesTarget - stats.caloriesConsumed, 0)} Kcal</Text>
            </View>
          </View>
        </View>

        {/* Bảng phân tích 3 chất dinh dưỡng chính (Macros) */}
        <Text style={styles.sectionTitle}>Chỉ số Dinh dưỡng (Macros)</Text>
        <View style={styles.macrosRow}>
          {/* Protein */}
          <View style={styles.macroCard}>
            <Text style={[styles.macroName, { color: '#6366F1' }]}>Protein</Text>
            <Text style={styles.macroValue}>{stats.protein.current}g</Text>
            <Text style={styles.macroTarget}>/ {stats.protein.target}g</Text>
            <View style={styles.macroBarBg}>
              <View style={[styles.macroBarFill, { backgroundColor: '#6366F1', width: `${macroPercent(stats.protein)}%` }]} />
            </View>
          </View>

          {/* Carbs */}
          <View style={styles.macroCard}>
            <Text style={[styles.macroName, { color: '#F59E0B' }]}>Carbs</Text>
            <Text style={styles.macroValue}>{stats.carbs.current}g</Text>
            <Text style={styles.macroTarget}>/ {stats.carbs.target}g</Text>
            <View style={styles.macroBarBg}>
              <View style={[styles.macroBarFill, { backgroundColor: '#F59E0B', width: `${macroPercent(stats.carbs)}%` }]} />
            </View>
          </View>

          {/* Fat */}
          <View style={styles.macroCard}>
            <Text style={[styles.macroName, { color: '#EF4444' }]}>Fat</Text>
            <Text style={styles.macroValue}>{stats.fat.current}g</Text>
            <Text style={styles.macroTarget}>/ {stats.fat.target}g</Text>
            <View style={styles.macroBarBg}>
              <View style={[styles.macroBarFill, { backgroundColor: '#EF4444', width: `${macroPercent(stats.fat)}%` }]} />
            </View>
          </View>
        </View>

        {/* Biểu đồ cột lượng Calo */}
        <Text style={styles.sectionTitle}>
          {period === 'week' ? 'Biểu đồ Calo 7 ngày' : 'Calo trung bình mỗi tuần trong tháng'}
        </Text>
        <View style={styles.chartCard}>
          <View style={styles.chartContainer}>
            {chartData.map((item, index) => {
              const barHeight = (item.calories / maxChartCal) * 110;
              const isOverTarget = item.calories > item.target;
              return (
                <View key={index} style={styles.barColumn}>
                  <Text style={styles.barValue}>{item.calories}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: barHeight,
                          backgroundColor: isOverTarget ? '#EF4444' : '#10B981',
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.barLabel}>{item.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Thẻ Lượng nước uống */}
        <View style={styles.waterCard}>
          <View style={styles.waterInfo}>
            <Ionicons name="water" size={28} color="#3B82F6" />
            <View style={{ marginLeft: 12 }}>
              <Text style={styles.waterTitle}>Lượng nước hôm nay</Text>
              <Text style={styles.waterSubtitle}>
                {waterCups} / {waterTarget} Ly ({waterCups * 250} ml)
              </Text>
            </View>
          </View>
          <View style={styles.waterActions}>
            <TouchableOpacity style={styles.removeWaterBtn} onPress={() => changeWater(-1)}>
              <Ionicons name="remove" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.addWaterBtn} onPress={() => changeWater(1)}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 100, // Để tránh đè lên TabBar bên dưới
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1F2937',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
    marginLeft: 4,
  },
  periodToggle: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
    marginBottom: 16,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  toggleBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  toggleTextActive: {
    color: '#10B981',
  },
  calorieCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  calorieHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calorieCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4B5563',
  },
  caloriePercentText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#10B981',
  },
  calorieNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 12,
  },
  currentCalText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1F2937',
  },
  targetCalText: {
    fontSize: 16,
    color: '#9CA3AF',
    fontWeight: '600',
  },
  progressBarBackground: {
    height: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 5,
  },
  hintText: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 10,
    lineHeight: 18,
  },
  calorieFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  macrosRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  macroCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginHorizontal: 4,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  macroName: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  macroValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1F2937',
  },
  macroTarget: {
    fontSize: 11,
    color: '#9CA3AF',
    marginBottom: 8,
  },
  macroBarBg: {
    height: 5,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
    overflow: 'hidden',
  },
  macroBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 3,
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 160,
    paddingTop: 20,
  },
  barColumn: {
    alignItems: 'center',
    flex: 1,
  },
  barValue: {
    fontSize: 9,
    fontWeight: '600',
    color: '#9CA3AF',
    marginBottom: 4,
  },
  barTrack: {
    height: 110,
    width: 14,
    backgroundColor: '#F3F4F6',
    borderRadius: 7,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 7,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 6,
  },
  waterCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  waterInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  waterTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E40AF',
  },
  waterSubtitle: {
    fontSize: 12,
    color: '#3B82F6',
    marginTop: 2,
    fontWeight: '600',
  },
  waterActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  removeWaterBtn: {
    backgroundColor: '#93C5FD',
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  addWaterBtn: {
    backgroundColor: '#3B82F6',
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});