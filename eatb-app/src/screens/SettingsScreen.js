import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator,
  Alert, StatusBar, Linking, KeyboardAvoidingView, Platform, Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { useProfile } from '../utils/useProfile';
import {
  calcTargets, waterTargetCups, CAL_MIN, CAL_MAX, WATER_MIN, WATER_MAX
} from '../utils/nutrition';

const parseOptional = (text, min, max, label) => {
  const t = String(text).trim();
  if (!t) return { value: null };
  if (!/^\d+$/.test(t)) return { error: `${label} phải là một số nguyên.` };
  const n = parseInt(t, 10);
  if (n < min || n > max) return { error: `${label} phải nằm trong khoảng ${min} đến ${max}.` };
  return { value: n };
};

export default function SettingsScreen({ navigation }) {
  const { reload } = useProfile();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState('');
  const [profile, setProfile] = useState(null);
  const [calorieText, setCalorieText] = useState('');
  const [waterText, setWaterText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    const { user, profile: p, settings } = await reload();
    if (user) {
      setEmail(user.email || '');
      setProfile(p);
      setCalorieText(settings?.calorie_target ? String(settings.calorie_target) : '');
      setWaterText(settings?.water_goal_cups ? String(settings.water_goal_cups) : '');
    }
    setReady(true);
  }, [reload]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const autoCalories = calcTargets(profile, null).calories;
  const autoWater = waterTargetCups(profile, null);

  const saveSettings = async (calorie, water) => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Thông báo', 'Vui lòng đăng nhập lại.');
        return false;
      }
      const { error } = await supabase.from('user_settings').upsert(
        {
          user_id: user.id,
          calorie_target: calorie,
          water_goal_cups: water,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (error) throw error;
      return true;
    } catch (err) {
      console.log('Lỗi lưu cài đặt:', err.message);
      Alert.alert('Lỗi', 'Không thể lưu cài đặt lúc này.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    const cal = parseOptional(calorieText, CAL_MIN, CAL_MAX, 'Mục tiêu calo');
    if (cal.error) { Alert.alert('Chưa hợp lệ', cal.error); return; }
    const water = parseOptional(waterText, WATER_MIN, WATER_MAX, 'Mục tiêu nước');
    if (water.error) { Alert.alert('Chưa hợp lệ', water.error); return; }

    if (await saveSettings(cal.value, water.value)) {
      Alert.alert(
        'Đã lưu ✅',
        'Trang chủ và Tiến độ sẽ dùng mục tiêu mới. Trợ lý AI áp dụng mục tiêu calo mới từ lần lên thực đơn tiếp theo.'
      );
    }
  };

  const handleReset = () => {
    Alert.alert('Đặt lại tự động', 'Quay về mục tiêu tự tính theo hồ sơ của bạn?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đặt lại',
        onPress: async () => {
          if (await saveSettings(null, null)) {
            setCalorieText('');
            setWaterText('');
          }
        },
      },
    ]);
  };

  const handleClearChat = () => {
    Alert.alert('Xóa lịch sử trò chuyện', 'Toàn bộ tin nhắn với trợ lý AI sẽ bị xóa và không khôi phục được. Thực đơn của bạn vẫn được giữ.', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return;
          const { error } = await supabase.from('chat_messages').delete().eq('user_id', user.id);
          if (error) {
            Alert.alert('Lỗi', 'Không thể xóa lúc này.');
            return;
          }
          Alert.alert('Đã xóa', 'Lịch sử trò chuyện với AI đã được xóa.');
        },
      },
    ]);
  };

  const deleteConfirmed = deleteText
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
    .trim().toUpperCase() === 'XOA';

  const handleDeleteAccount = async () => {
    if (!deleteConfirmed || deleting) return;
    setDeleting(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', { body: { confirm: deleteText.trim() } });
      if (error || !data?.ok) throw new Error(error?.message || data?.error || 'Không thể xóa tài khoản.');

      setDeleteOpen(false);
      try { await supabase.auth.signOut(); } catch (e) { /* phiên đã bị hủy cùng tài khoản */ }
      Alert.alert('Đã xóa tài khoản', 'Tài khoản và toàn bộ dữ liệu của bạn đã được xóa. Cảm ơn bạn đã dùng EatB.', [
        { text: 'OK', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Login' }] }) },
      ]);
    } catch (err) {
      console.log('Lỗi xóa tài khoản:', err.message);
      Alert.alert('Chưa xóa được', 'Không thể xóa tài khoản lúc này. Vui lòng thử lại sau.');
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi EatB?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={20} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cài đặt</Text>
        <View style={{ width: 40 }} />
      </View>

      {!ready ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6B7280" />
        </View>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {/* Tài khoản */}
            <Text style={styles.sectionTitle}>Tài khoản</Text>
            <View style={styles.card}>
              <View style={styles.row}>
                <Ionicons name="mail-outline" size={20} color="#6B7280" />
                <View style={styles.rowBody}>
                  <Text style={styles.rowLabel}>Email đăng nhập</Text>
                  <Text style={styles.rowValue}>{email || '—'}</Text>
                </View>
              </View>
              <View style={styles.divider} />
              <TouchableOpacity style={styles.row} onPress={() => navigation.navigate('ProfileScreen')}>
                <Ionicons name="person-outline" size={20} color="#6B7280" />
                <View style={styles.rowBody}>
                  <Text style={styles.rowValue}>Hồ sơ cá nhân & đổi mật khẩu</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            {/* Mục tiêu */}
            <Text style={styles.sectionTitle}>Mục tiêu hằng ngày</Text>
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Mục tiêu calo (kcal/ngày)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={4}
                placeholder={`Tự động (${autoCalories} kcal)`}
                placeholderTextColor="#9CA3AF"
                value={calorieText}
                onChangeText={setCalorieText}
              />
              <Text style={styles.hint}>Cho phép từ {CAL_MIN} đến {CAL_MAX} kcal. Để trống để app tự tính theo cân nặng, vận động và mục tiêu của bạn.</Text>

              <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Mục tiêu nước (ly 250 ml/ngày)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={2}
                placeholder={`Tự động (${autoWater} ly)`}
                placeholderTextColor="#9CA3AF"
                value={waterText}
                onChangeText={setWaterText}
              />
              <Text style={styles.hint}>Cho phép từ {WATER_MIN} đến {WATER_MAX} ly.</Text>

              <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveBtnText}>Lưu thay đổi</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.linkBtn} onPress={handleReset} disabled={saving}>
                <Text style={styles.linkText}>Đặt lại về tự động</Text>
              </TouchableOpacity>
              <Text style={styles.warning}>Mục tiêu calo quá thấp hoặc quá cao có thể ảnh hưởng sức khỏe. Hãy tham khảo bác sĩ hoặc chuyên gia dinh dưỡng khi cần.</Text>
            </View>

            {/* Dữ liệu */}
            <Text style={styles.sectionTitle}>Dữ liệu</Text>
            <View style={styles.card}>
              <TouchableOpacity style={styles.row} onPress={handleClearChat}>
                <Ionicons name="chatbubble-ellipses-outline" size={20} color="#EF4444" />
                <View style={styles.rowBody}>
                  <Text style={[styles.rowValue, { color: '#EF4444' }]}>Xóa lịch sử trò chuyện với AI</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Giới thiệu */}
            <Text style={styles.sectionTitle}>Giới thiệu</Text>
            <View style={styles.card}>
              <View style={styles.row}>
                <Ionicons name="information-circle-outline" size={20} color="#6B7280" />
                <View style={styles.rowBody}>
                  <Text style={styles.rowLabel}>Phiên bản</Text>
                  <Text style={styles.rowValue}>EatB v1.0</Text>
                </View>
              </View>
              <View style={styles.divider} />
              <TouchableOpacity style={styles.row} onPress={() => Linking.openURL('https://repdb.co')}>
                <Ionicons name="barbell-outline" size={20} color="#6B7280" />
                <View style={styles.rowBody}>
                  <Text style={styles.rowLabel}>Dữ liệu bài tập</Text>
                  <Text style={styles.rowValue}>Exercise data by RepDB (repdb.co)</Text>
                </View>
                <Ionicons name="open-outline" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
              <Ionicons name="log-out-outline" size={20} color="#EF4444" />
              <Text style={styles.logoutText}>Đăng xuất</Text>
            </TouchableOpacity>

            {/* Vùng nguy hiểm */}
            <Text style={[styles.sectionTitle, { color: '#B91C1C' }]}>Vùng nguy hiểm</Text>
            <View style={[styles.card, { borderColor: '#FECACA' }]}>
              <TouchableOpacity style={styles.row} onPress={() => { setDeleteText(''); setDeleteOpen(true); }}>
                <Ionicons name="trash-outline" size={20} color="#B91C1C" />
                <View style={styles.rowBody}>
                  <Text style={[styles.rowValue, { color: '#B91C1C' }]}>Xóa tài khoản</Text>
                  <Text style={styles.rowLabel}>Xóa vĩnh viễn tài khoản và toàn bộ dữ liệu</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Xác nhận xóa tài khoản */}
      <Modal visible={deleteOpen} transparent animationType="fade" onRequestClose={() => setDeleteOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Xóa tài khoản?</Text>
            <Text style={styles.modalText}>
              Hành động này không thể hoàn tác. Các dữ liệu sau sẽ bị xóa vĩnh viễn: hồ sơ sức khỏe, thực đơn, nhật ký ăn uống và tập luyện, lượng nước, điểm sức khỏe, danh sách mua sắm, tin nhắn với AI, bài viết và lượt thích trong cộng đồng, ảnh đại diện.
            </Text>
            <Text style={styles.modalText}>Nhập <Text style={{ fontWeight: '800' }}>XÓA</Text> để xác nhận:</Text>
            <TextInput
              style={styles.input}
              value={deleteText}
              onChangeText={setDeleteText}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="XÓA"
              placeholderTextColor="#9CA3AF"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setDeleteOpen(false)} disabled={deleting}>
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteBtn, (!deleteConfirmed || deleting) && { opacity: 0.4 }]}
                onPress={handleDeleteAccount}
                disabled={!deleteConfirmed || deleting}
              >
                {deleting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.deleteText}>Xóa vĩnh viễn</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1F2937' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 40 },

  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 20, marginBottom: 8, marginLeft: 4 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#F1F5F9' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  rowBody: { flex: 1, marginLeft: 12 },
  rowLabel: { fontSize: 12, color: '#9CA3AF', marginBottom: 2 },
  rowValue: { fontSize: 14, color: '#1F2937', fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#F3F4F6', marginVertical: 10 },

  fieldLabel: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 8 },
  input: {
    height: 50, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, paddingHorizontal: 14, fontSize: 16, color: '#111827',
  },
  hint: { fontSize: 12, color: '#9CA3AF', marginTop: 6, lineHeight: 18 },
  saveBtn: { backgroundColor: '#10B981', height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  linkBtn: { alignSelf: 'center', padding: 10, marginTop: 4 },
  linkText: { color: '#6B7280', fontSize: 13, fontWeight: '600' },
  warning: { fontSize: 11, color: '#B45309', backgroundColor: '#FEF3C7', borderRadius: 10, padding: 10, lineHeight: 17, marginTop: 8 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#B91C1C', marginBottom: 10 },
  modalText: { fontSize: 13, color: '#4B5563', lineHeight: 20, marginBottom: 12 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 12, backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center' },
  cancelText: { color: '#374151', fontWeight: '700' },
  deleteBtn: { flex: 1.4, height: 48, borderRadius: 12, backgroundColor: '#DC2626', justifyContent: 'center', alignItems: 'center' },
  deleteText: { color: '#FFFFFF', fontWeight: '800' },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 24,
    paddingVertical: 14, borderRadius: 14, backgroundColor: '#FEF2F2',
  },
  logoutText: { color: '#EF4444', fontSize: 15, fontWeight: '700', marginLeft: 8 },
});