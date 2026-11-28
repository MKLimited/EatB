import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { todayLocal, addDays, dayLabel, parseDate } from '../utils/date';
import { fetchEatenLogs, sumByDate } from '../utils/stats';
import { fetchWaterByDate } from '../utils/water';
import { calcHealthScore, scoreLabel } from '../utils/healthScore';

const PART_ICONS = {
  calorie: 'flame-outline',
  protein: 'nutrition-outline',
  workout: 'fitness-outline',
  consistency: 'calendar-outline',
  water: 'water-outline',
  bmi: 'body-outline',
};

const startOfDayISO = (dateStr) => {
  const d = parseDate(dateStr);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

export default function HealthScoreScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]); // [{ date, score }]

  const loadData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = todayLocal();
      const from = addDays(today, -6);

      const [profileRes, settingsRes, workoutRes, rows, waterByDate] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('user_workout_logs').select('duration_minutes')
          .eq('user_id', user.id).gte('logged_at', startOfDayISO(from)),
        fetchEatenLogs(user.id, from, today),
        fetchWaterByDate(user.id, from, today).catch(() => ({})),
      ]);

      const workoutMinutes = (workoutRes.data ?? []).reduce((s, w) => s + (w.duration_minutes || 0), 0);
      const computed = calcHealthScore({
        profile: profileRes.data ?? null,
        settings: settingsRes.data ?? null,
        byDate: sumByDate(rows),
        workoutMinutes,
        waterByDate,
        today,
      });
      setResult(computed);

      if (computed.loggedCount > 0 || workoutMinutes > 0) {
        const { error: saveError } = await supabase.from('health_scores').upsert(
          {
            user_id: user.id,
            score_date: today,
            score: computed.score,
            details: Object.fromEntries(computed.parts.map((p) => [p.key, p.percent])),
          },
          { onConflict: 'user_id,score_date' }
        );
        if (saveError) console.log('Không lưu được điểm sức khỏe:', saveError.message);
      }

      const { data: past } = await supabase
        .from('health_scores')
        .select('score_date, score')
        .eq('user_id', user.id)
        .gte('score_date', from)
        .order('score_date', { ascending: true });
      setHistory((past ?? []).map((r) => ({ date: r.score_date, score: r.score })));
    } catch (err) {
      console.log('Lỗi tính điểm sức khỏe:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const label = result ? scoreLabel(result.score) : null;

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
        <Text style={styles.headerTitle}>Điểm sức khỏe</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading || !result ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#8B5CF6" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} colors={['#8B5CF6']} />
          }
        >
          {/* Vòng điểm */}
          <View style={styles.scoreCard}>
            <View style={[styles.scoreCircle, { borderColor: label.color }]}>
              <Text style={styles.scoreNumber}>{result.score}</Text>
              <Text style={styles.scoreMax}>/ 100</Text>
            </View>
            <Text style={[styles.scoreLabel, { color: label.color }]}>{label.text}</Text>
            <Text style={styles.scoreSub}>Tính trên 7 ngày gần nhất</Text>
            {!result.hasEnoughData && (
              <View style={styles.noticeBox}>
                <Ionicons name="information-circle-outline" size={18} color="#B45309" />
                <Text style={styles.noticeText}>
                  Bạn mới ghi nhận {result.loggedCount}/7 ngày. Hãy ghi nhận bữa ăn (nút "Tôi đã ăn món này") để điểm số chính xác hơn.
                </Text>
              </View>
            )}
          </View>

          {/* Các thành phần */}
          <Text style={styles.sectionTitle}>Chi tiết điểm số</Text>
          {result.parts.map((p) => (
            <View key={p.key} style={styles.partCard}>
              <View style={styles.partHeader}>
                <View style={styles.partIcon}>
                  <Ionicons name={PART_ICONS[p.key]} size={18} color="#8B5CF6" />
                </View>
                <Text style={styles.partLabel}>{p.label}</Text>
                <Text style={styles.partWeight}>{p.percent === null ? '—' : `${p.percent}%`}</Text>
              </View>
              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${p.percent ?? 0}%` }]} />
              </View>
              <Text style={styles.partDetail}>{p.detail}</Text>
            </View>
          ))}

          {/* Gợi ý */}
          {!!result.tip && (
            <View style={styles.tipCard}>
              <Ionicons name="bulb-outline" size={20} color="#7C3AED" />
              <Text style={styles.tipText}>{result.tip}</Text>
            </View>
          )}

          {/* Lịch sử */}
          <Text style={styles.sectionTitle}>Diễn biến 7 ngày</Text>
          <View style={styles.historyCard}>
            {history.length === 0 ? (
              <Text style={styles.emptyHistory}>Điểm mỗi ngày sẽ được lưu lại mỗi khi bạn mở màn hình này.</Text>
            ) : (
              <View style={styles.historyRow}>
                {history.map((h) => (
                  <View key={h.date} style={styles.historyCol}>
                    <Text style={styles.historyValue}>{h.score}</Text>
                    <View style={styles.historyTrack}>
                      <View style={[styles.historyFill, { height: `${h.score}%`, backgroundColor: scoreLabel(h.score).color }]} />
                    </View>
                    <Text style={styles.historyLabel}>{dayLabel(h.date)}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <Text style={styles.disclaimer}>
            Điểm sức khỏe chỉ mang tính tham khảo từ dữ liệu bạn ghi nhận, không phải chẩn đoán y tế.
          </Text>
        </ScrollView>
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
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 40 },

  scoreCard: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
  scoreCircle: {
    width: 150, height: 150, borderRadius: 75, borderWidth: 10,
    justifyContent: 'center', alignItems: 'center',
  },
  scoreNumber: { fontSize: 46, fontWeight: '900', color: '#1F2937' },
  scoreMax: { fontSize: 13, color: '#9CA3AF', marginTop: -4 },
  scoreLabel: { fontSize: 20, fontWeight: '800', marginTop: 14 },
  scoreSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  noticeBox: {
    flexDirection: 'row', backgroundColor: '#FEF3C7', borderRadius: 12, padding: 12, marginTop: 16,
  },
  noticeText: { flex: 1, marginLeft: 8, fontSize: 12, color: '#92400E', lineHeight: 18 },

  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#374151', marginTop: 22, marginBottom: 10 },
  partCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  partHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  partIcon: {
    width: 30, height: 30, borderRadius: 10, backgroundColor: '#EDE9FE',
    justifyContent: 'center', alignItems: 'center', marginRight: 10,
  },
  partLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: '#1F2937' },
  partWeight: { fontSize: 14, fontWeight: '800', color: '#7C3AED' },
  barBg: { height: 8, backgroundColor: '#F3F4F6', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#8B5CF6', borderRadius: 4 },
  partDetail: { fontSize: 12, color: '#6B7280', marginTop: 8 },

  tipCard: {
    flexDirection: 'row', backgroundColor: '#F5F3FF', borderRadius: 16, padding: 14, marginTop: 6,
    borderWidth: 1, borderColor: '#DDD6FE',
  },
  tipText: { flex: 1, marginLeft: 10, fontSize: 13, color: '#5B21B6', lineHeight: 20 },

  historyCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#F1F5F9' },
  emptyHistory: { fontSize: 13, color: '#9CA3AF', textAlign: 'center', paddingVertical: 10 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' },
  historyCol: { alignItems: 'center', flex: 1 },
  historyValue: { fontSize: 11, fontWeight: '700', color: '#4B5563', marginBottom: 4 },
  historyTrack: { width: 22, height: 90, backgroundColor: '#F3F4F6', borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  historyFill: { width: '100%', borderRadius: 8 },
  historyLabel: { fontSize: 11, color: '#6B7280', marginTop: 6 },

  disclaimer: { fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 22, lineHeight: 16 },
});