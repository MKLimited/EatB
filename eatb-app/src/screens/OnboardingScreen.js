import React, { useState } from 'react';
import { supabase } from './supabase';

import { 
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, 
  View, Alert, ActivityIndicator, SafeAreaView, Switch 
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CountryPicker from '../components/CountryPicker';

export default function OnboardingScreen({ navigation }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [countryId, setCountryId] = useState(null);
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [gender, setGender] = useState('nam');
  const [isVegan, setIsVegan] = useState(false);

  const [selectedGoals, setSelectedGoals] = useState([]);
  const [customGoal, setCustomGoal] = useState('');

  const [selectedAllergies, setSelectedAllergies] = useState([]);
  const [customAllergy, setCustomAllergy] = useState('');

  const [selectedHabits, setSelectedHabits] = useState([]);
  const [customHabits, setCustomHabits] = useState('');

  const [selectedPreferences, setSelectedPreferences] = useState([]);
  const [customPreference, setCustomPreference] = useState('');

  const [selectedMedicals, setSelectedMedicals] = useState([]);
  const [customMedical, setCustomMedical] = useState('');

  const [selectedActivities, setSelectedActivities] = useState([]);
  const [customActivity, setCustomActivity] = useState('');
  const [activityLevel, setActivityLevel] = useState('it'); // Tự động hóa tính calo ('it', 'vua', 'nhieu')

  const optionsData = {
    goals: [
      { id: 'giam_can', label: 'Giảm cân lành mạnh', emoji: '📉' },
      { id: 'tang_co', label: 'Tăng cơ bắp', emoji: '💪' },
      { id: 'giu_dang', label: 'Giữ dáng săn chắc', emoji: '🧘‍♂️' },
      { id: 'cai_thien_suc_khoe', label: 'Cải thiện sức bền', emoji: '🫀' },
      { id: 'dep_da', label: 'Dinh dưỡng đẹp da', emoji: '✨' }
    ],
    allergies: [
      { id: 'hai_san', label: 'Hải sản (Tôm, Cua...)', emoji: '🦀' },
      { id: 'dau_phong', label: 'Đậu phộng / Hạt', emoji: '🥜' },
      { id: 'sua', label: 'Sữa bò (Lactose)', emoji: '🥛' },
      { id: 'trung', label: 'Trứng', emoji: '🥚' },
      { id: 'gluten', label: 'Lúa mì / Gluten', emoji: '🍞' }
    ],
    eatingHabits: [
      { id: 'tu_nau', label: 'Thường xuyên tự nấu ăn', emoji: '🍳' },
      { id: 'an_ngoai', label: 'Hay ăn tiệm / Gọi ship', emoji: '🥡' },
      { id: 'bo_sang', label: 'Hay bỏ bữa sáng', emoji: '⏰' },
      { id: 'an_dem', label: 'Có thói quen ăn đêm', emoji: '🌌' },
      { id: 'an_nhieu_buoi', label: 'Chia nhỏ thành nhiều bữa', emoji: '🍽️' }
    ],
    preferences: [
      { id: 'do_viet', label: 'Thích cơm truyền thống Việt', emoji: '🍚' },
      { id: 'it_gia_vi', label: 'Thích ăn thanh đạm (Luộc/Hấp)', emoji: '🥦' },
      { id: 'do_tay', label: 'Thích Salad / Đồ Âu', emoji: '🥗' },
      { id: 'nhieu_dam', label: 'Thích ăn nhiều Thịt/Cá', emoji: '🥩' },
      { id: 'hao_ngot', label: 'Thích vị ngọt / Đồ béo', emoji: '🍰' }
    ],
    medicals: [
      { id: 'da_day', label: 'Đau / Viêm loét dạ dày', emoji: '🤢' },
      { id: 'tieu_duong', label: 'Tiểu đường / Đường huyết cao', emoji: '🩸' },
      { id: 'huyet_ap', label: 'Huyết áp cao', emoji: '📈' },
      { id: 'gan_nhiem_mo', label: 'Gan/Mỡ máu cao', emoji: '🧪' },
      { id: 'gout', label: 'Bệnh Gout (Axit Uric cao)', emoji: '🦶' }
    ],
    activities: [
      { id: 'van_phong', label: 'Ngồi văn phòng nhiều (>8 tiếng)', emoji: '💻', level: 'it' },
      { id: 'di_bo', label: 'Hay đi bộ di chuyển', emoji: '🚶', level: 'vua' },
      { id: 'gym', label: 'Tập Gym / Cardio (3-5 buổi/tuần)', emoji: '🏋️‍♂️', level: 'vua' },
      { id: 'lao_dong', label: 'Lao động tay chân / Di chuyển nhiều', emoji: '📦', level: 'nhieu' },
      { id: 'it_van_dong', label: 'Ít khi tập thể thao', emoji: '🛌', level: 'it' }
    ]
  };

  const toggleSelect = (id, selectedList, setSelectedList, associatedLevel = null) => {
    if (selectedList.includes(id)) {
      setSelectedList(selectedList.filter(item => item !== id));
    } else {
      setSelectedList([...selectedList, id]);
      if (associatedLevel) setActivityLevel(associatedLevel); // Cập nhật mức độ tính toán calo
    }
  };

  const nextStep = () => {
    if (currentStep === 1) {
      const name = fullName.trim();
      if (name.length < 2 || name.length > 60) {
        Alert.alert("Họ tên chưa hợp lệ", "Vui lòng nhập họ tên của bạn (từ 2 đến 60 ký tự).");
        return;
      }
      const year = parseInt(birthYear, 10);
      const thisYear = new Date().getFullYear();
      if (!/^\d{4}$/.test(birthYear.trim()) || year < thisYear - 100 || year > thisYear - 10) {
        Alert.alert("Năm sinh chưa hợp lệ", `Vui lòng nhập năm sinh gồm 4 chữ số, từ ${thisYear - 100} đến ${thisYear - 10}.`);
        return;
      }
      if (!countryId) {
        Alert.alert("Thiếu thông tin", "Vui lòng chọn quốc gia bạn đang sinh sống.");
        return;
      }
    }
    if (currentStep === 2 && (!weight || !height)) {
      Alert.alert("Thiếu thông tin", "Vui lòng điền đầy đủ cân nặng và chiều cao để tiếp tục nhé!");
      return;
    }
    if (currentStep === 2 && (!(parseFloat(weight) >= 20 && parseFloat(weight) <= 300) || !(parseFloat(height) >= 100 && parseFloat(height) <= 250))) {
      Alert.alert("Số đo chưa hợp lệ", "Cân nặng cần từ 20 đến 300 kg và chiều cao từ 100 đến 250 cm.");
      return;
    }
    setCurrentStep(currentStep + 1);
  };

  const prevStep = () => {
    setCurrentStep(currentStep - 1);
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);

    const finalGoal = [...selectedGoals.map(g => optionsData.goals.find(o => o.id === g)?.label), customGoal].filter(Boolean).join(', ') || 'Giữ dáng';
    const finalAllergies = [...selectedAllergies.map(a => optionsData.allergies.find(o => o.id === a)?.label), customAllergy].filter(Boolean).join(', ') || 'Không có';
    const finalHabits = [...selectedHabits.map(h => optionsData.eatingHabits.find(o => o.id === h)?.label), customHabits].filter(Boolean).join(', ') || 'Ăn uống bình thường';
    const finalPreferences = [...selectedPreferences.map(p => optionsData.preferences.find(o => o.id === p)?.label), customPreference].filter(Boolean).join(', ') || 'Không kén ăn';
    const finalMedicals = [...selectedMedicals.map(m => optionsData.medicals.find(o => o.id === m)?.label), customMedical].filter(Boolean).join(', ') || 'Không có';
    const finalActivities = [...selectedActivities.map(ac => optionsData.activities.find(o => o.id === ac)?.label), customActivity].filter(Boolean).join(', ') || 'Vận động nhẹ';

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Lỗi phân quyền", "Vui lòng đăng nhập lại!");
        navigation.replace('Login');
        return;
      }

      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: fullName.trim(),
        birth_year: parseInt(birthYear, 10),
        country_id: countryId,
        age: new Date().getFullYear() - parseInt(birthYear, 10), // giữ cột age cho tương thích, tuổi thật được tính từ birth_year
        weight: parseFloat(weight),
        height: parseFloat(height),
        gender: gender,
        is_vegan: isVegan,
        goal: finalGoal,
        allergies: finalAllergies,
        eating_habits: finalHabits,
        preferences: finalPreferences,
        medical_conditions: finalMedicals,
        activity_habits: finalActivities,
        activity_level: activityLevel
      });

      if (error) throw error;

      Alert.alert(
        "Hoàn tất hồ sơ! 🎉", 
        "Bộ não AI đã sẵn sàng tính toán khẩu phần ăn dành riêng cho bạn.",
        [{ text: "Bắt đầu ngay", onPress: () => navigation.replace('MainApp') }]
      );

    } catch (error) {
      console.log('Lỗi lưu profile Supabase:', error.message);
      Alert.alert("Lưu thất bại", error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeContainer}>
      {/* Thanh hiển thị tiến trình câu hỏi */}
      <View style={styles.progressContainer}>
        <Text style={styles.progressText}>Câu hỏi {currentStep} / 8</Text>
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarActive, { width: `${(currentStep / 8) * 100}%` }]} />
        </View>
      </View>

      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        
        {/* ================= STEP 1: THÔNG TIN CÁ NHÂN ================= */}
        {currentStep === 1 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Chào bạn! Hãy cho chúng mình biết về bạn 👋</Text>

            <Text style={styles.label}>Họ và tên</Text>
            <TextInput
              style={styles.input}
              placeholder="VD: Nguyễn Văn An"
              value={fullName}
              onChangeText={setFullName}
              maxLength={60}
              autoCapitalize="words"
            />

            <Text style={styles.label}>Năm sinh</Text>
            <TextInput
              style={styles.input}
              placeholder="VD: 2000"
              keyboardType="number-pad"
              maxLength={4}
              value={birthYear}
              onChangeText={setBirthYear}
            />

            <CountryPicker value={countryId} onChange={(c) => setCountryId(c.id)} />
          </View>
        )}

        {/* ================= STEP 2: CƠ BẢN ================= */}
        {currentStep === 2 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Chỉ số cơ thể của bạn là gì? 👨‍⚕️</Text>
            <Text style={styles.label}>Cân nặng (kg)</Text>
            <TextInput style={styles.input} placeholder="VD: 68" keyboardType="numeric" value={weight} onChangeText={setWeight} />

            <Text style={styles.label}>Chiều cao (cm)</Text>
            <TextInput style={styles.input} placeholder="VD: 172" keyboardType="numeric" value={height} onChangeText={setHeight} />

            <Text style={styles.label}>Giới tính sinh học</Text>
            <View style={styles.rowContainer}>
              <TouchableOpacity style={[styles.selectBtn, gender === 'nam' && styles.selectBtnActive]} onPress={() => setGender('nam')}>
                <Text style={gender === 'nam' ? styles.selectTextActive : styles.selectText}>👨 Nam</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.selectBtn, gender === 'nu' && styles.selectBtnActive]} onPress={() => setGender('nu')}>
                <Text style={gender === 'nu' ? styles.selectTextActive : styles.selectText}>👩 Nữ</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.switchContainer}>
              <Text style={styles.label}>Bạn có ăn chay trường không? 🌱</Text>
              <Switch value={isVegan} onValueChange={setIsVegan} trackColor={{ false: '#D1D5DB', true: '#10B981' }} />
            </View>
          </View>
        )}

        {/* ================= STEP 3: MỤC TIÊU ================= */}
        {currentStep === 3 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Mục tiêu dinh dưỡng & hình thể bạn hướng tới? 📉 (Có thể chọn nhiều)</Text>
            <View style={styles.optionsWrap}>
              {optionsData.goals.map((item) => (
                <TouchableOpacity 
                  key={item.id} 
                  style={[styles.chipBtn, selectedGoals.includes(item.id) && styles.chipBtnActive]}
                  onPress={() => toggleSelect(item.id, selectedGoals, setSelectedGoals)}
                >
                  <Text style={selectedGoals.includes(item.id) ? styles.chipTextActive : styles.chipText}>{item.emoji} {item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Mục tiêu khác (Nếu có tự ghi rõ):</Text>
            <TextInput style={styles.input} placeholder="VD: Muốn tăng sức bền chạy Marathon..." value={customGoal} onChangeText={setCustomGoal} />
          </View>
        )}

        {/* ================= STEP 4: DỊ ỨNG ================= */}
        {currentStep === 4 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Bạn có bị dị ứng thực phẩm nào không? 🦀</Text>
            <View style={styles.optionsWrap}>
              {optionsData.allergies.map((item) => (
                <TouchableOpacity 
                  key={item.id} 
                  style={[styles.chipBtn, selectedAllergies.includes(item.id) && styles.chipBtnActive]}
                  onPress={() => toggleSelect(item.id, selectedAllergies, setSelectedAllergies)}
                >
                  <Text style={selectedAllergies.includes(item.id) ? styles.chipTextActive : styles.chipText}>{item.emoji} {item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Dị ứng khác mà bạn mắc phải:</Text>
            <TextInput style={styles.input} placeholder="VD: Dị ứng quả bơ, nhộng tằm..." value={customAllergy} onChangeText={setCustomAllergy} />
          </View>
        )}

        {/* ================= STEP 5: THÓI QUEN ĂN UỐNG ================= */}
        {currentStep === 5 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Thói quen sinh hoạt và ăn uống hàng ngày? 🍳</Text>
            <View style={styles.optionsWrap}>
              {optionsData.eatingHabits.map((item) => (
                <TouchableOpacity 
                  key={item.id} 
                  style={[styles.chipBtn, selectedHabits.includes(item.id) && styles.chipBtnActive]}
                  onPress={() => toggleSelect(item.id, selectedHabits, setSelectedHabits)}
                >
                  <Text style={selectedHabits.includes(item.id) ? styles.chipTextActive : styles.chipText}>{item.emoji} {item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Ghi rõ thời gian ăn hoặc thói quen cụ thể của bạn:</Text>
            <TextInput style={styles.input} placeholder="VD: Chỉ ăn được vào lúc 8h tối vì tăng ca..." value={customHabits} onChangeText={setCustomHabits} />
          </View>
        )}

        {/* ================= STEP 6: SỞ THÍCH KHẢ NĂNG ĂN LÂU DÀI ================= */}
        {currentStep === 6 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Khẩu vị ăn uống ưa thích lâu dài của bạn? 🥗</Text>
            <View style={styles.optionsWrap}>
              {optionsData.preferences.map((item) => (
                <TouchableOpacity 
                  key={item.id} 
                  style={[styles.chipBtn, selectedPreferences.includes(item.id) && styles.chipBtnActive]}
                  onPress={() => toggleSelect(item.id, selectedPreferences, setSelectedPreferences)}
                >
                  <Text style={selectedPreferences.includes(item.id) ? styles.chipTextActive : styles.chipText}>{item.emoji} {item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Nguyên liệu ghét ăn hoặc món thích ăn dài hạn:</Text>
            <TextInput style={styles.input} placeholder="VD: Cực ghét mùi hành lá và ngò..." value={customPreference} onChangeText={setCustomPreference} />
          </View>
        )}

        {/* ================= STEP 7: BỆNH LÝ NỀN ================= */}
        {currentStep === 7 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Tiền sử bệnh lý cần AI điều chỉnh thực đơn? 🩺</Text>
            <View style={styles.optionsWrap}>
              {optionsData.medicals.map((item) => (
                <TouchableOpacity 
                  key={item.id} 
                  style={[styles.chipBtn, selectedMedicals.includes(item.id) && styles.chipBtnActive]}
                  onPress={() => toggleSelect(item.id, selectedMedicals, setSelectedMedicals)}
                >
                  <Text style={selectedMedicals.includes(item.id) ? styles.chipTextActive : styles.chipText}>{item.emoji} {item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Bệnh lý hoặc triệu chứng cơ thể khác cần tránh:</Text>
            <TextInput style={styles.input} placeholder="VD: Đang bị trào ngược dạ dày thực quản..." value={customMedical} onChangeText={setCustomMedical} />
          </View>
        )}

        {/* ================= STEP 8: HOẠT ĐỘNG TIÊU CALO ================= */}
        {currentStep === 8 && (
          <View style={styles.stepCard}>
            <Text style={styles.questionTitle}>Các hoạt động tiêu thụ Calo chính trong ngày? 🏋️‍♂️</Text>
            <View style={styles.optionsWrap}>
              {optionsData.activities.map((item) => (
                <TouchableOpacity 
                  key={item.id} 
                  style={[styles.chipBtn, selectedActivities.includes(item.id) && styles.chipBtnActive]}
                  onPress={() => toggleSelect(item.id, selectedActivities, setSelectedActivities, item.level)}
                >
                  <Text style={selectedActivities.includes(item.id) ? styles.chipTextActive : styles.chipText}>{item.emoji} {item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Mô tả chi tiết tần suất làm việc/tập luyện của bạn:</Text>
            <TextInput style={styles.input} placeholder="VD: Đi xe đạp đi làm 10km mỗi ngày..." value={customActivity} onChangeText={setCustomActivity} />
          </View>
        )}

        {/* KHU VỰC CÁC NÚT ĐIỀU HƯỚNG DƯỚI ĐÁY */}
        <View style={styles.navigationRow}>
          {currentStep > 1 && (
            <TouchableOpacity style={styles.backBtn} onPress={prevStep}>
              <Text style={styles.backBtnText}>Quay lại</Text>
            </TouchableOpacity>
          )}
          
          {currentStep < 8 ? (
            <TouchableOpacity style={styles.nextBtn} onPress={nextStep}>
              <Text style={styles.nextBtnText}>Tiếp theo ➡️</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.submitBtn} onPress={handleSaveProfile} disabled={isSaving}>
              {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>HOÀN THÀNH 🎉</Text>}
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 60 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: { flex: 1, backgroundColor: '#F9FAFB' },
  progressContainer: { paddingHorizontal: 20, paddingTop: 20, backgroundColor: '#FFFFFF', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  progressText: { fontSize: 13, fontWeight: '700', color: '#6B7280', marginBottom: 6 },
  progressBarBg: { height: 6, backgroundColor: '#E5E7EB', borderRadius: 3 },
  progressBarActive: { height: '100%', backgroundColor: '#10B981', borderRadius: 3 },
  
  container: { flex: 1, padding: 20 },
  stepCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  questionTitle: { fontSize: 19, fontWeight: '800', color: '#1F2937', marginBottom: 20, lineHeight: 26 },
  
  label: { fontSize: 14, fontWeight: '700', color: '#4B5563', marginTop: 15, marginBottom: 8 },
  input: { height: 52, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 16, fontSize: 15, color: '#1F2937' },
  
  rowContainer: { flexDirection: 'row', gap: 12, marginTop: 5 },
  selectBtn: { flex: 1, height: 50, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F9FAFB' },
  selectBtnActive: { backgroundColor: '#ECFDF5', borderColor: '#10B981' },
  selectText: { fontSize: 15, fontWeight: '600', color: '#4B5563' },
  selectTextActive: { fontSize: 15, fontWeight: '700', color: '#059669' },
  
  switchContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 25, paddingTop: 15, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  
  optionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 15 },
  chipBtn: { paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 30, backgroundColor: '#F9FAFB' },
  chipBtnActive: { backgroundColor: '#ECFDF5', borderColor: '#10B981' },
  chipText: { fontSize: 14, fontWeight: '500', color: '#4B5563' },
  chipTextActive: { fontSize: 14, fontWeight: '700', color: '#059669' },
  
  navigationRow: { flexDirection: 'row', gap: 12, marginTop: 25 },
  backBtn: { flex: 1, height: 54, borderRadius: 14, backgroundColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center' },
  backBtnText: { color: '#4B5563', fontSize: 15, fontWeight: '700' },
  nextBtn: { flex: 2, height: 54, borderRadius: 14, backgroundColor: '#10B981', justifyContent: 'center', alignItems: 'center' },
  nextBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  submitBtn: { flex: 2, height: 54, borderRadius: 14, backgroundColor: '#059669', justifyContent: 'center', alignItems: 'center', shadowColor: '#059669', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6 },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' }
});