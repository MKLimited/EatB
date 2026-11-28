import { addDays } from './date';
import { calcTargets, waterTargetCups } from './nutrition';

const WORKOUT_GOAL_MIN = 150; // khuyến nghị của WHO: ít nhất 150 phút vận động vừa phải mỗi tuần

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const avg = (arr) => (arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : 0);

export const bmiOf = (profile) => {
  if (!profile?.weight || !profile?.height) return null;
  const m = profile.height / 100;
  return profile.weight / (m * m);
};

const bmiPart = (bmi) => {
  if (bmi == null) return null;
  if (bmi >= 18.5 && bmi < 25) return 1;
  if ((bmi >= 17 && bmi < 18.5) || (bmi >= 25 && bmi < 30)) return 0.6;
  return 0.3;
};

export const scoreLabel = (score) => {
  if (score >= 80) return { text: 'Tuyệt vời', color: '#10B981' };
  if (score >= 60) return { text: 'Tốt', color: '#84CC16' };
  if (score >= 40) return { text: 'Khá', color: '#F59E0B' };
  return { text: 'Cần cải thiện', color: '#EF4444' };
};

const TIPS = {
  calorie: 'Hãy ăn gần với mục tiêu calo mỗi ngày, tránh ăn quá ít hoặc quá nhiều.',
  protein: 'Bổ sung thực phẩm giàu đạm như thịt nạc, cá, trứng, đậu hũ.',
  workout: 'Cố gắng vận động ít nhất 150 phút mỗi tuần. Bạn có thể ghi nhận buổi tập trong mục Workouts.',
  consistency: 'Ghi nhận đủ các bữa ăn mỗi ngày để điểm số phản ánh đúng hơn.',
  water: 'Uống đủ nước mỗi ngày và ghi nhận từng ly trong màn hình Tiến độ.',
  bmi: 'BMI chỉ là chỉ số tham khảo. Hãy trao đổi với bác sĩ hoặc chuyên gia dinh dưỡng nếu bạn lo lắng.',
};

const ML_PER_CUP = 250;

export function calcHealthScore({ profile, settings, byDate, workoutMinutes, waterByDate = {}, today }) {
  const targets = calcTargets(profile, settings);
  const waterTargetMl = waterTargetCups(profile, settings) * ML_PER_CUP;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const logged = days.filter((d) => (byDate[d]?.count ?? 0) > 0);
  const loggedCount = logged.length;

  const calorieValue = avg(logged.map((d) => clamp01(1 - Math.abs(byDate[d].calories / targets.calories - 1) / 0.5)));
  const proteinValue = avg(logged.map((d) => clamp01(byDate[d].protein / targets.protein)));
  const avgCalories = Math.round(avg(logged.map((d) => byDate[d].calories)));
  const avgProtein = Math.round(avg(logged.map((d) => byDate[d].protein)));
  const bmi = bmiOf(profile);

  const waterDays = days.filter((d) => (waterByDate[d] ?? 0) > 0);
  const waterValue = waterDays.length
    ? avg(waterDays.map((d) => clamp01(waterByDate[d] / waterTargetMl)))
    : null;
  const avgCups = waterDays.length ? avg(waterDays.map((d) => waterByDate[d] / ML_PER_CUP)) : 0;

  const parts = [
    { key: 'calorie', label: 'Năng lượng', weight: 30, value: calorieValue,
      detail: loggedCount ? `Trung bình ${avgCalories}/${targets.calories} kcal mỗi ngày` : 'Chưa có bữa ăn nào được ghi nhận' },
    { key: 'protein', label: 'Đạm (protein)', weight: 15, value: proteinValue,
      detail: loggedCount ? `Trung bình ${avgProtein}/${targets.protein} g mỗi ngày` : 'Chưa có bữa ăn nào được ghi nhận' },
    { key: 'workout', label: 'Vận động', weight: 20, value: clamp01(workoutMinutes / WORKOUT_GOAL_MIN),
      detail: `${Math.round(workoutMinutes)}/${WORKOUT_GOAL_MIN} phút trong 7 ngày` },
    { key: 'consistency', label: 'Đều đặn', weight: 15, value: loggedCount / 7,
      detail: `${loggedCount}/7 ngày có ghi nhận bữa ăn` },
    { key: 'water', label: 'Uống nước', weight: 10, value: waterValue,
      detail: waterDays.length
        ? `${waterDays.length}/7 ngày có ghi nhận, trung bình ${avgCups.toFixed(1)}/${waterTargetMl / ML_PER_CUP} ly mỗi ngày`
        : 'Chưa ghi nhận lượng nước nào trong 7 ngày' },
    { key: 'bmi', label: 'Chỉ số BMI', weight: 10, value: bmiPart(bmi),
      detail: bmi == null ? 'Chưa có cân nặng/chiều cao trong hồ sơ' : `BMI ${bmi.toFixed(1)}` },
  ];

  const active = parts.filter((p) => p.value !== null);
  const totalWeight = active.reduce((s, p) => s + p.weight, 0);
  const score = Math.round((active.reduce((s, p) => s + p.value * p.weight, 0) / totalWeight) * 100);

  const weakest = [...active].sort((a, b) => a.value - b.value)[0];

  return {
    score,
    parts: parts.map((p) => ({ ...p, percent: p.value === null ? null : Math.round(p.value * 100) })),
    loggedCount,
    hasEnoughData: loggedCount >= 2,
    bmi,
    tip: weakest ? TIPS[weakest.key] : '',
    targets,
  };
}