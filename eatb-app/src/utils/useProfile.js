import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../screens/supabase';

export const getDisplayName = (user, profile) => {
  const name = String(profile?.full_name || '').trim();
  if (name) return name;
  const raw = user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : '');
  if (!raw) return 'bạn';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

export function useProfile() {
  const [state, setState] = useState({ loading: true, user: null, profile: null, settings: null });

  const reload = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setState({ loading: false, user: null, profile: null, settings: null });
        return { user: null, profile: null, settings: null };
      }
      const [profileRes, settingsRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
      ]);
      const profile = profileRes.data ?? null;
      const settings = settingsRes.data ?? null; // chưa có dòng cài đặt thì dùng mặc định
      setState({ loading: false, user, profile, settings });
      return { user, profile, settings };
    } catch (err) {
      console.log('Lỗi tải hồ sơ:', err.message);
      setState((s) => ({ ...s, loading: false }));
      return { user: null, profile: null, settings: null };
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { ...state, displayName: getDisplayName(state.user, state.profile), reload };
}