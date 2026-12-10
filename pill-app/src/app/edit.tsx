import { useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import {
  MAX_BOXES, NAME_MAX, DAYS, Slot, cleanName, doseItems, formatTime, hhmm, nameFor, newSlot, payloadFits, plural, totalPills,
} from '../../protocol';
import { useStore } from '../store';
import { Button, C, Card, PillGrid, Screen, SlotIcon, Stepper, s } from '../ui';

// The next full hour, as the time for a new dose
const nextHour = () => `${String((new Date().getHours() + 1) % 24).padStart(2, '0')}:00`;

export default function Edit() {
  const { slots } = useStore();
  const { id } = useLocalSearchParams<{ id: string }>();
  const found = slots.find((x) => x.id === id);
  if (id !== 'new' && !found) {
    return <Screen back title="Edit Schedule"><Text style={s.muted}>This dose time was deleted.</Text></Screen>;
  }
  return <EditSlot initial={found ?? newSlot(nextHour())} isNew={!found} />;
}

function EditSlot({ initial, isNew }: { initial: Slot; isNew: boolean }) {
  const { slots, saveSlots } = useStore();
  const [slot, setSlot] = useState(initial);
  const [named, setNamed] = useState(!isNew); // a new time's name follows its time until the user types one
  const [picking, setPicking] = useState(false);
  const [h, m] = slot.at.split(':').map(Number);
  const items = doseItems(slot);
  // 0 pills drops the compartment from the dose
  const setCount = (box: number, count: number) =>
    setSlot({ ...slot, pills: [...slot.pills.filter((p) => p.box !== box), { box, count }].filter((p) => p.count > 0) });
  // Tapping a compartment on the grid picks it (1 pill) or removes it
  const toggle = (box: number) => setCount(box, items.some((p) => p.box === box) ? 0 : 1);

  const setTime = (at: string) => setSlot({ ...slot, at, name: named ? slot.name : nameFor(at) });

  async function save() {
    const done = { ...slot, name: cleanName(slot.name) || nameFor(slot.at) };
    const next = isNew ? [...slots, done] : slots.map((x) => (x.id === done.id ? done : x));
    if (!payloadFits(next)) {
      Alert.alert('Too much for the pill box',
        'The box can only store so many doses and compartments. Delete a dose time, or take pills from fewer compartments.');
      return;
    }
    await saveSlots(next);
    router.back();
  }

  const remove = () => Alert.alert(`Delete ${slot.name}?`, `The box and your phone stop reminding you at ${formatTime(slot.at)}.`, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete', style: 'destructive',
      onPress: async () => { await saveSlots(slots.filter((x) => x.id !== slot.id)); router.back(); },
    },
  ]);

  return (
    <Screen back title={isNew ? 'New Dose Time' : 'Edit Schedule'}
      right={<Pressable accessibilityRole="button" onPress={save}><Text style={{ color: C.primary, fontSize: 17, fontWeight: '600' }}>Save</Text></Pressable>}>
      <Card style={{ gap: 14 }}>
        <View style={s.row}>
          <SlotIcon at={slot.at} size={38} />
          <TextInput accessibilityLabel="Dose name" value={slot.name} maxLength={NAME_MAX} placeholder={nameFor(slot.at)}
            onChangeText={(name) => { setNamed(true); setSlot({ ...slot, name }); }}
            style={[s.h1, { flex: 1, paddingVertical: 0 }]} />
          <Switch accessibilityLabel="Dose on" value={slot.on} trackColor={{ true: C.primary }}
            onValueChange={(on) => setSlot({ ...slot, on })} />
        </View>
        <View style={s.divider} />
        <Pressable accessibilityRole="button" style={s.rowBetween} onPress={() => setPicking(true)}>
          <Text style={s.body}>Time</Text>
          <View style={s.row}>
            <Text style={s.body}>{formatTime(slot.at)}</Text>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </View>
        </Pressable>
        {picking && (
          <DateTimePicker mode="time" value={new Date(2000, 0, 1, h, m)}
            onChange={(e, d) => { setPicking(false); if (e.type === 'set' && d) setTime(hhmm(d)); }} />
        )}
      </Card>

      <Text style={s.h2}>Compartments to open</Text>
      <Card style={{ gap: 14 }}>
        <Text style={s.muted}>Tap the compartments on your pill box to take pills from at this time. Tap again to remove one.</Text>
        <View style={{ alignItems: 'center' }}>
          <PillGrid count={MAX_BOXES} take={items} onPressBox={toggle} />
        </View>
        {items.length > 0 && <View style={s.divider} />}
        {items.map((p) => (
          <View key={p.box} style={s.rowBetween}>
            <Text style={s.body}>Compartment {p.box}</Text>
            <Stepper value={p.count} min={0} max={9} label={`pills from compartment ${p.box}`} onChange={(n) => setCount(p.box, n)} />
          </View>
        ))}
        <View style={s.divider} />
        <Text style={[s.h2, { textAlign: 'center' }]}>
          {items.length ? `${plural(totalPills(slot))} from ${plural(items.length, 'compartment')}` : 'No compartments picked yet'}
        </Text>
      </Card>

      <Text style={s.h2}>Repeat on</Text>
      <View style={[s.row, { gap: 6, flexWrap: 'wrap' }]}>
        {DAYS.map((d, bit) => {
          const on = ((slot.days >> bit) & 1) === 1;
          return (
            <Pressable key={d} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              onPress={() => setSlot({ ...slot, days: slot.days ^ (1 << bit) })}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: on ? C.primary : '#E8EEF8' }}>
              <Text style={{ color: on ? '#fff' : C.text, fontWeight: '500' }}>{d}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button title={isNew ? 'Add Dose Time' : 'Save Schedule'} onPress={save} />
      {!isNew && <Button outline icon="trash-outline" title="Delete this time" onPress={remove} />}
    </Screen>
  );
}
