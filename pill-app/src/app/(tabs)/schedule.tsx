import { Pressable, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MAX_BOXES, doseItems, formatTime, plural, totalPills } from '../../../protocol';
import { useStore } from '../../store';
import { C, Card, Screen, SlotIcon, Stepper, s } from '../../ui';

export default function Schedule() {
  const { slots, boxes, saveSlots, setBoxes } = useStore();
  return (
    <Screen title="Schedule">
      <Card style={s.rowBetween}>
        <View>
          <Text style={s.h2}>Pill box</Text>
          <Text style={s.muted}>Compartments, one medicine each</Text>
        </View>
        <Stepper value={boxes} min={1} max={MAX_BOXES} label="compartments" onChange={setBoxes} />
      </Card>

      <Text style={s.h2}>Your Medication Schedule</Text>
      {slots.map((slot, i) => {
        const items = doseItems(slot);
        return (
          <Pressable key={i} accessibilityRole="button" onPress={() => router.push({ pathname: '/edit', params: { slot: i } })}>
            <Card style={s.row}>
              <SlotIcon index={i} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={s.body}>{slot.name}</Text>
                <Text style={s.h2}>{formatTime(slot.at)}</Text>
                <Text style={s.muted}>
                  {items.length ? `${plural(totalPills(slot))} · compartment${items.length === 1 ? '' : 's'} ${items.map((p) => p.box).join(', ')}` : 'No pills set'}
                </Text>
              </View>
              <Switch accessibilityLabel={`${slot.name} on`} value={slot.on} trackColor={{ true: C.primary }}
                onValueChange={(on) => saveSlots(slots.map((x, j) => (j === i ? { ...x, on } : x)))} />
            </Card>
          </Pressable>
        );
      })}
      <Card style={[s.row, { backgroundColor: '#EAF1FD' }]}>
        <Ionicons name="information-circle-outline" size={24} color={C.primary} />
        <Text style={[s.muted, { flex: 1 }]}>Tap a time to choose how many pills to take from each compartment, or turn it off.</Text>
      </Card>
    </Screen>
  );
}
