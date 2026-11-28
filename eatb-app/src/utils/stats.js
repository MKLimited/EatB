import { supabase } from '../screens/supabase';
import { addDays } from './date';

export const EMPTY_TOTALS = { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 };

export async function fetchEatenLogs(userId, fromDate, toDate) {
  const { data, error } = await supabase
    .from('user_food_logs')
    .select('log_date, meal_type, foods(calories, protein, carbs, fat)')
    .eq('user_id', userId)
    .eq('is_eaten', true)
    .gte('log_date', fromDate)
    .lte('log_date', toDate);
  if (error) throw error;
  return data ?? [];
}

export function sumByDate(rows) {
  const map = {};
  for (const r of rows) {
    const f = Array.isArray(r.foods) ? r.foods[0] : r.foods;
    if (!f) continue;
    const d = map[r.log_date] ?? (map[r.log_date] = { ...EMPTY_TOTALS });
    d.calories += Number(f.calories) || 0;
    d.protein += Number(f.protein) || 0;
    d.carbs += Number(f.carbs) || 0;
    d.fat += Number(f.fat) || 0;
    d.count += 1;
  }
  return map;
}

export function calcStreak(byDate, today) {
  let day = byDate[today] ? today : addDays(today, -1);
  let streak = 0;
  while (byDate[day]) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}