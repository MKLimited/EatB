import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, Text, TextInput, TouchableOpacity, View, 
  Alert, ActivityIndicator, SafeAreaView, ScrollView, Switch, 
  StatusBar, Platform, Modal, Image 
} from 'react-native';
import { supabase } from './supabase';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import CountryPicker from '../components/CountryPicker';

export default function ProfileScreen({ navigation }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(null);

  const [fullName, setFullName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [countryId, setCountryId] = useState(null);
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [gender, setGender] = useState('nam');
  const [isVegan, setIsVegan] = useState(false);

  const [activityLevel, setActivityLevel] = useState('');
  const [activityHabits, setActivityHabits] = useState('');

  const [medicalConditions, setMedicalConditions] = useState('');
  const [goal, setGoal] = useState('');
  const [allergies, setAllergies] = useState('');
  const [eatingHabits, setEatingHabits] = useState('');
  const [preferences, setPreferences] = useState('');

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Không tìm thấy thông tin đăng nhập");

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profileError && profileError.code !== 'PGRST116') throw profileError;

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('phone')
        .eq('id', user.id)
        .single();

      if (userError && userError.code !== 'PGRST116') throw userError;

      setEmail(user.email || ''); // Lấy email chuẩn từ hệ thống Auth
      setPhone(userData?.phone || ''); // Lấy phone chuẩn từ bảng users

      if (profileData) {
        setAvatarUrl(profileData.avatar_url || null);
        setFullName(profileData.full_name || '');
        setBirthYear(
          profileData.birth_year?.toString() ||
            (profileData.age ? String(new Date().getFullYear() - profileData.age) : '')
        );
        setCountryId(profileData.country_id ?? null);
        setWeight(profileData.weight?.toString() || '');
        setHeight(profileData.height?.toString() || '');
        setGender(profileData.gender || 'nam');
        setIsVegan(profileData.is_vegan || false);
        setActivityLevel(profileData.activity_level || '');
        setActivityHabits(profileData.activity_habits || '');
        setMedicalConditions(profileData.medical_conditions || '');
        setGoal(profileData.goal || '');
        setAllergies(profileData.allergies || '');
        setEatingHabits(profileData.eating_habits || '');
        setPreferences(profileData.preferences || '');
      }
    } catch (error) {
      Alert.alert("Lỗi tải dữ liệu", error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const pickImageFromGallery = async () => {
    setShowAvatarModal(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Cần quyền truy cập", "Bạn cần cấp quyền truy cập thư viện ảnh!");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0].uri) {
      uploadAvatar(result.assets[0].uri);
    }
  };

  const takePhotoWithCamera = async () => {
    setShowAvatarModal(false);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Cần quyền truy cập", "Bạn cần cấp quyền truy cập máy ảnh!");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0].uri) {
      uploadAvatar(result.assets[0].uri);
    }
  };

  const uploadAvatar = async (imageUri) => {
    try {
      setIsSaving(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Chưa đăng nhập!");

      const fileExt = imageUri.split('.').pop() || 'jpg';
      const filePath = `${user.id}/${Date.now()}.${fileExt}`;

      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        name: `avatar.${fileExt}`,
        type: `image/${fileExt === 'png' ? 'png' : 'jpeg'}`,
      });

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, formData, { upsert: true });

      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);
      const publicUrl = publicData?.publicUrl;
      if (!publicUrl) throw new Error("Không lấy được đường dẫn ảnh đại diện.");

      setAvatarUrl(publicUrl);
      await supabase.from('profiles').upsert({ id: user.id, avatar_url: publicUrl });
      Alert.alert("Thành công 🎉", "Ảnh đại diện đã được cập nhật!");
    } catch (error) {
      Alert.alert("Lỗi tải ảnh", error.message);
    } finally {
      setIsSaving(false);
    }
  };

    const handleSave = async () => {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Vui lòng đăng nhập lại!");

      const name = fullName.trim();
      if (name.length < 2 || name.length > 60) {
        throw new Error("Họ tên cần từ 2 đến 60 ký tự.");
      }
      const thisYear = new Date().getFullYear();
      const year = parseInt(birthYear, 10);
      if (!/^\d{4}$/.test(birthYear.trim()) || year < thisYear - 100 || year > thisYear - 10) {
        throw new Error(`Năm sinh cần gồm 4 chữ số, từ ${thisYear - 100} đến ${thisYear - 10}.`);
      }

      if (phone) {
        const { data: existingUser, error: checkError } = await supabase
          .from('users')
          .select('id')
          .eq('phone', phone)
          .neq('id', user.id)
          .maybeSingle();

        if (checkError) throw checkError;
        if (existingUser) {
          Alert.alert("Lỗi", "Số điện thoại này đã được sử dụng bởi tài khoản khác!");
          setIsSaving(false);
          return;
        }
      }

      const { error: usersTableError } = await supabase
        .from('users')
        .update({ phone: phone }) // Dùng update để chỉ thay đổi mỗi cột phone
        .eq('id', user.id);
        
      if (usersTableError) throw new Error("Lỗi cập nhật bảng users: " + usersTableError.message);

      const { error: profilesTableError } = await supabase.from('profiles').upsert({
        id: user.id, // Chỉ cần truyền id (uuid)
        avatar_url: avatarUrl,
        full_name: name,
        birth_year: year,
        country_id: countryId,
        age: thisYear - year, // giữ cột age cho tương thích, tuổi thật được tính từ birth_year
        weight: parseFloat(weight) || null,
        height: parseFloat(height) || null,
        gender,
        is_vegan: isVegan,
        activity_level: activityLevel,
        activity_habits: activityHabits,
        medical_conditions: medicalConditions,
        goal,
        allergies,
        eating_habits: eatingHabits,
        preferences: preferences
      });
      
      if (profilesTableError) throw new Error("Lỗi cập nhật bảng profiles: " + profilesTableError.message);

      Alert.alert("Thành công", "Hồ sơ cá nhân của bạn đã được lưu thành công! 🎉");

    } catch (error) {
      Alert.alert("Lỗi cập nhật", error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Thông báo", "Vui lòng nhập đầy đủ thông tin mật khẩu");
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert("Lỗi", "Mật khẩu mới và xác nhận mật khẩu không khớp!");
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert("Lỗi", "Mật khẩu mới phải có ít nhất 6 ký tự!");
      return;
    }

    setIsChangingPassword(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error: reAuthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (reAuthError) throw new Error("Mật khẩu hiện tại không chính xác!");

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      Alert.alert("Thành công 🎉", "Mật khẩu đã được đổi!");
      setShowPasswordModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      Alert.alert("Thất bại", error.message);
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2D8A6E" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeContainer}>
      <StatusBar barStyle="dark-content" backgroundColor="#F4F7F6" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backBtn} 
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={20} color="#1F2937" />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>Hồ sơ cá nhân</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrapper}>
            <TouchableOpacity onPress={() => setShowAvatarModal(true)} activeOpacity={0.85}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarLetter}>
                    {email ? email.charAt(0).toUpperCase() : 'U'}
                  </Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={14} color="#FFF" />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionHeading}>Thông tin cá nhân</Text>

        <View style={styles.cardItem}>
          <View style={[styles.iconBox, { backgroundColor: '#EDE9FE' }]}>
            <Ionicons name="person-outline" size={20} color="#7C3AED" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardLabel}>HỌ VÀ TÊN</Text>
            <TextInput 
              style={styles.cardInput} 
              value={fullName} 
              onChangeText={setFullName} 
              maxLength={60}
              autoCapitalize="words"
              placeholder="Nhập họ và tên"
              placeholderTextColor="#9CA3AF"
            />
          </View>
        </View>

        <View style={styles.cardItem}>
          <View style={[styles.iconBox, { backgroundColor: '#FEE2E2' }]}>
            <Ionicons name="calendar-outline" size={20} color="#EF4444" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardLabel}>NĂM SINH</Text>
            <TextInput 
              style={styles.cardInput} 
              value={birthYear} 
              onChangeText={setBirthYear} 
              keyboardType="number-pad"
              maxLength={4}
              placeholder="VD: 2000"
              placeholderTextColor="#9CA3AF"
            />
          </View>
        </View>

        <View style={styles.cardItemColumn}>
          <CountryPicker value={countryId} onChange={(c) => setCountryId(c.id)} label="QUỐC GIA ĐANG SINH SỐNG" />
        </View>

        <Text style={[styles.sectionHeading, { marginTop: 15 }]}>Tài khoản & Liên hệ</Text>

        <View style={styles.cardItem}>
          <View style={[styles.iconBox, { backgroundColor: '#E0F2FE' }]}>
            <Ionicons name="mail-outline" size={20} color="#0284C7" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardLabel}>EMAIL</Text>
            <TextInput 
              style={[styles.cardInput, { color: '#9CA3AF' }]} // Làm mờ chữ email
              value={email} 
              editable={false} // KHÓA KHÔNG CHO CHỈNH SỬA
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.cardItem}>
          <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
            <Ionicons name="call-outline" size={20} color="#16A34A" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardLabel}>SỐ ĐIỆN THOẠI</Text>
            <TextInput 
              style={styles.cardInput} 
              value={phone} 
              onChangeText={setPhone} 
              keyboardType="phone-pad"
              placeholder="Nhập số điện thoại"
              placeholderTextColor="#9CA3AF"
            />
          </View>
        </View>

        <TouchableOpacity 
          style={styles.changePasswordBtn}
          onPress={() => setShowPasswordModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="key-outline" size={18} color="#2D8A6E" />
          <Text style={styles.changePasswordText}>Đổi mật khẩu tài khoản</Text>
          <Ionicons name="chevron-forward" size={18} color="#2D8A6E" style={{ marginLeft: 'auto' }} />
        </TouchableOpacity>

        <Text style={[styles.sectionHeading, { marginTop: 15 }]}>Chỉ số sinh học</Text>

        <View style={styles.cardItem}>
          <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="fitness-outline" size={20} color="#F59E0B" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardLabel}>CÂN NẶNG (KG)</Text>
            <TextInput 
              style={styles.cardInput} 
              value={weight} 
              onChangeText={setWeight} 
              keyboardType="numeric"
              placeholder="Nhập cân nặng"
              placeholderTextColor="#9CA3AF"
            />
          </View>
        </View>

        <View style={styles.cardItem}>
          <View style={[styles.iconBox, { backgroundColor: '#E0E7FF' }]}>
            <Ionicons name="resize-outline" size={20} color="#6366F1" />
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardLabel}>CHIỀU CAO (CM)</Text>
            <TextInput 
              style={styles.cardInput} 
              value={height} 
              onChangeText={setHeight} 
              keyboardType="numeric"
              placeholder="Nhập chiều cao"
              placeholderTextColor="#9CA3AF"
            />
          </View>
        </View>

        <View style={styles.cardItemColumn}>
          <Text style={styles.cardLabel}>GIỚI TÍNH</Text>
          <View style={styles.genderRow}>
            <TouchableOpacity 
              style={[styles.genderBtn, gender === 'nam' && styles.genderBtnActive]} 
              onPress={() => setGender('nam')}
              activeOpacity={0.8}
            >
              <Text style={gender === 'nam' ? styles.genderTextActive : styles.genderText}>👨 Nam</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.genderBtn, gender === 'nu' && styles.genderBtnActive]} 
              onPress={() => setGender('nu')}
              activeOpacity={0.8}
            >
              <Text style={gender === 'nu' ? styles.genderTextActive : styles.genderText}>👩 Nữ</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.cardItem, { justifyContent: 'space-between' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.iconBox, { backgroundColor: '#D1FAE5' }]}>
              <Ionicons name="leaf-outline" size={20} color="#10B981" />
            </View>
            <Text style={styles.cardLabelText}>Ăn chay trường 🌱</Text>
          </View>
          <Switch 
            value={isVegan} 
            onValueChange={setIsVegan} 
            trackColor={{ false: '#E5E7EB', true: '#2D8A6E' }} 
            thumbColor="#FFF"
          />
        </View>

        <Text style={[styles.sectionHeading, { marginTop: 15 }]}>Lối sống & Vận động</Text>

        <View style={styles.cardItemColumn}>
          <Text style={styles.cardLabel}>MỨC ĐỘ VẬN ĐỘNG</Text>
          <View style={styles.genderRow}>
            {[{ id: 'it', label: 'Ít' }, { id: 'vua', label: 'Vừa' }, { id: 'nhieu', label: 'Nhiều' }].map((o) => (
              <TouchableOpacity
                key={o.id}
                style={[styles.genderBtn, activityLevel === o.id && styles.genderBtnActive]}
                onPress={() => setActivityLevel(o.id)}
                activeOpacity={0.8}
              >
                <Text style={activityLevel === o.id ? styles.genderTextActive : styles.genderText}>{o.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.cardItemColumn}>
          <Text style={styles.cardLabel}>THÓI QUEN HOẠT ĐỘNG</Text>
          <TextInput 
            style={styles.textArea} 
            value={activityHabits} 
            onChangeText={setActivityHabits} 
            multiline 
            placeholder="Ví dụ: Ngồi văn phòng nhiều (>8 tiếng)..."
            placeholderTextColor="#9CA3AF"
          />
        </View>

        <Text style={[styles.sectionHeading, { marginTop: 15 }]}>Sức khỏe & Dinh dưỡng</Text>

        <View style={styles.cardItemColumn}>
          <Text style={styles.cardLabel}>BỆNH LÝ / TÌNH TRẠNG</Text>
          <TextInput 
            style={styles.textArea} 
            value={medicalConditions} 
            onChangeText={setMedicalConditions} 
            multiline 
            placeholder="Ví dụ: Đau dạ dày..."
            placeholderTextColor="#9CA3AF"
          />
        </View>

        <View style={styles.cardItemColumn}>
          <Text style={styles.cardLabel}>MỤC TIÊU CỦA BẠN</Text>
          <TextInput 
            style={styles.textArea} 
            value={goal} 
            onChangeText={setGoal} 
            multiline 
            placeholder="Ví dụ: Giảm cân lành mạnh..."
            placeholderTextColor="#9CA3AF"
          />
        </View>

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Nút lưu cố định ở đáy */}
      <View style={styles.bottomBar}>
        <TouchableOpacity 
          style={styles.saveButton} 
          onPress={handleSave} 
          disabled={isSaving}
          activeOpacity={0.85}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Modal Chọn nguồn Ảnh đại diện */}
      <Modal 
        visible={showAvatarModal} 
        animationType="fade" 
        transparent={true}
        onRequestClose={() => setShowAvatarModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowAvatarModal(false)}
        >
          <View style={styles.actionSheetContent}>
            <Text style={styles.actionSheetTitle}>Cập nhật ảnh đại diện</Text>
            
            <TouchableOpacity style={styles.actionSheetBtn} onPress={takePhotoWithCamera}>
              <Ionicons name="camera-outline" size={22} color="#2D8A6E" />
              <Text style={styles.actionSheetBtnText}>Chụp ảnh mới</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionSheetBtn} onPress={pickImageFromGallery}>
              <Ionicons name="images-outline" size={22} color="#2D8A6E" />
              <Text style={styles.actionSheetBtnText}>Chọn từ thư viện</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionSheetBtn, { borderBottomWidth: 0, marginTop: 6 }]} 
              onPress={() => setShowAvatarModal(false)}
            >
              <Text style={[styles.actionSheetBtnText, { color: '#EF4444', textAlign: 'center', width: '100%' }]}>
                Hủy bỏ
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal Đổi Mật khẩu */}
      <Modal 
        visible={showPasswordModal} 
        animationType="slide" 
        transparent={true}
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Đổi mật khẩu</Text>
              <TouchableOpacity onPress={() => setShowPasswordModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubTitle}>
              Vui lòng nhập mật khẩu hiện tại trước khi thiết lập mật khẩu mới.
            </Text>

            <Text style={styles.inputLabel}>Mật khẩu hiện tại</Text>
            <TextInput 
              style={styles.modalInput} 
              secureTextEntry 
              value={currentPassword} 
              onChangeText={setCurrentPassword} 
              placeholder="••••••••"
            />

            <Text style={styles.inputLabel}>Mật khẩu mới</Text>
            <TextInput 
              style={styles.modalInput} 
              secureTextEntry 
              value={newPassword} 
              onChangeText={setNewPassword} 
              placeholder="Tối thiểu 6 ký tự"
            />

            <Text style={styles.inputLabel}>Xác nhận mật khẩu mới</Text>
            <TextInput 
              style={styles.modalInput} 
              secureTextEntry 
              value={confirmPassword} 
              onChangeText={setConfirmPassword} 
              placeholder="Nhập lại mật khẩu mới"
            />

            <TouchableOpacity 
              style={styles.confirmPassBtn}
              onPress={handleChangePassword}
              disabled={isChangingPassword}
            >
              {isChangingPassword ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.confirmPassText}>Cập nhật mật khẩu</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: { flex: 1, backgroundColor: '#F4F7F6' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 20) + 10 : 12, 
    paddingBottom: 15, backgroundColor: '#F4F7F6' 
  },
  backBtn: { 
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF', 
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 3
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  container: { flex: 1, paddingHorizontal: 20 },
  avatarSection: { alignItems: 'center', marginVertical: 12 },
  avatarWrapper: { position: 'relative' },
  avatar: { 
    width: 90, height: 90, borderRadius: 45, backgroundColor: '#38BDF8', 
    justifyContent: 'center', alignItems: 'center', borderWidth: 4, borderColor: '#FFF'
  },
  avatarImage: { width: 90, height: 90, borderRadius: 45, borderWidth: 4, borderColor: '#FFF' },
  avatarLetter: { fontSize: 36, fontWeight: 'bold', color: '#FFF' },
  cameraBadge: {
    position: 'absolute', bottom: 2, right: 2, backgroundColor: '#2D8A6E',
    width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#FFF', elevation: 3
  },
  sectionHeading: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 10, marginTop: 10 },
  cardItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 14,
    borderRadius: 16, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03, shadowRadius: 6, elevation: 2
  },
  cardItemColumn: {
    backgroundColor: '#FFF', padding: 14, borderRadius: 16, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 6, elevation: 2
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  cardContent: { flex: 1 },
  cardLabel: { fontSize: 11, fontWeight: '700', color: '#9CA3AF', marginBottom: 2, letterSpacing: 0.5 },
  cardLabelText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  cardInput: { fontSize: 15, fontWeight: '600', color: '#1F2937', padding: 0 },
  genderRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  genderBtn: { flex: 1, height: 42, borderWidth: 1.5, borderColor: '#F3F4F6', borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F9FAFB' },
  genderBtnActive: { backgroundColor: '#ECFDF5', borderColor: '#2D8A6E' },
  genderText: { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  genderTextActive: { fontSize: 14, fontWeight: '700', color: '#2D8A6E' },
  textArea: { fontSize: 14, fontWeight: '500', color: '#1F2937', marginTop: 4, padding: 0 },
  changePasswordBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#E8F5E9', padding: 14,
    borderRadius: 14, gap: 10, marginBottom: 10
  },
  changePasswordText: { fontSize: 14, fontWeight: '700', color: '#2D8A6E' },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: Platform.OS === 'ios' ? 25 : 15,
    borderTopWidth: 1, borderTopColor: '#F3F4F6'
  },
  saveButton: {
    backgroundColor: '#2D8A6E', borderRadius: 16, height: 50, justifyContent: 'center', alignItems: 'center',
    shadowColor: '#2D8A6E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4
  },
  saveButtonText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', paddingHorizontal: 20 },
  actionSheetContent: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, elevation: 5 },
  actionSheetTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 16, textAlign: 'center' },
  actionSheetBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  actionSheetBtnText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  
  modalContent: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, elevation: 5 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  modalSubTitle: { fontSize: 13, color: '#6B7280', marginBottom: 16, lineHeight: 18 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#374151', marginBottom: 6 },
  modalInput: { backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 12, fontSize: 14, marginBottom: 14 },
  confirmPassBtn: { backgroundColor: '#2D8A6E', borderRadius: 14, height: 48, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  confirmPassText: { color: '#FFF', fontSize: 15, fontWeight: '700' }
});