import AsyncStorage from '@react-native-async-storage/async-storage';

const RESET_AFTER_MS = 30 * 60 * 1000; // 30 phút không thất bại thì tính lại từ đầu

export function createAttemptLimiter(key, { maxFree = 5, baseLockMs = 30 * 1000, maxLockMs = 15 * 60 * 1000 } = {}) {
  const storageKey = `limiter:${key}`;
  let state = { fails: 0, lockedUntil: 0, lastFailAt: 0 };
  let loaded = false;

  const load = async () => {
    if (loaded) return;
    loaded = true;
    try {
      const raw = await AsyncStorage.getItem(storageKey);
      if (raw) state = { ...state, ...JSON.parse(raw) };
    } catch (e) { /* bỏ qua: không đọc được thì coi như chưa có lịch sử */ }
    if (state.lastFailAt && Date.now() - state.lastFailAt > RESET_AFTER_MS) {
      state = { fails: 0, lockedUntil: 0, lastFailAt: 0 };
    }
  };
  const save = async () => {
    try { await AsyncStorage.setItem(storageKey, JSON.stringify(state)); } catch (e) { /* bỏ qua */ }
  };

  return {
    async remainingMs() {
      await load();
      return Math.max(0, state.lockedUntil - Date.now());
    },
    async fail() {
      await load();
      state.fails += 1;
      state.lastFailAt = Date.now();
      if (state.fails >= maxFree) {
        const lock = Math.min(maxLockMs, baseLockMs * 2 ** (state.fails - maxFree));
        state.lockedUntil = Date.now() + lock;
      }
      await save();
      return Math.max(0, state.lockedUntil - Date.now());
    },
    async success() {
      await load();
      state = { fails: 0, lockedUntil: 0, lastFailAt: 0 };
      await save();
    },
  };
}

export const formatWait = (ms) => {
  const seconds = Math.ceil(ms / 1000);
  return seconds < 60 ? `${seconds} giây` : `${Math.ceil(seconds / 60)} phút`;
};