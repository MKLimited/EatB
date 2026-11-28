import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../screens/supabase';

export const ML_PER_CUP = 250;

export async function fetchWaterRows(userId, date) {
  const { data, error } = await supabase
    .from('water_logs')
    .select('id, amount_ml, logged_at')
    .eq('user_id', userId)
    .eq('log_date', date)
    .order('logged_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchWaterByDate(userId, from, to) {
  const { data, error } = await supabase
    .from('water_logs')
    .select('log_date, amount_ml')
    .eq('user_id', userId)
    .gte('log_date', from)
    .lte('log_date', to);
  if (error) throw error;
  const map = {};
  for (const r of data ?? []) map[r.log_date] = (map[r.log_date] ?? 0) + (Number(r.amount_ml) || 0);
  return map;
}

export async function addWaterCup(userId, date, amountMl = ML_PER_CUP) {
  const { data, error } = await supabase
    .from('water_logs')
    .insert({ user_id: userId, log_date: date, amount_ml: amountMl })
    .select('id, amount_ml, logged_at')
    .single();
  if (error) throw error;
  return data;
}

export async function removeWaterRow(id) {
  const { error } = await supabase.from('water_logs').delete().eq('id', id);
  if (error) throw error;
}

export async function migrateLocalWater(userId, date, existingCount) {
  try {
    const key = `water:${date}`;
    const saved = parseInt((await AsyncStorage.getItem(key)) || '0', 10) || 0;
    if (saved > 0 && existingCount === 0) {
      const rows = Array.from({ length: Math.min(saved, 20) }, () => ({
        user_id: userId, log_date: date, amount_ml: ML_PER_CUP,
      }));
      const { error } = await supabase.from('water_logs').insert(rows);
      if (error) throw error;
      await AsyncStorage.removeItem(key);
      return rows.length;
    }
    if (saved > 0) await AsyncStorage.removeItem(key);
  } catch (err) {
    console.log('Không chuyển được dữ liệu nước cũ:', err.message);
  }
  return 0;
}