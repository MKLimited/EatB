import React, { useState, useEffect } from 'react';
import {
  View, Text, Modal, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform
} from 'react-native';

export default function ReasonModal({
  visible, title, subtitle, placeholder = 'Nhập lý do', confirmLabel = 'Xác nhận',
  required = true, destructive = false, durations = null, choices = null, busy = false, onConfirm, onCancel,
}) {
  const [reason, setReason] = useState('');
  const [durationIndex, setDurationIndex] = useState(0);
  const options = choices || durations; // choices: {label, value}; durations: {label, hours}

  useEffect(() => {
    if (visible) { setReason(''); setDurationIndex(0); }
  }, [visible]);

  const trimmed = reason.trim();
  const valid = required ? trimmed.length >= 3 : trimmed.length === 0 || trimmed.length >= 3;

  return (
    <Modal visible={!!visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

          {options && (
            <View style={styles.durationRow}>
              {options.map((d, i) => (
                <TouchableOpacity
                  key={d.label}
                  style={[styles.durationChip, durationIndex === i && styles.durationChipActive]}
                  onPress={() => setDurationIndex(i)}
                >
                  <Text style={[styles.durationText, durationIndex === i && styles.durationTextActive]}>{d.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <TextInput
            style={styles.input}
            placeholder={placeholder}
            placeholderTextColor="#9CA3AF"
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={300}
          />
          <Text style={styles.counter}>{trimmed.length}/300{required ? ' · tối thiểu 3 ký tự' : ''}</Text>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} disabled={busy}>
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmBtn, destructive && styles.confirmDanger, (!valid || busy) && { opacity: 0.4 }]}
              onPress={() => onConfirm({
                reason: trimmed,
                hours: durations ? durations[durationIndex].hours : undefined,
                choice: choices ? choices[durationIndex].value : undefined,
              })}
              disabled={!valid || busy}
            >
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.confirmText}>{confirmLabel}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  title: { fontSize: 17, fontWeight: '800', color: '#1F2937' },
  subtitle: { fontSize: 12, color: '#6B7280', marginTop: 6, lineHeight: 18 },
  durationRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  durationChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: '#F3F4F6' },
  durationChipActive: { backgroundColor: '#0F766E' },
  durationText: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  durationTextActive: { color: '#FFFFFF' },
  input: {
    minHeight: 80, marginTop: 14, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, padding: 12, fontSize: 14, color: '#111827', textAlignVertical: 'top',
  },
  counter: { fontSize: 11, color: '#9CA3AF', marginTop: 4, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelBtn: { flex: 1, height: 46, borderRadius: 12, backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center' },
  cancelText: { color: '#374151', fontWeight: '700' },
  confirmBtn: { flex: 1.4, height: 46, borderRadius: 12, backgroundColor: '#0F766E', justifyContent: 'center', alignItems: 'center' },
  confirmDanger: { backgroundColor: '#DC2626' },
  confirmText: { color: '#FFFFFF', fontWeight: '800' },
});