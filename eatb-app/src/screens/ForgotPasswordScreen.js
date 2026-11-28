import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, TextInput, TouchableOpacity, View,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
  TouchableWithoutFeedback, Keyboard, ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from './supabase';
import { authError } from '../utils/authErrors';
import { createAttemptLimiter, formatWait } from '../utils/throttle';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const RESEND_SECONDS = 60;

const checkPassword = (text) => ({
  length: text.length >= 8,
  uppercase: /[A-Z]/.test(text),
  lowercase: /[a-z]/.test(text),
  number: /[0-9]/.test(text),
  specialChar: /[^A-Za-z0-9]/.test(text),
});

export default function ForgotPasswordScreen({ navigation, route }) {
  const [step, setStep] = useState(1); // 1: nhập email, 2: nhập mã + mật khẩu mới
  const [email, setEmail] = useState(route?.params?.email || '');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const busy = useRef(false); // chống bấm nút nhiều lần liên tiếp
  const sendLimiter = useRef(createAttemptLimiter('reset-send', { maxFree: 3, baseLockMs: 60 * 1000 })).current;
  const verifyLimiter = useRef(createAttemptLimiter('reset-verify', { maxFree: 5, baseLockMs: 60 * 1000 })).current;

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    if (busy.current || isLoading) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      Alert.alert('Email chưa đúng', 'Vui lòng nhập đúng định dạng email (VD: ten@gmail.com).');
      return;
    }

    busy.current = true;
    const wait = await sendLimiter.remainingMs();
    if (wait > 0) {
      Alert.alert('Vui lòng đợi', `Bạn đã yêu cầu mã quá nhiều lần. Hãy thử lại sau ${formatWait(wait)}.`);
      busy.current = false;
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      await sendLimiter.fail(); // mỗi yêu cầu gửi mã đều được đếm, kể cả khi thành công
      if (error) {
        Alert.alert('Chưa gửi được mã', authError(error).text);
        return;
      }
      setEmail(cleanEmail);
      setStep(2);
      setCooldown(RESEND_SECONDS);
      Alert.alert('Đã gửi yêu cầu', 'Nếu email này đã đăng ký, bạn sẽ nhận được mã xác nhận trong ít phút. Hãy kiểm tra cả hộp thư rác.');
    } catch (err) {
      Alert.alert('Lỗi hệ thống', 'Không thể kết nối tới máy chủ.');
    } finally {
      setIsLoading(false);
      busy.current = false;
    }
  };

  const passwordChecks = checkPassword(newPassword);
  const passwordOk = Object.values(passwordChecks).every(Boolean);

  const resetPassword = async () => {
    if (busy.current || isLoading) return;
    if (!/^\d{6,10}$/.test(code.trim())) {
      Alert.alert('Mã chưa đúng', 'Mã xác nhận gồm các chữ số, được gửi trong email.');
      return;
    }
    if (!passwordOk) {
      Alert.alert('Mật khẩu chưa đủ mạnh', 'Mật khẩu cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mật khẩu không khớp', 'Vui lòng nhập lại cho trùng nhau.');
      return;
    }

    busy.current = true;
    const wait = await verifyLimiter.remainingMs();
    if (wait > 0) {
      Alert.alert('Vui lòng đợi', `Bạn đã nhập sai mã quá nhiều lần. Hãy thử lại sau ${formatWait(wait)}.`);
      busy.current = false;
      return;
    }

    setIsLoading(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code.trim(),
        type: 'recovery',
      });
      if (verifyError) {
        const parsed = authError(verifyError);
        if (parsed.kind === 'rate_limited') {
          Alert.alert('Thao tác quá nhanh', parsed.text);
        } else {
          const locked = await verifyLimiter.fail();
          Alert.alert(
            'Mã không hợp lệ',
            `Mã không đúng hoặc đã hết hạn. Bạn có thể bấm "Gửi lại mã".${locked > 0 ? `\n\nBạn đã nhập sai nhiều lần, hãy đợi ${formatWait(locked)}.` : ''}`
          );
        }
        return;
      }
      await verifyLimiter.success();

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) {
        const same = /different|same/i.test(updateError.message || '');
        await supabase.auth.signOut();
        Alert.alert(
          'Chưa đổi được mật khẩu',
          same ? 'Mật khẩu mới phải khác mật khẩu cũ.' : (updateError.message || 'Vui lòng thử lại.')
        );
        return;
      }

      await supabase.auth.signOut();
      Alert.alert('Thành công 🎉', 'Mật khẩu đã được đổi. Hãy đăng nhập lại.', [
        { text: 'Đăng nhập', onPress: () => navigation.replace('Login') },
      ]);
    } catch (err) {
      Alert.alert('Lỗi hệ thống', 'Không thể kết nối tới máy chủ.');
    } finally {
      setIsLoading(false);
      busy.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
          <ScrollView contentContainerStyle={styles.centerContainer} keyboardShouldPersistTaps="handled">

            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Text style={styles.backText}>← Quay lại đăng nhập</Text>
            </TouchableOpacity>

            <View style={styles.headerContainer}>
              <Text style={styles.title}>Quên mật khẩu 🔑</Text>
              <Text style={styles.subtitle}>
                {step === 1
                  ? 'Nhập email đã đăng ký, chúng tôi sẽ gửi mã xác nhận cho bạn'
                  : `Nhập mã đã gửi tới ${email} và mật khẩu mới`}
              </Text>
            </View>

            {step === 1 ? (
              <View>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="nhapemail@gmail.com"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
                {isLoading ? (
                  <ActivityIndicator size="large" color="#10B981" />
                ) : (
                  <TouchableOpacity style={styles.primaryBtn} onPress={sendCode}>
                    <Text style={styles.primaryBtnText}>GỬI MÃ XÁC NHẬN</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View>
                <Text style={styles.label}>Mã xác nhận</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Nhập mã trong email"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  maxLength={10}
                  value={code}
                  onChangeText={setCode}
                />

                <Text style={styles.label}>Mật khẩu mới</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="••••••••"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showPassword}
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
                    <Text style={{ fontSize: 18 }}>{showPassword ? '🙈' : '👁️'}</Text>
                  </TouchableOpacity>
                </View>

                {newPassword.length > 0 && (
                  <View style={styles.rules}>
                    <Text style={styles.ruleText}>{passwordChecks.length ? '✅' : '❌'} Ít nhất 8 ký tự</Text>
                    <Text style={styles.ruleText}>{passwordChecks.uppercase ? '✅' : '❌'} Chữ hoa (A-Z)</Text>
                    <Text style={styles.ruleText}>{passwordChecks.lowercase ? '✅' : '❌'} Chữ thường (a-z)</Text>
                    <Text style={styles.ruleText}>{passwordChecks.number ? '✅' : '❌'} Chữ số (0-9)</Text>
                    <Text style={styles.ruleText}>{passwordChecks.specialChar ? '✅' : '❌'} Ký tự đặc biệt (!@#$%...)</Text>
                  </View>
                )}

                <Text style={styles.label}>Nhập lại mật khẩu mới</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="••••••••"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showPassword}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                </View>

                {isLoading ? (
                  <ActivityIndicator size="large" color="#10B981" />
                ) : (
                  <TouchableOpacity style={styles.primaryBtn} onPress={resetPassword}>
                    <Text style={styles.primaryBtnText}>ĐỔI MẬT KHẨU</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.resendBtn}
                  onPress={sendCode}
                  disabled={cooldown > 0 || isLoading}
                >
                  <Text style={[styles.resendText, cooldown > 0 && { color: '#9CA3AF' }]}>
                    {cooldown > 0 ? `Gửi lại mã sau ${cooldown}s` : 'Gửi lại mã'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  keyboardView: { flex: 1 },
  centerContainer: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 20 },
  backBtn: { marginBottom: 20 },
  backText: { color: '#10B981', fontSize: 15, fontWeight: '600' },
  headerContainer: { marginBottom: 30 },
  title: { fontSize: 30, fontWeight: '800', color: '#111827', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 15, color: '#6B7280', lineHeight: 22, textAlign: 'center' },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: {
    height: 56, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, paddingHorizontal: 16, fontSize: 16, color: '#111827', marginBottom: 20,
  },
  passwordContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, marginBottom: 16, height: 56,
  },
  passwordInput: { flex: 1, height: '100%', paddingHorizontal: 16, fontSize: 16, color: '#111827' },
  eyeIcon: { padding: 15 },
  rules: { marginBottom: 16, marginTop: -6 },
  ruleText: { fontSize: 12, color: '#6B7280', marginBottom: 2 },
  primaryBtn: {
    backgroundColor: '#10B981', height: 56, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#10B981', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
  resendBtn: { alignSelf: 'center', marginTop: 20, padding: 8 },
  resendText: { color: '#10B981', fontSize: 14, fontWeight: '600' },
});