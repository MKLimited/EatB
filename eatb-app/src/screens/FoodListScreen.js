import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, Image, 
  ActivityIndicator, TextInput, FlatList, KeyboardAvoidingView, Platform, Keyboard, ScrollView, SafeAreaView,
  LayoutAnimation, UIManager, Alert, StatusBar 
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from './supabase'; 
import { todayLocal } from '../utils/date';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const KeyboardWrapper = Platform.OS === 'ios' ? KeyboardAvoidingView : View;

export default function FoodListScreen({ navigation }) {
  const [mealPlan, setMealPlan] = useState({ breakfast: null, lunch: null, dinner: null });
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isMenuCollapsed, setIsMenuCollapsed] = useState(false);
  const flatListRef = useRef();

  const hasMeal = mealPlan && (
    (mealPlan.breakfast && (mealPlan.breakfast.id || mealPlan.breakfast.Name || mealPlan.breakfast.name)) || 
    (mealPlan.lunch && (mealPlan.lunch.id || mealPlan.lunch.Name || mealPlan.lunch.name)) || 
    (mealPlan.dinner && (mealPlan.dinner.id || mealPlan.dinner.Name || mealPlan.dinner.name))
  );

  useEffect(() => { 
    fetchTodayData(); 

    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setIsMenuCollapsed(true);
      }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardHeight(0)
    );
    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  const fetchTodayData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setIsLoading(false); return; }

      const today = todayLocal();

      const { data: mealData } = await supabase
        .from('meal_plans')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', today)
        .maybeSingle();

      const { data: chatDesc } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100);
      const chatData = chatDesc ? [...chatDesc].reverse() : null;

      if (mealData) {
        setMealPlan({
          breakfast: mealData.breakfast || null,
          lunch: mealData.lunch || null,
          dinner: mealData.dinner || null,
        });
      }

      if (chatData) {
        setMessages(chatData.map(msg => ({
          id: msg.id.toString(), sender: msg.sender, text: msg.content
        })));
      }
    } catch (error) {
      console.error("Lỗi đồng bộ dữ liệu Supabase:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const lastSentAt = useRef(0);

  const sendMessage = async () => {
    if (!inputText.trim() || isAiTyping) return;
    if (Date.now() - lastSentAt.current < 2000) return;
    lastSentAt.current = Date.now();
    const userMsg = inputText.trim().slice(0, 500);
    
    const userMsgId = Date.now().toString();
    setMessages(prev => [...prev, { id: userMsgId, sender: 'user', text: userMsg }]);
    setInputText('');
    setIsAiTyping(true);
    Keyboard.dismiss(); 

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('chat_messages').insert({
        user_id: user.id, sender: 'user', content: userMsg
      });

      const { data, error } = await supabase.functions.invoke('food-chat', {
        body: { message: userMsg, current_plan: mealPlan, date: todayLocal() }
      });

      if (!error && data) {
        setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), sender: 'ai', text: data.ai_response }]);
        
        if (data.new_meal_plan) {
          setMealPlan(data.new_meal_plan);
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setIsMenuCollapsed(false); 
        }

        if (!data.rate_limited) {
          await supabase.from('chat_messages').insert({
            user_id: user.id, sender: 'ai', content: data.ai_response
          });
        }
      } else {
        throw new Error(error?.message || 'Lỗi xử lý AI');
      }
    } catch (error) {
      setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'ai', text: 'Mất kết nối mạng hoặc lỗi máy chủ!' }]);
    } finally {
      setIsAiTyping(false);
    }
  };

  const handleClearData = () => {
    Alert.alert(
      "Làm mới thực đơn",
      "Bạn có chắc chắn muốn xóa thực đơn và lịch sử trò chuyện hôm nay không?",
      [{ text: "Hủy", style: "cancel" }, { text: "Xóa", style: "destructive", onPress: clearDataAPI }]
    );
  };

  const clearDataAPI = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = todayLocal();
      await supabase.from('meal_plans').delete().eq('user_id', user.id).eq('date', today);
      await supabase.from('chat_messages').delete().eq('user_id', user.id);

      setMealPlan({ breakfast: null, lunch: null, dinner: null });
      setMessages([]);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsMenuCollapsed(false);
    } catch (error) {
      console.error("Lỗi xóa dữ liệu:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMenu = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsMenuCollapsed(!isMenuCollapsed);
  };

  const renderMealCard = (mealType, mealData) => {
    if (!mealData || (!mealData.id && !mealData.name && !mealData.Name)) return null;
    const mealTitles = { breakfast: '🌅 Sáng', lunch: '☀️ Trưa', dinner: '🌙 Tối' };
    
    const imageUrl = mealData.image_url || mealData.image || mealData.Image_URL || 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=500';

    return (
      <TouchableOpacity 
        style={styles.mealCardHorizontal} 
        activeOpacity={0.8}
        onPress={() => navigation.navigate('FoodDetail', { food: mealData, mealType })}
      >
        <Image source={{ uri: imageUrl }} style={styles.foodImageHorizontal} />
        <View style={styles.mealInfoHorizontal}>
          <Text style={styles.mealTypeTitle}>{mealTitles[mealType]}</Text>
          <Text style={styles.foodName} numberOfLines={2}>
            {mealData.name_vi || mealData.Name || mealData.name || mealData.RecipeName}
          </Text>
          <Text style={styles.mealCalories}>{mealData.Calories || mealData.calories} Kcal</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardWrapper 
        style={[styles.container, Platform.OS === 'android' && { paddingBottom: keyboardHeight }]} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.topSection, isMenuCollapsed && { paddingBottom: 10 }]}>
          <View style={[styles.menuHeaderRow, isMenuCollapsed && { marginBottom: 0 }]}>
            <Text style={styles.menuHeaderTitle}>Thực đơn hôm nay</Text>
            
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={handleClearData} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={18} color="#EF4444" />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={toggleMenu} style={styles.toggleBtn}>
                <Text style={styles.toggleBtnText}>{isMenuCollapsed ? 'Mở rộng' : 'Thu gọn'}</Text>
                <Ionicons name={isMenuCollapsed ? "chevron-down" : "chevron-up"} size={16} color="#10B981" />
              </TouchableOpacity>
            </View>
          </View>

          {isLoading ? (
            <ActivityIndicator size="large" color="#10B981" style={{ marginVertical: 20 }} />
          ) : (
            !isMenuCollapsed && (
              hasMeal ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
                  {renderMealCard('breakfast', mealPlan.breakfast)}
                  {renderMealCard('lunch', mealPlan.lunch)}
                  {renderMealCard('dinner', mealPlan.dinner)}
                </ScrollView>
              ) : (
                <View style={styles.emptyMenuContainer}>
                  <Ionicons name="restaurant-outline" size={32} color="#D1D5DB" />
                  <Text style={styles.emptyMenuText}>Chưa có thực đơn. Hãy nhắn AI lên món nhé!</Text>
                </View>
              )
            )
          )}
        </View>

        <View style={styles.chatSection}>
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item.id}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 15 }}
            renderItem={({ item }) => (
              <View style={[styles.chatBubble, item.sender === 'user' ? styles.chatUser : styles.chatAi]}>
                <Text style={[styles.chatText, item.sender === 'user' ? {color: '#FFFFFF'} : {color: '#374151'}]}>
                  {item.text}
                </Text>
              </View>
            )}
          />
          {isAiTyping && <Text style={styles.typingText}>AI đang phân tích và tìm món...</Text>}
        </View>

        <View style={[styles.inputSection, { marginBottom: keyboardHeight > 0 ? 8 : 80 }]}>
          <TextInput
            style={styles.input}
            placeholder="Bạn muốn đổi món gì?"
            placeholderTextColor="#9CA3AF"
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={sendMessage}
            returnKeyType="send"
            maxLength={500}
          />
          <TouchableOpacity style={styles.sendBtn} onPress={sendMessage}>
            <Ionicons name="send" size={18} color="#FFFFFF" style={{ marginLeft: 3 }} />
          </TouchableOpacity>
        </View>
      </KeyboardWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { 
    flex: 1, 
    backgroundColor: '#F3F4F6',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0
  }, 
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  topSection: { 
    backgroundColor: '#FFFFFF', paddingTop: 10, paddingBottom: 15, 
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24, 
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 5, zIndex: 10 
  },
  menuHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 10 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  deleteBtn: { backgroundColor: '#FEF2F2', padding: 6, borderRadius: 12, marginRight: 10 },
  menuHeaderTitle: { fontSize: 15, fontWeight: '700', color: '#374151' },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ECFDF5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  toggleBtnText: { fontSize: 12, fontWeight: '600', color: '#10B981', marginRight: 4 },
  horizontalScroll: { paddingHorizontal: 16, gap: 12 },
  mealCardHorizontal: { 
    width: 140, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, 
    borderColor: '#F3F4F6', overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 
  },
  foodImageHorizontal: { width: '100%', height: 85, backgroundColor: '#E5E7EB' }, 
  mealInfoHorizontal: { padding: 10 },
  mealTypeTitle: { fontSize: 12, fontWeight: '700', color: '#6B7280', marginBottom: 4 },
  foodName: { fontSize: 13.5, fontWeight: '700', color: '#1F2937', marginBottom: 4 },
  mealCalories: { fontSize: 13, fontWeight: '800', color: '#F59E0B' },
  emptyMenuContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 20 },
  emptyMenuText: { color: '#6B7280', fontSize: 13, marginTop: 8, fontStyle: 'italic' },
  chatSection: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  chatBubble: { 
    maxWidth: '82%', paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2 
  },
  chatUser: { alignSelf: 'flex-end', backgroundColor: '#10B981', borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 4 },
  chatAi: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 4 },
  chatText: { fontSize: 15, lineHeight: 22 },
  typingText: { fontSize: 12, color: '#6B7280', fontStyle: 'italic', marginBottom: 12, marginLeft: 10 },
  inputSection: { 
    flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF', 
    borderRadius: 24, marginHorizontal: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5, shadowOffset: { width: 0, height: -2 }, elevation: 5, alignItems: 'center' 
  },
  input: { flex: 1, backgroundColor: '#F9FAFB', minHeight: 44, borderRadius: 22, paddingHorizontal: 16, fontSize: 14, borderWidth: 1, borderColor: '#E5E7EB' },
  sendBtn: { marginLeft: 12, backgroundColor: '#10B981', width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', shadowColor: '#10B981', shadowOpacity: 0.3, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3 }
});