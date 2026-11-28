import 'react-native-gesture-handler'; // 🌟 BẮT BUỘC NẰM Ở DÒNG ĐẦU TIÊN
import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { supabase } from './src/screens/supabase';

import RegisterScreen from './src/screens/RegisterScreen';
import LoginScreen from './src/screens/LoginScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import FoodListScreen from './src/screens/FoodListScreen';
import FoodDetailScreen from './src/screens/FoodDetailScreen';
import AppDrawer from './src/screens/AppDrawer';
import ProfileScreen from './src/screens/ProfileScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import WorkoutsScreen from './src/screens/WorkoutsScreen';
import GroceryListScreen from './src/screens/GroceryListScreen';
import HealthScoreScreen from './src/screens/HealthScoreScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AdminHomeScreen from './src/screens/AdminHomeScreen';
import AdminAuditLogScreen from './src/screens/AdminAuditLogScreen';
import AdminReportsScreen from './src/screens/AdminReportsScreen';
import AdminPostsScreen from './src/screens/AdminPostsScreen';
import AdminUsersScreen from './src/screens/AdminUsersScreen';
import AdminUserDetailScreen from './src/screens/AdminUserDetailScreen';
import AdminFoodsScreen from './src/screens/AdminFoodsScreen';
import AdminFoodEditScreen from './src/screens/AdminFoodEditScreen';
import AdminWorkoutsScreen from './src/screens/AdminWorkoutsScreen';
import AdminWorkoutEditScreen from './src/screens/AdminWorkoutEditScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  const [initialRoute, setInitialRoute] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      let route = 'Login';
      try {
        const { data: { session } } = await supabase.auth.getSession();

        if (session?.user) {
          const { data: { user }, error: userError } = await supabase.auth.getUser();

          if (!user) {
            if (userError?.name !== 'AuthRetryableFetchError') {
              await supabase.auth.signOut();
            }
          } else {
            const { data: profile, error: profileError } = await supabase
              .from('profiles')
              .select('id')
              .eq('id', user.id)
              .maybeSingle();

            route = profileError || profile ? 'MainApp' : 'Onboarding';
          }
        }
      } catch (err) {
        console.log('Lỗi kiểm tra phiên đăng nhập:', err?.message);
      }
      if (!cancelled) setInitialRoute(route);
    };

    checkSession();
    return () => { cancelled = true; };
  }, []);

  if (!initialRoute) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator size="large" color="#10B981" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName={initialRoute}>

        {/* Màn hình 1: Đăng nhập, Đăng ký, Quên mật khẩu */}
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Register"
          component={RegisterScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ForgotPassword"
          component={ForgotPasswordScreen}
          options={{ headerShown: false }}
        />

        {/* Màn hình 2: Khảo sát sức khỏe */}
        <Stack.Screen
          name="Onboarding"
          component={OnboardingScreen}
          options={{ title: 'Khảo sát sức khỏe' }}
        />

        {/* Màn hình 3: Trang chủ (chứa Menu Drawer và Tabs) */}
        <Stack.Screen
          name="MainApp"
          component={AppDrawer}
          options={{ headerShown: false }}
        />

        {/* Màn hình 4: Danh sách món ăn AI */}
        <Stack.Screen
          name="FoodList"
          component={FoodListScreen}
          options={{ title: 'Thực đơn gợi ý từ AI' }}
        />

        <Stack.Screen
          name="FoodDetail"
          component={FoodDetailScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="ProfileScreen"
          component={ProfileScreen}
          options={{ headerShown: false }}
        />

        {/* Màn hình 5: Lịch sử hoạt động và Tập luyện (tự có header riêng) */}
        <Stack.Screen
          name="HistoryScreen"
          component={HistoryScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="WorkoutsScreen"
          component={WorkoutsScreen}
          options={{ headerShown: false }}
        />

        {/* Màn hình 6: Danh sách mua sắm, Điểm sức khỏe, Cài đặt (tên route khớp với menu trong AppDrawer) */}
        <Stack.Screen
          name="GroceryList"
          component={GroceryListScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="HealthScore"
          component={HealthScoreScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ headerShown: false }}
        />

        {/* Màn hình 7: Quản trị (chỉ tài khoản có vai trò mới vào được, quyền do Supabase kiểm soát) */}
        <Stack.Screen
          name="AdminHome"
          component={AdminHomeScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminAuditLog"
          component={AdminAuditLogScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminReports"
          component={AdminReportsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminPosts"
          component={AdminPostsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminUsers"
          component={AdminUsersScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminUserDetail"
          component={AdminUserDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminFoods"
          component={AdminFoodsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminFoodEdit"
          component={AdminFoodEditScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminWorkouts"
          component={AdminWorkoutsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminWorkoutEdit"
          component={AdminWorkoutEditScreen}
          options={{ headerShown: false }}
        />

      </Stack.Navigator>
    </NavigationContainer>
  );
}