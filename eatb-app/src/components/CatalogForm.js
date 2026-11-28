import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, StatusBar, Alert,
  KeyboardAvoidingView, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../screens/supabase';
import { useRole } from '../utils/useRole';
import ReasonModal from './ReasonModal';
import { useModerationActions } from './ModerationActions';
import { rpcErrorMessage, formatDateTime } from '../utils/moderation';

const toText = (v) => (v === null || v === undefined ? '' : String(v));

export default function CatalogForm({
  navigation, route, titleNew, titleEdit, fields, getRpc, saveRpc, hideAction, showAction, permission, extra, nameKey,
}) {
  const id = route?.params?.id ?? null;
  const isNew = id === null || id === undefined;
  const { can, loading: roleLoading } = useRole();

  const [original, setOriginal] = useState(null);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [pendingData, setPendingData] = useState(null);

  const initialValues = (data) => {
    const v = {};
    for (const f of fields) {
      if (f.type === 'toggle') v[f.key] = !!data?.[f.key];
      else v[f.key] = toText(data?.[f.key]);
    }
    return v;
  };

  const load = useCallback(async () => {
    if (isNew) { setValues(initialValues(null)); setLoading(false); return; }
    try {
      const { data, error } = await supabase.rpc(getRpc, { p_id: id });
      if (error) {
        if (error.code === '42501' || /forbidden/i.test(error.message || '')) setLoadError('forbidden');
        else if (error.code === 'P0002' || /not_found/.test(error.message || '')) setLoadError('notfound');
        else setLoadError('network');
        return;
      }
      setLoadError(null);
      setOriginal(data);
      setValues(initialValues(data));
      setErrors({});
    } catch (err) {
      console.log('Lỗi tải chi tiết:', err.message);
      setLoadError('network');
    } finally {
      setLoading(false);
    }
  }, [id, isNew, getRpc]);

  useEffect(() => { load(); }, [load]);

  const { open, element: actionModal } = useModerationActions(load);

  const setField = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: null } : prev));
  };

  const validate = () => {
    const errs = {};
    for (const f of fields) {
      const raw = values[f.key];
      if (f.type === 'toggle') continue;
      const text = String(raw ?? '').trim();
      if (!text) { if (f.required) errs[f.key] = 'Bắt buộc nhập.'; continue; }
      if (f.type === 'number') {
        const n = Number(text.replace(',', '.'));
        if (!Number.isFinite(n) || n < f.min || n > f.max) errs[f.key] = `Nhập số từ ${f.min} đến ${f.max}.`;
      } else if (f.type === 'choice') {
        if (!f.options.includes(text)) errs[f.key] = 'Chọn một giá trị trong danh sách.';
      } else {
        if (f.min && text.length < f.min) errs[f.key] = `Cần ít nhất ${f.min} ký tự.`;
        if (f.max && text.length > f.max) errs[f.key] = `Tối đa ${f.max} ký tự.`;
        if (f.url && !/^https?:\/\/\S+$/i.test(text)) errs[f.key] = 'Phải bắt đầu bằng http:// hoặc https://';
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const typed = (f) => {
    const raw = values[f.key];
    if (f.type === 'toggle') return !!raw;
    const text = String(raw ?? '').trim();
    if (f.type === 'number') return text === '' ? null : Number(text.replace(',', '.'));
    return text;
  };

  const buildData = () => {
    const data = {};
    for (const f of fields) {
      const next = typed(f);
      if (isNew) { data[f.key] = next; continue; }
      const prev = f.type === 'toggle' ? !!original?.[f.key]
        : f.type === 'number' ? (original?.[f.key] === null || original?.[f.key] === undefined ? null : Number(original[f.key]))
        : toText(original?.[f.key]).trim();
      if (next !== prev) data[f.key] = next;
    }
    return data;
  };

  const doSave = async (data, reason) => {
    setSaving(true);
    try {
      const { data: result, error } = await supabase.rpc(saveRpc, { p_id: isNew ? null : id, p_data: data, p_reason: reason || null });
      if (error) throw error;
      setReasonOpen(false);
      if (result?.result === 'created') {
        Alert.alert('Đã thêm', 'Mục mới đã được tạo.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
      } else if (result?.result === 'unchanged') {
        Alert.alert('Không có thay đổi', 'Dữ liệu giống hệt bản đang lưu.');
      } else {
        Alert.alert('Đã lưu', 'Thay đổi đã được lưu và ghi vào nhật ký.');
        await load();
      }
    } catch (err) {
      console.log('Lỗi lưu:', err?.message);
      Alert.alert('Chưa lưu được', rpcErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onSavePress = () => {
    if (!validate()) {
      Alert.alert('Chưa hợp lệ', 'Vui lòng sửa các ô được báo lỗi.');
      return;
    }
    const data = buildData();
    if (!isNew && Object.keys(data).length === 0) {
      Alert.alert('Không có thay đổi', 'Bạn chưa sửa gì cả.');
      return;
    }
    if (isNew) { doSave(data, null); return; }
    setPendingData(data);
    setReasonOpen(true);
  };

  const dirty = !loading && Object.keys(buildData()).length > 0 && (!isNew || Object.values(values).some((v) => v && v !== false));
  const onBack = () => {
    if (!dirty) { navigation.goBack(); return; }
    Alert.alert('Bỏ thay đổi?', 'Các thay đổi chưa lưu sẽ mất.', [
      { text: 'Ở lại', style: 'cancel' },
      { text: 'Bỏ thay đổi', style: 'destructive', onPress: () => navigation.goBack() },
    ]);
  };

  const denied = loadError === 'forbidden' || (!roleLoading && !can(permission));
  const itemName = original?.[nameKey] ?? '';

  const renderField = (f) => {
    const err = errors[f.key];
    return (
      <View key={f.key} style={styles.field}>
        <Text style={styles.label}>{f.label}{f.required ? ' *' : ''}</Text>
        {f.type === 'choice' ? (
          <View style={styles.chipRow}>
            {f.options.map((o) => (
              <TouchableOpacity key={o} style={[styles.chip, values[f.key] === o && styles.chipActive]} onPress={() => setField(f.key, o)}>
                <Text style={[styles.chipText, values[f.key] === o && styles.chipTextActive]}>{o}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : f.type === 'toggle' ? (
          <TouchableOpacity style={styles.toggle} onPress={() => setField(f.key, !values[f.key])} testID={`field-${f.key}`}>
            <Ionicons name={values[f.key] ? 'checkbox' : 'square-outline'} size={24} color={values[f.key] ? '#0F766E' : '#9CA3AF'} />
            <Text style={styles.toggleText}>{values[f.key] ? 'Có' : 'Không'}</Text>
          </TouchableOpacity>
        ) : (
          <TextInput
            testID={`field-${f.key}`}
            style={[styles.input, f.type === 'multiline' && styles.inputMulti, !!err && styles.inputError]}
            value={values[f.key] ?? ''}
            onChangeText={(t) => setField(f.key, t)}
            multiline={f.type === 'multiline'}
            keyboardType={f.type === 'number' ? 'decimal-pad' : f.url ? 'url' : 'default'}
            autoCapitalize={f.url ? 'none' : 'sentences'}
            autoCorrect={false}
            placeholder={f.placeholder}
            placeholderTextColor="#9CA3AF"
          />
        )}
        {!!f.hint && !err && <Text style={styles.hint}>{f.hint}</Text>}
        {!!err && <Text style={styles.error}>{err}</Text>}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={20} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isNew ? titleNew : titleEdit}</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading || roleLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0F766E" /></View>
      ) : denied ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>Bạn không có quyền truy cập khu vực này.</Text>
        </View>
      ) : loadError === 'notfound' ? (
        <View style={styles.center}><Text style={styles.emptyText}>Mục này không còn tồn tại.</Text></View>
      ) : loadError === 'network' ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Không tải được dữ liệu.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => { setLoading(true); load(); }}>
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {!isNew && original && (
              <View style={styles.statusCard}>
                <Text style={[styles.statusBadge, original.is_active ? styles.statusOn : styles.statusOff]}>
                  {original.is_active ? 'Đang dùng' : 'Đã ẩn'}
                </Text>
                <Text style={styles.statusMeta}>
                  {original.updated_at ? `Cập nhật ${formatDateTime(original.updated_at)}${original.updated_by_email ? ` bởi ${original.updated_by_email}` : ''}` : 'Chưa chỉnh sửa lần nào'}
                </Text>
              </View>
            )}

            {extra && original ? extra(original) : null}

            {fields.map(renderField)}

            <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={onSavePress} disabled={saving}>
              {saving && !reasonOpen ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>{isNew ? 'Thêm mới' : 'Lưu thay đổi'}</Text>}
            </TouchableOpacity>

            {!isNew && original && (
              original.is_active ? (
                <TouchableOpacity style={styles.hideBtn} onPress={() => open(hideAction, { itemId: id, userName: itemName })}>
                  <Ionicons name="eye-off-outline" size={18} color="#B91C1C" />
                  <Text style={styles.hideText}>Ẩn khỏi app</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.showBtn} onPress={() => open(showAction, { itemId: id, userName: itemName })}>
                  <Ionicons name="eye-outline" size={18} color="#047857" />
                  <Text style={styles.showText}>Hiện lại trong app</Text>
                </TouchableOpacity>
              )
            )}
            {!isNew && <Text style={styles.footNote}>Không có thao tác xóa: mục bị ẩn không còn xuất hiện ở gợi ý và danh sách, nhưng nhật ký của người dùng được giữ nguyên.</Text>}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      <ReasonModal
        visible={reasonOpen}
        title="Lý do thay đổi"
        subtitle="Lý do được lưu trong nhật ký thao tác cùng giá trị trước và sau khi sửa."
        placeholder="VD: sửa theo công thức mới, đổi tên cho dễ hiểu"
        confirmLabel="Lưu thay đổi"
        busy={saving}
        onConfirm={({ reason }) => doSave(pendingData, reason)}
        onCancel={() => { if (!saving) setReasonOpen(false); }}
      />
      {actionModal}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1F2937' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  emptyText: { marginTop: 12, color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  retryBtn: { marginTop: 16, backgroundColor: '#0F766E', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  statusCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#F1F5F9' },
  statusBadge: { fontSize: 12, fontWeight: '800', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  statusOn: { backgroundColor: '#D1FAE5', color: '#047857' },
  statusOff: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  statusMeta: { flex: 1, textAlign: 'right', marginLeft: 10, fontSize: 11, color: '#9CA3AF' },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 6 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: '#111827' },
  inputMulti: { height: 130, paddingTop: 12, textAlignVertical: 'top' },
  inputError: { borderColor: '#EF4444' },
  hint: { fontSize: 11, color: '#9CA3AF', marginTop: 4 },
  error: { fontSize: 12, color: '#DC2626', marginTop: 4, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  chipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#FFFFFF' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleText: { fontSize: 14, color: '#374151', fontWeight: '600' },
  saveBtn: { backgroundColor: '#0F766E', height: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  saveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  hideBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: '#FEF2F2', marginTop: 12 },
  hideText: { color: '#B91C1C', fontWeight: '800', fontSize: 14 },
  showBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: '#ECFDF5', marginTop: 12 },
  showText: { color: '#047857', fontWeight: '800', fontSize: 14 },
  footNote: { fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 16, lineHeight: 16 },
});