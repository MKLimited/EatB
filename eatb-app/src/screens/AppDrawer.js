import React, { useState, useRef, createContext, useContext } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Animated, 
  Image,
  Alert,
  Linking,
  Dimensions, 
  TouchableWithoutFeedback,
  StatusBar
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MainTabNavigator from './MainTabNavigator'; 
import { useNavigation } from '@react-navigation/native';
import { useProfile } from '../utils/useProfile';
import { useRole } from '../utils/useRole';
import { supabase } from './supabase';

const { width } = Dimensions.get('window');
const DRAWER_WIDTH = width * 0.82;

export const DrawerContext = createContext();
export const useDrawer = () => useContext(DrawerContext);

export default function AppDrawer() {
  const navigation = useNavigation();
  const { profile, displayName, reload } = useProfile();
  const { isStaff, reload: reloadRole } = useRole();
  const [isOpen, setIsOpen] = useState(false);
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;

  const openDrawer = () => {
    reload(); // cập nhật tên/ảnh đại diện mỗi lần mở menu
    reloadRole(); // cập nhật vai trò quản trị
    setIsOpen(true);
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(overlayAnim, {
        toValue: 0.5,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeDrawer = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -DRAWER_WIDTH,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(overlayAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => setIsOpen(false));
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi EatB?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          closeDrawer();
          await supabase.auth.signOut();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        },
      },
    ]);
  };

  const renderMenuItem = (icon, label, color, isFocused = false, screenName = null, comingSoon = false) => (
    <TouchableOpacity 
      key={label}
      style={[styles.menuItem, isFocused && styles.menuItemFocused]}
      onPress={() => {
        closeDrawer();
        if (comingSoon) {
          Alert.alert(label, 'Màn hình này đang được phát triển, sẽ sớm ra mắt!');
        } else if (screenName) {
          navigation.navigate(screenName);
        }
      }}
    >
      <View style={styles.iconContainer}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={[styles.menuText, isFocused && styles.menuTextFocused]}>{label}</Text>
      {comingSoon && <Text style={styles.soonBadge}>Sắp ra mắt</Text>}
    </TouchableOpacity>
  );

  return (
    <DrawerContext.Provider value={{ openDrawer, closeDrawer, isOpen }}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <StatusBar barStyle="dark-content" />
        
        <MainTabNavigator />

        {isOpen && (
          <TouchableWithoutFeedback onPress={closeDrawer}>
            <Animated.View style={[styles.overlay, { opacity: overlayAnim }]} />
          </TouchableWithoutFeedback>
        )}

        <Animated.View 
          style={[
            styles.drawerContainer, 
            { transform: [{ translateX: slideAnim }] }
          ]}
        >
          {/* Header Profile */}
          <TouchableOpacity 
            style={styles.profileHeader}
            onPress={() => {
              closeDrawer();
              navigation.navigate('ProfileScreen');
            }}
          >
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarContainer}>
                <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.profileName} numberOfLines={1}>{displayName}</Text>
              <Text style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>Xem hồ sơ cá nhân</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Menu */}
          <Animated.ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              {renderMenuItem("home", "Home", "#6366F1", true, "Home")}
            </View>

            <Text style={styles.sectionTitle}>QUICK ACCESS</Text>
            <View style={styles.section}>
              {renderMenuItem("calendar-outline", "Meal Plans", "#10B981", false, "Food")}
              {renderMenuItem("fitness-outline", "Workouts", "#EC4899", false, "WorkoutsScreen")}
              {renderMenuItem("time-outline", "History", "#0284C7", false, "HistoryScreen")}

              {/* Nhóm tăng tương tác hàng ngày */}
              {renderMenuItem("cart-outline", "Grocery List", "#F59E0B", false, "GroceryList")}
              {renderMenuItem("water-outline", "Water Tracker", "#3B82F6", false, "Progress")}
              {renderMenuItem("pulse-outline", "Health Score", "#8B5CF6", false, "HealthScore")}

              {/* Cài đặt */}
              {renderMenuItem("settings-outline", "Settings", "#6B7280", false, "Settings")}
            </View>

            {/* Chỉ hiện với tài khoản có vai trò quản trị (quyền thật do Supabase kiểm soát) */}
            {isStaff && (
              <>
                <Text style={styles.sectionTitle}>QUẢN TRỊ</Text>
                <View style={styles.section}>
                  {renderMenuItem("shield-checkmark-outline", "Quản trị", "#0F766E", false, "AdminHome")}
                </View>
              </>
            )}
          </Animated.ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
              <Ionicons name="log-out-outline" size={20} color="#EF4444" />
              <Text style={styles.logoutText}>Đăng xuất</Text>
            </TouchableOpacity>
            <Text style={styles.versionText}>EatB v1.0</Text>
            {/* Ghi nguồn dữ liệu bài tập theo giấy phép RepDB (bản miễn phí yêu cầu hiển thị lời ghi nguồn) */}
            <TouchableOpacity onPress={() => Linking.openURL('https://repdb.co')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.creditText}>Exercise data by RepDB (repdb.co)</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </DrawerContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000', zIndex: 99 },
  drawerContainer: {
    position: 'absolute', top: 0, bottom: 0, left: 0, width: DRAWER_WIDTH,
    backgroundColor: '#F8FAFC', zIndex: 100, borderTopRightRadius: 20, borderBottomRightRadius: 20,
    paddingTop: 40, elevation: 10, shadowColor: '#000', shadowOffset: { width: 5, height: 0 },
    shadowOpacity: 0.2, shadowRadius: 10,
  },
  profileHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15 },
  avatarContainer: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#38BDF8', justifyContent: 'center', alignItems: 'center' },
  avatarImage: { width: 44, height: 44, borderRadius: 22 },
  avatarText: { color: 'white', fontSize: 20, fontWeight: 'bold' },
  profileName: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginHorizontal: 20, marginBottom: 10 },
  section: { paddingHorizontal: 16, marginBottom: 15 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: '#9CA3AF', paddingHorizontal: 24, marginBottom: 10, letterSpacing: 1 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, marginBottom: 4 },
  menuItemFocused: { backgroundColor: '#EEF2FF' },
  iconContainer: { width: 30, alignItems: 'center' },
  menuText: { fontSize: 15, fontWeight: '500', color: '#4B5563', marginLeft: 12 },
  menuTextFocused: { color: '#4F46E5', fontWeight: '600' },
  footer: { padding: 20, alignItems: 'center' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingVertical: 12, borderRadius: 12, backgroundColor: '#FEF2F2', marginBottom: 12 },
  logoutText: { color: '#EF4444', fontSize: 15, fontWeight: '600', marginLeft: 8 },
  versionText: { color: '#D1D5DB', fontSize: 12 },
  creditText: { color: '#9CA3AF', fontSize: 11, marginTop: 4, textDecorationLine: 'underline' },
  soonBadge: { marginLeft: 'auto', fontSize: 10, fontWeight: '600', color: '#9CA3AF', backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
});