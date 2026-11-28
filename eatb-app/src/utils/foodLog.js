import { supabase } from '../screens/supabase';
import { todayLocal } from './date';

export async function markMealEaten(foodId, mealType) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');

  const { error } = await supabase.from('user_food_logs').upsert(
    {
      user_id: user.id,
      food_id: foodId,
      meal_type: mealType,
      log_date: todayLocal(),
      is_eaten: true,
      logged_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,food_id,log_date,meal_type' }
  );
  if (error) throw error;
}