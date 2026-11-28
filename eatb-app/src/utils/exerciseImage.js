import { supabase } from '../screens/supabase';

export const EXERCISE_BUCKET = 'exercise-images';

export function exerciseImageUrl(path) {
  if (!path) return null;
  const { data } = supabase.storage.from(EXERCISE_BUCKET).getPublicUrl(path);
  return data?.publicUrl ?? null;
}

export function exerciseImages(workout) {
  return [workout?.image_path, workout?.image_path_peak].map(exerciseImageUrl).filter(Boolean);
}