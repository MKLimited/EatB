import React, { useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet, TouchableOpacity, LayoutAnimation, Platform, UIManager } from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

import DashboardScreen from './DashboardScreen';
import FoodListScreen from './FoodListScreen';
import ProgressScreen from './ProgressScreen';
import CommunityScreen from './CommunityScreen'; 

const Tab = createBottomTabNavigator();

export default function MainTabNavigator() {
  const [isTabCollapsed, setIsTabCollapsed] = useState(false);

  const toggleTabBar = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsTabCollapsed(!isTabCollapsed);
  };

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        initialRouteName="Home"
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarShowLabel: false,
          tabBarActiveTintColor: '#000000',
          tabBarInactiveTintColor: '#A0AEC0',
          tabBarStyle: {
            position: 'absolute',
            bottom: isTabCollapsed ? -90 : 15, 
            left: 20,
            right: 20,
            elevation: 0,
            backgroundColor: '#FFFFFF',
            borderRadius: 28,
            height: 54,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.05,
            shadowRadius: 12,
            borderTopWidth: 0,
            opacity: isTabCollapsed ? 0 : 1,
          },
          tabBarIcon: ({ focused, color }) => {
            let iconName;

            if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
            else if (route.name === 'Food') iconName = focused ? 'restaurant' : 'restaurant-outline';
            else if (route.name === 'Progress') iconName = focused ? 'bar-chart' : 'bar-chart-outline';
            else if (route.name === 'Community') iconName = focused ? 'people' : 'people-outline';

            return <Ionicons name={iconName} size={24} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Home" component={DashboardScreen} />
        <Tab.Screen name="Food" component={FoodListScreen} />
        <Tab.Screen name="Progress" component={ProgressScreen} /> 
        <Tab.Screen name="Community" component={CommunityScreen} />
      </Tab.Navigator>

      <TouchableOpacity 
        style={[styles.collapseButton, { bottom: isTabCollapsed ? 16 : 78 }]} 
        onPress={toggleTabBar}
        activeOpacity={0.8}
      >
        <Ionicons 
          name={isTabCollapsed ? "chevron-up" : "chevron-down"} 
          size={14} 
          color="#6B7280" 
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  collapseButton: {
    position: 'absolute',
    right: 20, 
    width: 32,
    height: 32,
    borderRadius: 15,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 1000, 
  }
});