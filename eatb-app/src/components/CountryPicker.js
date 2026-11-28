import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, Modal, FlatList, TextInput, StyleSheet, ActivityIndicator, SafeAreaView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../screens/supabase';

export default function CountryPicker({ value, onChange, label = 'Quốc gia bạn đang sinh sống', style }) {
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('countries')
        .select('id, name, code, priority')
        .order('priority', { ascending: true })
        .order('name', { ascending: true });
      if (error) console.log('Lỗi tải danh sách quốc gia:', error.message);
      if (!cancelled) {
        setCountries(data ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const selected = useMemo(() => countries.find((c) => c.id === value) ?? null, [countries, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? countries.filter((c) => c.name.toLowerCase().includes(q) || String(c.code).includes(q)) : countries;
  }, [countries, query]);

  const choose = (country) => {
    onChange(country);
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={style}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <TouchableOpacity style={styles.field} onPress={() => setOpen(true)} activeOpacity={0.8}>
        {loading ? (
          <ActivityIndicator size="small" color="#9CA3AF" />
        ) : (
          <Text style={selected ? styles.value : styles.placeholder}>
            {selected ? selected.name : 'Chọn quốc gia'}
          </Text>
        )}
        <Ionicons name="chevron-down" size={18} color="#9CA3AF" />
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Chọn quốc gia</Text>
            <TouchableOpacity onPress={() => setOpen(false)}>
              <Ionicons name="close" size={26} color="#1F2937" />
            </TouchableOpacity>
          </View>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color="#9CA3AF" />
            <TextInput
              style={styles.searchInput}
              placeholder="Tìm quốc gia"
              placeholderTextColor="#9CA3AF"
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
            />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(c) => String(c.id)}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.row} onPress={() => choose(item)}>
                <Text style={[styles.rowText, item.id === value && styles.rowTextActive]}>{item.name}</Text>
                {item.id === value && <Ionicons name="checkmark" size={20} color="#10B981" />}
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={styles.empty}>Không tìm thấy quốc gia phù hợp</Text>}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '700', color: '#4B5563', marginTop: 15, marginBottom: 8 },
  field: {
    height: 52, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  value: { fontSize: 15, color: '#1F2937' },
  placeholder: { fontSize: 15, color: '#9CA3AF' },
  modal: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#1F2937' },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 12,
    marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, height: 44,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, color: '#111827' },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  rowText: { fontSize: 15, color: '#1F2937' },
  rowTextActive: { fontWeight: '800', color: '#059669' },
  empty: { textAlign: 'center', color: '#9CA3AF', marginTop: 40 },
});