import React, { useState, useRef } from 'react';
import { supabase } from './supabase';
import { authError } from '../utils/authErrors';
import { createAttemptLimiter, formatWait } from '../utils/throttle';
import { 
  StyleSheet, Text, TextInput, TouchableOpacity, View, 
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submitting = useRef(false); // chống bấm nút nhiều lần liên tiếp
  const limiter = useRef(createAttemptLimiter('login', { maxFree: 5, baseLockMs: 30 * 1000 })).current;

  const handleLogin = async () => {
    if (submitting.current || isLoading) return;
    if (!email || !password) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập email và mật khẩu!');
      return;
    }

    submitting.current = true;
    const wait = await limiter.remainingMs();
    if (wait > 0) {
      Alert.alert('Vui lòng đợi', `Bạn đã nhập sai quá nhiều lần. Hãy thử lại sau ${formatWait(wait)}.`);
      submitting.current = false;
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: password,
      });

      if (error) {
        const parsed = authError(error);
        let message = parsed.text;
        if (parsed.kind === 'invalid_credentials') {
          const locked = await limiter.fail();
          if (locked > 0) message += `\n\nBạn đã nhập sai quá nhiều lần, hãy đợi ${formatWait(locked)}.`;
        }
        Alert.alert('Đăng nhập thất bại', message);
        return;
      }
      await limiter.success();

      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', data.user.id)
        .maybeSingle();

      Alert.alert(
        'Đăng nhập thành công 🎉', 
        'Đang tải dữ liệu cá nhân...',
        [
          {
            text: 'Tiếp tục',
            onPress: () => {
              if (profile) {
                navigation.replace('MainApp'); 
              } else {
                navigation.replace('Onboarding'); 
              }
            }
          }
        ]
      );

    } catch (error) {
      console.log('Lỗi đăng nhập:', error);
      Alert.alert('Lỗi hệ thống', 'Không thể kết nối tới máy chủ.');
    } finally {
      setIsLoading(false);
      submitting.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
          <View style={styles.centerContainer}>
            
            <View style={styles.headerContainer}>
              <Text style={styles.title}>EatB Xin Chào</Text>
              <Text style={styles.subtitle}>Đăng nhập để nhận thực đơn cá nhân hóa</Text>
            </View>

            <View style={styles.formContainer}>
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

              <Text style={styles.label}>Mật khẩu</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
                  <Text style={{ fontSize: 18 }}>{showPassword ? '🙈' : '👁️'}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.forgotPasswordBtn}
                onPress={() => navigation.navigate('ForgotPassword', { email: email.trim() })}
              >
                <Text style={styles.forgotPasswordText}>Quên mật khẩu?</Text>
              </TouchableOpacity>

              {isLoading ? (
                <ActivityIndicator size="large" color="#10B981" style={{ marginVertical: 10 }} />
              ) : (
                <TouchableOpacity style={styles.loginBtn} onPress={handleLogin}>
                  <Text style={styles.loginBtnText}>ĐĂNG NHẬP</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.footerContainer}>
              <Text style={styles.footerText}>Bạn chưa có tài khoản? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.registerText}>Đăng ký ngay</Text>
              </TouchableOpacity>
            </View>

          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  keyboardView: { flex: 1 },
  centerContainer: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  headerContainer: { marginBottom: 35 },
  title: { fontSize: 32, fontWeight: '800', color: '#111827', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#6B7280', lineHeight: 24, textAlign: 'center' },
  formContainer: { marginBottom: 10 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: { 
    height: 56, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', 
    borderRadius: 12, paddingHorizontal: 16, fontSize: 16, color: '#111827', marginBottom: 20 
  },
  passwordContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, marginBottom: 20, height: 56,
  },
  passwordInput: { flex: 1, height: '100%', paddingHorizontal: 16, fontSize: 16, color: '#111827' },
  eyeIcon: { padding: 15 },
  forgotPasswordBtn: { alignSelf: 'flex-end', marginBottom: 24 },
  forgotPasswordText: { color: '#10B981', fontSize: 14, fontWeight: '600' },
  loginBtn: { 
    backgroundColor: '#10B981', height: 56, borderRadius: 12, 
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#10B981', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 
  },
  loginBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
  footerContainer: { flexDirection: 'row', justifyContent: 'center', marginTop: 30 },
  footerText: { color: '#6B7280', fontSize: 15 },
  registerText: { color: '#10B981', fontSize: 15, fontWeight: '700' }
});