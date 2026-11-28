import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../screens/supabase';

export const ROLE_LABELS = {
  admin: 'Quản trị viên',
  moderator: 'Kiểm duyệt viên',
  editor: 'Biên tập nội dung',
};

export const CAPABILITIES = {
  dashboard: ['admin', 'moderator', 'editor'],
  reports: ['admin', 'moderator'],
  posts: ['admin', 'moderator'],
  users: ['admin'],
  foods: ['admin', 'editor'],
  workouts: ['admin', 'editor'],
  audit: ['admin'],
};

export const can = (role, capability) => !!role && (CAPABILITIES[capability] ?? []).includes(role);

export function useRole() {
  const [state, setState] = useState({ loading: true, role: null });

  const reload = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setState({ loading: false, role: null });
        return null;
      }
      const { data, error } = await supabase
        .from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
      const role = error ? null : data?.role ?? null;
      setState({ loading: false, role });
      return role;
    } catch (err) {
      console.log('Lỗi đọc vai trò:', err.message);
      setState({ loading: false, role: null });
      return null;
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return {
    loading: state.loading,
    role: state.role,
    isStaff: !!state.role,
    can: (capability) => can(state.role, capability),
    reload,
  };
}