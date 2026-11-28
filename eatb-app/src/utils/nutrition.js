const ACTIVITY = { it: 1.2, vua: 1.55, nhieu: 1.725 };

export const CAL_MIN = 1200;
export const CAL_MAX = 5000;
export const WATER_MIN = 4;
export const WATER_MAX = 20;

export function ageOf(p, now = new Date()) {
  const by = Number(p?.birth_year);
  if (Number.isInteger(by) && by >= 1900) return Math.max(0, now.getFullYear() - by);
  const a = Number(p?.age);
  return Number.isFinite(a) && a > 0 ? a : null;
}

function macrosFor(calories, weight) {
  const protein = weight ? Math.round(weight * 1.6) : Math.round((calories * 0.2) / 4);
  const fat = Math.round((calories * 0.27) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories, protein, carbs, fat };
}

export function calcTargets(p, settings) {
  const override = Number(settings?.calorie_target);
  if (Number.isFinite(override) && override >= CAL_MIN && override <= CAL_MAX) {
    return macrosFor(Math.round(override), p?.weight);
  }

  const age = ageOf(p);
  if (!p?.weight || !p?.height || !age) {
    return { calories: 2000, protein: 120, carbs: 250, fat: 65 };
  }
  const bmr =
    10 * p.weight + 6.25 * p.height - 5 * age + (p.gender === 'nam' ? 5 : -161);
  let kcal = bmr * (ACTIVITY[p.activity_level] ?? 1.2);

  const goal = (p.goal || '').toLowerCase();
  if (goal.includes('giảm cân')) kcal -= 400;
  else if (goal.includes('tăng cơ')) kcal += 300;

  return macrosFor(Math.max(CAL_MIN, Math.round(kcal)), p.weight);
}

export function waterTargetCups(p, settings) {
  const custom = Number(settings?.water_goal_cups);
  if (Number.isInteger(custom) && custom >= WATER_MIN && custom <= WATER_MAX) return custom;
  if (!p?.weight) return 8;
  return Math.min(14, Math.max(6, Math.round((p.weight * 35) / 250)));
}