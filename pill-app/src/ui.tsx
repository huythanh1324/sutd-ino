import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { boxLabel, type Pill } from '../protocol';
import { useStore } from './store';

export const C = {
  primary: '#1E6FF2',
  bg: '#F3F7FF',
  card: '#FFFFFF',
  text: '#0F1B3D',
  muted: '#5B6B8C',
  line: '#E3EBF8',
  green: '#22B35E',
  greenBg: '#E6F7EC',
  red: '#E5484D',
  sun: '#F5A623',
  cell: '#DDEAFE',
  cellBorder: '#B7D0FA',
};

export function Screen({ title, back, right, children }: {
  title?: string; back?: boolean; right?: ReactNode; children: ReactNode;
}) {
  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {(title || back) && (
        <View style={s.header}>
          <View style={s.headerSide}>
            {back && (
              <Pressable accessibilityLabel="Back" hitSlop={12} onPress={() => router.back()}>
                <Ionicons name="chevron-back" size={26} color={C.primary} />
              </Pressable>
            )}
          </View>
          <Text style={s.headerTitle}>{title}</Text>
          <View style={[s.headerSide, { alignItems: 'flex-end' }]}>{right}</View>
        </View>
      )}
      <ScrollView contentContainerStyle={s.content}>{children}</ScrollView>
    </SafeAreaView>
  );
}

export const Card = ({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) =>
  <View style={[s.card, style]}>{children}</View>;

export function Button({ title, icon, outline, onPress, disabled }: {
  title: string; icon?: keyof typeof Ionicons.glyphMap; outline?: boolean; onPress: () => void; disabled?: boolean;
}) {
  const color = outline ? C.primary : '#fff';
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, outline && s.btnOutline, (pressed || disabled) && { opacity: 0.6 }]}>
      {icon && <Ionicons name={icon} size={20} color={color} />}
      <Text style={[s.btnText, { color }]}>{title}</Text>
    </Pressable>
  );
}

// Bluetooth state; tap for the Bluetooth screen
export function ConnBadge() {
  const { device, box } = useStore();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/bluetooth')} style={s.badge}>
      <Ionicons name="bluetooth" size={16} color={device ? C.primary : C.muted} />
      <Text style={s.badgeText}>
        {!box ? 'Choose your box' : device ? `Connected to ${boxLabel(box.id)}` : `${boxLabel(box.id)} not connected`}
      </Text>
      <View style={[s.dot, { backgroundColor: device ? C.green : '#B8C2D6' }]} />
    </Pressable>
  );
}

// The pill box: compartments 1..count, 4 per row; the ones in `take` glow with their pill count.
// With onPressBox the compartments are buttons (picking them for a dose).
const BOX_DEPTH = 4;   // compartments in each column of the real box, front to back

export function PillGrid({ count, take = [], compact, onPressBox }: {
  count: number; take?: Pill[]; compact?: boolean; onPressBox?: (box: number) => void;
}) {
  // Drawn as the real box looks from its front (the screen side): compartment 1 front-left, 1-4 running
  // away from you, then 5-8 in the next column to the right (enclosure/pillbox.scad, boxPixel() in the firmware).
  const size = compact ? 30 : 52;
  const cols = Math.ceil(count / BOX_DEPTH);
  const rows = Array.from({ length: BOX_DEPTH }, (_, r) =>
    Array.from({ length: cols }, (_, c) => c * BOX_DEPTH + BOX_DEPTH - r).filter((box) => box <= count));
  return (
    <View style={{ gap: compact ? 4 : 6 }}>
      {rows.map((row) => (
        <View key={row[0]} style={s.gridRow}>
          {row.map((box) => {
            const n = take.find((p) => p.box === box)?.count;
            const label = `Compartment ${box}${n ? `, take ${n}` : ''}`;
            const style = [s.cell, { width: size, height: size }, !!n && s.cellOn];
            const inner = (
              <>
                <Text style={[s.cellNum, compact && { fontSize: 11 }, !!n && { color: '#fff' }]}>{box}</Text>
                {!!n && !compact && <Text style={s.cellCount}>×{n}</Text>}
              </>
            );
            return onPressBox ? (
              <Pressable key={box} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: !!n }}
                onPress={() => onPressBox(box)} style={({ pressed }) => [...style, pressed && { opacity: 0.6 }]}>
                {inner}
              </Pressable>
            ) : (
              <View key={box} accessibilityLabel={label} style={style}>{inner}</View>
            );
          })}
        </View>
      ))}
      <Text style={[s.muted, { textAlign: 'center', fontSize: compact ? 11 : 13 }]}>Front of the box (screen side)</Text>
    </View>
  );
}

export function Stepper({ value, min, max, label, onChange }: {
  value: number; min: number; max: number; label: string; onChange: (n: number) => void;
}) {
  return (
    <View style={s.row}>
      <Pressable accessibilityLabel={`Fewer ${label}`} disabled={value <= min} style={[s.step, value <= min && { opacity: 0.4 }]}
        onPress={() => onChange(value - 1)}>
        <Ionicons name="remove" size={22} color={C.primary} />
      </Pressable>
      <Text style={[s.h2, { minWidth: 24, textAlign: 'center' }]}>{value}</Text>
      <Pressable accessibilityLabel={`More ${label}`} disabled={value >= max} style={[s.step, value >= max && { opacity: 0.4 }]}
        onPress={() => onChange(value + 1)}>
        <Ionicons name="add" size={22} color={C.primary} />
      </Pressable>
    </View>
  );
}

// Sun for daytime doses, moon for the evening and night ones
export function SlotIcon({ at, size = 32 }: { at: string; size?: number }) {
  const h = Number(at.slice(0, 2));
  const day = h >= 5 && h < 18;
  return <Ionicons name={day ? 'sunny' : 'moon'} size={size} color={day ? C.sun : C.primary} />;
}

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  headerSide: { width: 60 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '700', color: C.text },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, shadowColor: '#1E6FF2', shadowOpacity: 0.08, shadowRadius: 12, elevation: 2 },
  btn: { backgroundColor: C.primary, borderRadius: 28, paddingVertical: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  btnOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.primary, paddingVertical: 12 },
  btnText: { fontSize: 17, fontWeight: '600' },
  badge: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E8F0FE', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  badgeText: { fontSize: 14, color: C.text, fontWeight: '500' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cell: { backgroundColor: C.cell, borderColor: C.cellBorder, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cellOn: { backgroundColor: C.primary, borderColor: '#0B4FC4', borderWidth: 2.5, shadowColor: C.primary, shadowOpacity: 0.6, shadowRadius: 8, elevation: 6 },
  cellNum: { fontSize: 16, fontWeight: '700', color: C.primary },
  cellCount: { fontSize: 13, fontWeight: '600', color: '#fff' },
  h1: { fontSize: 22, fontWeight: '700', color: C.text },
  h2: { fontSize: 18, fontWeight: '700', color: C.text },
  body: { fontSize: 16, color: C.text },
  muted: { fontSize: 14, color: C.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { height: 1, backgroundColor: C.line },
  step: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E8EEF8', alignItems: 'center', justifyContent: 'center' },
});
