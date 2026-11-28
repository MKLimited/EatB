import { supabase } from '../screens/supabase';

export const parseIngredients = (text) =>
  String(text || '')
    .split(/,\s*(?=[\d¼½¾⅐-⅞])/)
    .map((s) => s.trim())
    .filter(Boolean);

export const planIngredientLines = (plan) =>
  [plan?.breakfast, plan?.lunch, plan?.dinner].flatMap((food) => (food ? parseIngredients(food.ingredients) : []));

export function ingredientsOfFoods(foods) {
  const seen = new Map();
  for (const food of foods) {
    if (!food) continue;
    for (const line of parseIngredients(food.ingredients)) {
      const key = line.toLowerCase();
      if (!seen.has(key)) seen.set(key, line);
    }
  }
  return [...seen.values()];
}

export async function addGroceryItems(userId, names, sourceFoodId = null) {
  const unique = [...new Map(
    names.map((n) => String(n).trim().slice(0, 200)).filter(Boolean).map((n) => [n.toLowerCase(), n]),
  ).values()].slice(0, 100);
  if (unique.length === 0) return { added: 0, skipped: 0 };

  const { data: existing, error } = await supabase
    .from('grocery_items')
    .select('name')
    .eq('user_id', userId)
    .eq('is_checked', false);
  if (error) throw error;

  const have = new Set((existing ?? []).map((r) => String(r.name).trim().toLowerCase()));
  const fresh = unique.filter((n) => !have.has(n.toLowerCase()));

  if (fresh.length > 0) {
    const { error: insertError } = await supabase
      .from('grocery_items')
      .insert(fresh.map((name) => ({ user_id: userId, name, source_food_id: sourceFoodId })));
    if (insertError) throw insertError;
  }
  return { added: fresh.length, skipped: unique.length - fresh.length };
}

export async function replacePlanItems(userId, planDate, items) {
  const { data: existing, error } = await supabase
    .from('grocery_items')
    .select('item_key, is_checked')
    .eq('user_id', userId)
    .eq('plan_date', planDate);
  if (error) throw error;

  const boughtKeys = new Set((existing ?? []).filter((r) => r.is_checked).map((r) => r.item_key));

  const { error: deleteError } = await supabase
    .from('grocery_items')
    .delete()
    .eq('user_id', userId)
    .eq('plan_date', planDate)
    .eq('is_checked', false);
  if (deleteError) throw deleteError;

  const fresh = items
    .filter((i) => !boughtKeys.has(i.item_key))
    .slice(0, 150)
    .map((i) => ({
      user_id: userId,
      name: String(i.name).slice(0, 200),
      item_key: i.item_key,
      plan_date: planDate,
    }));

  if (fresh.length > 0) {
    const { error: insertError } = await supabase.from('grocery_items').insert(fresh);
    if (insertError) throw insertError;
  }
  return { added: fresh.length, merged: items.filter((i) => i.merged).length, alreadyBought: boughtKeys.size };
}