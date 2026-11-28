import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://shxyxjnlaytjsuwifbzs.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNoeHl4am5sYXl0anN1d2lmYnpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NTYxNzUsImV4cCI6MjEwNTAzMjE3NX0.7zG2NY_jP888ci6B2p1_ZboVvKV_WrAp1gbgptwrbcY';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});