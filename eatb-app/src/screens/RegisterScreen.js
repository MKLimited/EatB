import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from './supabase';
import { authError } from '../utils/authErrors';
import { createAttemptLimiter, formatWait } from '../utils/throttle';
import { 
  StyleSheet, Text, TextInput, TouchableOpacity, View, 
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, 
  SafeAreaView, ScrollView, StatusBar, Modal, FlatList
} from 'react-native';

export default function RegisterScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const [submitEmailError, setSubmitEmailError] = useState('');
  const [submitPhoneError, setSubmitPhoneError] = useState('');
  const submitting = useRef(false); // chống bấm nút nhiều lần liên tiếp

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [countriesList, setCountriesList] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [isLoadingCountries, setIsLoadingCountries] = useState(true);

  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');

  const [passwordValidations, setPasswordValidations] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    specialChar: false,
  });

  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const { data, error } = await supabase
          .from('countries')
          .select('*')
          .order('priority', { ascending: true }) // Nước có priority nhỏ (1, 2, 3) lên trước
          .order('name', { ascending: true });    // Sau đó xếp theo bảng chữ cái ABC

        if (error) throw error;

        if (data && data.length > 0) {
          setCountriesList(data);
          setSelectedCountry(data[0]); // Mặc định chọn nước đầu tiên (Việt Nam)
        }
      } catch (error) {
        console.error('Lỗi tải danh sách quốc gia:', error);
      } finally {
        setIsLoadingCountries(false);
      }
    };

    fetchCountries();
  }, []);

  const filteredCountries = countriesList.filter(country => {
    const search = countrySearch.trim().toLowerCase();
    const cleanSearch = search.replace('+', '');
    const cleanCode = country.code.replace('+', '');
    
    return (
      country.name.toLowerCase().includes(search) ||
      cleanCode.includes(cleanSearch)
    );
  });

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  const localEmailError = useMemo(() => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return '';
    return emailRegex.test(cleanEmail) ? '' : 'Email không đúng định dạng (VD: ten@gmail.com)';
  }, [email]);

  const localPhoneError = useMemo(() => {
    const cleanPhone = phone.trim();
    if (!cleanPhone || !selectedCountry) return '';
    try {
      const phoneRegex = new RegExp(selectedCountry.regex_pattern); // mẫu số điện thoại lấy từ bảng countries
      return phoneRegex.test(cleanPhone) ? '' : `Số điện thoại không đúng chuẩn ${selectedCountry.name}`;
    } catch (e) {
      console.error('Lỗi biên dịch Regex từ DB', e);
      return '';
    }
  }, [phone, selectedCountry]);

  const emailError = localEmailError || submitEmailError;
  const phoneError = localPhoneError || submitPhoneError;

  const isFormValid = 
    email.length > 0 &&
    phone.length > 0 &&
    !emailError && 
    !phoneError && 
    selectedCountry !== null &&
    Object.values(passwordValidations).every(Boolean) &&
    password === confirmPassword;

  const handlePasswordChange = (text) => {
    setPassword(text);
    setPasswordValidations({
      length: text.length >= 8,
      uppercase: /[A-Z]/.test(text), 
      lowercase: /[a-z]/.test(text), 
      number: /[0-9]/.test(text),    
      specialChar: /[!@#$%^&*(),.?":{}|<>]/.test(text), 
    });
  };

  const limiter = useRef(createAttemptLimiter('register', { maxFree: 5, baseLockMs: 30 * 1000 })).current;

  const handleRegister = async () => {
    if (submitting.current || isLoading) return;
    submitting.current = true;

    const wait = await limiter.remainingMs();
    if (wait > 0) {
      Alert.alert('Vui lòng đợi', `Bạn đã thử quá nhiều lần. Hãy thử lại sau ${formatWait(wait)}.`);
      submitting.current = false;
      return;
    }

    setIsLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    const fullPhone = `${selectedCountry.code}${phone.trim()}`;

    try {
      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: password,
        options: { data: { phone: fullPhone } }
      });

      if (error) {
        const parsed = authError(error);
        if (parsed.kind === 'email_taken') setSubmitEmailError(parsed.text);
        else if (parsed.kind === 'duplicate') setSubmitPhoneError('Số điện thoại hoặc email này có thể đã được đăng ký.');
        const locked = await limiter.fail();
        Alert.alert(
          'Đăng ký thất bại',
          locked > 0 ? `${parsed.text}\n\nBạn đã thử quá nhiều lần, hãy đợi ${formatWait(locked)}.` : parsed.text
        );
        return;
      }

      await limiter.success();
      Alert.alert(
        'Đăng ký thành công! 🎉',
        'Tài khoản đã được tạo thành công. Bạn có thể đăng nhập ngay.',
        [{ text: 'Đăng nhập ngay', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert('Lỗi kết nối', 'Không thể kết nối tới server.');
    } finally {
      setIsLoading(false);
      submitting.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backBtnText}>← Quay lại</Text>
          </TouchableOpacity>

          <View style={styles.headerContainer}>
            <Text style={styles.title}>Tạo Tài Khoản Mới 🚀</Text>
            <Text style={styles.subtitle}>Bắt đầu hành trình dinh dưỡng của bạn cùng EatB.</Text>
          </View>

          <View style={styles.formContainer}>
            <Text style={styles.label}>Email của bạn *</Text>
            <TextInput
              style={[styles.input, emailError ? styles.inputErrorBorder : null, !emailError && { marginBottom: 20 }]} 
              placeholder="nhapemail@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={(t) => { setEmail(t); setSubmitEmailError(''); }}
            />
            {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}

            <Text style={styles.label}>Số điện thoại *</Text>
            <View style={[styles.phoneRow, phoneError ? styles.inputErrorBorder : null, !phoneError && { marginBottom: 20 }]}>
              {/* Nút chọn Quốc gia */}
              <TouchableOpacity 
                style={styles.countryPickerBtn} 
                onPress={() => setShowCountryPicker(true)}
                disabled={isLoadingCountries}
              >
                {isLoadingCountries ? (
                  <ActivityIndicator size="small" color="#6B7280" />
                ) : (
                  <Text style={styles.countryCodeText}>{selectedCountry?.code || '...'} ▾</Text>
                )}
              </TouchableOpacity>
              
              <TextInput 
                style={styles.phoneInput} 
                placeholder={selectedCountry?.placeholder || 'Nhập số điện thoại'}
                keyboardType="phone-pad" 
                value={phone} 
                onChangeText={(t) => { setPhone(t); setSubmitPhoneError(''); }} 
                editable={!isLoadingCountries}
              />
            </View>
            {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}

            <Text style={styles.label}>Mật khẩu *</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Nhập mật khẩu"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={handlePasswordChange} 
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
                <Text style={{ fontSize: 18 }}>{showPassword ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>

            {password.length > 0 && (
              <View style={styles.validationBox}>
                <Text style={styles.validationTitle}>Tiêu chuẩn mật khẩu an toàn:</Text>
                <View style={styles.validationRow}>
                  <Text style={passwordValidations.length ? styles.validText : styles.invalidText}>
                    {passwordValidations.length ? '✅' : '❌'} Ít nhất 8 ký tự
                  </Text>
                  <Text style={passwordValidations.uppercase ? styles.validText : styles.invalidText}>
                    {passwordValidations.uppercase ? '✅' : '❌'} Chữ hoa (A-Z)
                  </Text>
                </View>
                <View style={styles.validationRow}>
                  <Text style={passwordValidations.lowercase ? styles.validText : styles.invalidText}>
                    {passwordValidations.lowercase ? '✅' : '❌'} Chữ thường (a-z)
                  </Text>
                  <Text style={passwordValidations.number ? styles.validText : styles.invalidText}>
                    {passwordValidations.number ? '✅' : '❌'} Chữ số (0-9)
                  </Text>
                </View>
                <Text style={[passwordValidations.specialChar ? styles.validText : styles.invalidText, { marginTop: 4 }]}>
                  {passwordValidations.specialChar ? '✅' : '❌'} Ký tự đặc biệt (!@#$%...)
                </Text>
              </View>
            )}

            <Text style={styles.label}>Xác nhận Mật khẩu *</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Nhập lại mật khẩu"
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeIcon}>
                <Text style={{ fontSize: 18 }}>{showConfirmPassword ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>

            {isLoading ? (
              <ActivityIndicator size="large" color="#10B981" style={{ marginVertical: 20 }} />
            ) : (
              <TouchableOpacity 
                style={[styles.registerBtn, !isFormValid && styles.registerBtnDisabled]} 
                disabled={!isFormValid}
                onPress={handleRegister}
                activeOpacity={isFormValid ? 0.7 : 1}
              >
                <Text style={styles.registerBtnText}>TẠO TÀI KHOẢN</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal Chọn Quốc Gia lấy từ DB */}
      <Modal visible={showCountryPicker} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Chọn mã vùng</Text>
            
            <TextInput
              style={styles.searchInput}
              placeholder="🔍 Tìm theo tên nước hoặc mã (+84...)"
              placeholderTextColor="#9CA3AF"
              value={countrySearch}
              onChangeText={setCountrySearch}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />

            <FlatList
              data={filteredCountries}
              keyExtractor={(item) => item.id.toString()} 
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.countryOption}
                  onPress={() => {
                    setSelectedCountry(item);
                    setShowCountryPicker(false);
                    setCountrySearch('');
                    setPhone(''); 
                  }}
                >
                  <Text style={styles.countryOptionText}>{item.name} ({item.code})</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={styles.emptySearchText}>Không tìm thấy quốc gia phù hợp</Text>
              }
            />

            <TouchableOpacity 
              style={styles.closeModalBtn} 
              onPress={() => {
                setShowCountryPicker(false);
                setCountrySearch('');
              }}
            >
              <Text style={styles.closeModalText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContainer: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 50 },
  backBtn: { marginTop: Platform.OS === 'android' ? StatusBar.currentHeight + 15 : 20, marginBottom: 20, alignSelf: 'flex-start', paddingTop: 10, paddingBottom: 10, paddingRight: 20, marginLeft: -5 },
  backBtnText: { color: '#6B7280', fontSize: 16, fontWeight: '600' },
  headerContainer: { marginBottom: 30 },
  title: { fontSize: 32, fontWeight: '800', color: '#111827', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#6B7280', lineHeight: 22 },
  formContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: { height: 56, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 16, fontSize: 16, color: '#111827' },
  
  phoneRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, height: 56 },
  countryPickerBtn: { minWidth: 70, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRightWidth: 1, borderRightColor: '#E5E7EB', height: '100%' },
  countryCodeText: { fontSize: 16, fontWeight: '600', color: '#111827' },
  phoneInput: { flex: 1, height: '100%', paddingHorizontal: 16, fontSize: 16, color: '#111827' },
  
  inputErrorBorder: { borderColor: '#EF4444', borderWidth: 1.5 },
  errorText: { color: '#EF4444', fontSize: 13, fontWeight: '500', marginTop: 6, marginBottom: 16, marginLeft: 4 },
  passwordContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, marginBottom: 20, height: 56 },
  passwordInput: { flex: 1, height: '100%', paddingHorizontal: 16, fontSize: 16, color: '#111827' },
  eyeIcon: { padding: 15 },
  validationBox: { backgroundColor: '#F3F4F6', padding: 12, borderRadius: 8, marginBottom: 20 },
  validationTitle: { fontSize: 13, fontWeight: 'bold', color: '#374151', marginBottom: 8 },
  validationRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  invalidText: { color: '#EF4444', fontSize: 12, flex: 1 },
  validText: { color: '#10B981', fontSize: 12, flex: 1 },
  registerBtn: { backgroundColor: '#10B981', height: 56, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10, shadowColor: '#10B981', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  registerBtnDisabled: { backgroundColor: '#9CA3AF', shadowOpacity: 0, elevation: 0 },
  registerBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '85%', backgroundColor: '#FFF', borderRadius: 12, padding: 20, maxHeight: 450 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827', marginBottom: 12, textAlign: 'center' },
  
  searchInput: { height: 46, backgroundColor: '#F3F4F6', borderRadius: 10, paddingHorizontal: 14, fontSize: 15, color: '#111827', marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  emptySearchText: { textAlign: 'center', color: '#9CA3AF', marginVertical: 24, fontSize: 14 },
  
  countryOption: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  countryOptionText: { fontSize: 16, color: '#374151' },
  closeModalBtn: { marginTop: 16, padding: 12, backgroundColor: '#F3F4F6', borderRadius: 8, alignItems: 'center' },
  closeModalText: { fontSize: 16, fontWeight: '600', color: '#374151' }
});