import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export function StatCard({ label, value, hint, color = '#0F766E', style }) {
  return (
    <View style={[styles.statCard, style]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {!!hint && <Text style={styles.statHint}>{hint}</Text>}
    </View>
  );
}

export function MiniBars({ data, color = '#10B981', height = 70 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View>
      <View style={[styles.barsRow, { height }]}>
        {data.map((d, i) => (
          <View key={`${d.label}-${i}`} style={styles.barSlot}>
            <View style={[styles.bar, { height: `${Math.max((d.value / max) * 100, d.value > 0 ? 4 : 0)}%`, backgroundColor: color }]} />
          </View>
        ))}
      </View>
      {data.length > 1 && (
        <View style={styles.axis}>
          <Text style={styles.axisText}>{data[0].label}</Text>
          <Text style={styles.axisText}>{data[data.length - 1].label}</Text>
        </View>
      )}
    </View>
  );
}

export function BarList({ items, color = '#0F766E' }) {
  const total = items.reduce((s, i) => s + i.count, 0) || 1;
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <View>
      {items.map((item) => (
        <View key={item.label} style={styles.listRow}>
          <View style={styles.listHead}>
            <Text style={styles.listLabel} numberOfLines={1}>{item.label}</Text>
            <Text style={styles.listValue}>{item.count} · {Math.round((item.count / total) * 100)}%</Text>
          </View>
          <View style={styles.listTrack}>
            <View style={[styles.listFill, { width: `${(item.count / max) * 100}%`, backgroundColor: color }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function SectionTitle({ children }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const styles = StyleSheet.create({
  statCard: {
    flex: 1, minWidth: '30%', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12,
    borderWidth: 1, borderColor: '#F1F5F9',
  },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11, color: '#6B7280', marginTop: 2, fontWeight: '600' },
  statHint: { fontSize: 10, color: '#9CA3AF', marginTop: 2 },

  barsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisText: { fontSize: 10, color: '#9CA3AF' },

  listRow: { marginBottom: 10 },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  listLabel: { flex: 1, fontSize: 13, color: '#1F2937', fontWeight: '600', marginRight: 8 },
  listValue: { fontSize: 12, color: '#6B7280' },
  listTrack: { height: 6, backgroundColor: '#F3F4F6', borderRadius: 3, overflow: 'hidden' },
  listFill: { height: '100%', borderRadius: 3 },

  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#374151', marginTop: 22, marginBottom: 10 },
});