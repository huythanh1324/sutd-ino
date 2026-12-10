import { Pressable, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MAX_SLOTS, doseItems, formatTime, plural, totalPills } from '../../../protocol';
import { useStore } from '../../store';
import { Button, C, Card, Screen, SlotIcon, s } from '../../ui';

export default function Schedule() {
  const { slots, saveSlots } = useStore();
  const full = slots.length >= MAX_SLOTS;
  return (
    <Screen title="Schedule">
      <Text style={s.h2}>Your Medication Schedule</Text>
      {slots.length === 0 && (
        <Card><Text style={s.muted}>No dose times yet. Add one to start lighting up your pill box.</Text></Card>
      )}
      {slots.map((slot) => {
        const items = doseItems(slot);
        return (
          <Pressable key={slot.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/edit', params: { id: slot.id } })}>
            <Card style={s.row}>
              <SlotIcon at={slot.at} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={s.body}>{slot.name}</Text>
                <Text style={s.h2}>{formatTime(slot.at)}</Text>
                <Text style={s.muted}>
                  {items.length ? `${plural(totalPills(slot))} · compartment${items.length === 1 ? '' : 's'} ${items.map((p) => p.box).join(', ')}` : 'No pills set'}
                </Text>
              </View>
              <Switch accessibilityLabel={`${slot.name} on`} value={slot.on} trackColor={{ true: C.primary }}
                onValueChange={(on) => saveSlots(slots.map((x) => (x.id === slot.id ? { ...x, on } : x)))} />
            </Card>
          </Pressable>
        );
      })}
      <Button icon="add" outline title={full ? `Up to ${MAX_SLOTS} dose times` : 'Add a dose time'} disabled={full}
        onPress={() => router.push({ pathname: '/edit', params: { id: 'new' } })} />
      <Card style={[s.row, { backgroundColor: '#EAF1FD' }]}>
        <Ionicons name="information-circle-outline" size={24} color={C.primary} />
        <Text style={[s.muted, { flex: 1 }]}>
          Tap a time to change it, choose how many pills to take from each compartment, or delete it.
        </Text>
      </Card>
    </Screen>
  );
}
