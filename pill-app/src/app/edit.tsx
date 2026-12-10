import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { DAYS, doseItems, formatTime, hhmm, plural, totalPills } from '../../protocol';
import { useStore } from '../store';
import { Button, C, Card, PillGrid, Screen, SlotIcon, Stepper, s } from '../ui';

export default function Edit() {
  const { slots, boxes, saveSlots } = useStore();
  const i = Number(useLocalSearchParams<{ slot: string }>().slot) || 0;
  const [slot, setSlot] = useState(slots[i]);
  const [picking, setPicking] = useState(false);
  const [h, m] = slot.at.split(':').map(Number);
  const countOf = (box: number) => slot.pills.find((p) => p.box === box)?.count ?? 0;
  const setCount = (box: number, count: number) =>
    setSlot({ ...slot, pills: [...slot.pills.filter((p) => p.box !== box), { box, count }].filter((p) => p.count > 0) });

  async function save() {
    await saveSlots(slots.map((x, j) => (j === i ? slot : x)));
    router.back();
  }

  return (
    <Screen back title="Edit Schedule"
      right={<Pressable accessibilityRole="button" onPress={save}><Text style={{ color: C.primary, fontSize: 17, fontWeight: '600' }}>Save</Text></Pressable>}>
      <Card style={{ gap: 14 }}>
        <View style={s.row}>
          <SlotIcon index={i} size={38} />
          <Text style={[s.h1, { flex: 1 }]}>{slot.name}</Text>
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
            onChange={(e, d) => { setPicking(false); if (e.type === 'set' && d) setSlot({ ...slot, at: hhmm(d) }); }} />
        )}
      </Card>

      <Text style={s.h2}>Pills from each compartment</Text>
      <Card style={{ gap: 12 }}>
        {Array.from({ length: boxes }, (_, k) => k + 1).map((box) => (
          <View key={box} style={s.rowBetween}>
            <Text style={s.body}>Compartment {box}</Text>
            <Stepper value={countOf(box)} min={0} max={9} label={`pills from compartment ${box}`} onChange={(n) => setCount(box, n)} />
          </View>
        ))}
        <View style={s.divider} />
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <PillGrid compact count={boxes} take={doseItems(slot)} />
          <Text style={s.h2}>{plural(totalPills(slot))} in total</Text>
        </View>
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
      <Button title="Save Schedule" onPress={save} />
    </Screen>
  );
}
