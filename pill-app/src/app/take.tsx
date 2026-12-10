import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { MAX_BOXES, DAY_NAMES, dayLabel, dueDose, formatTime, nextDose, plural } from '../../protocol';
import { useStore } from '../store';
import { Button, C, Card, ConnBadge, PillGrid, Screen, s } from '../ui';

export default function Take() {
  const { slots, taken, now, markTaken, snooze } = useStore();
  const due = dueDose(slots, taken, now);
  const dose = due ?? nextDose(slots, now);
  if (!dose) {
    return <Screen back title="Take Your Pill"><Text style={s.muted}>No doses are turned on.</Text></Screen>;
  }
  const slot = slots[dose.slot];

  return (
    <Screen back title="Take Your Pill">
      <ConnBadge />
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text style={s.h1}>{DAY_NAMES[dose.day]} • {slot.name}</Text>
        <Text style={s.body}>
          {due ? 'Open the highlighted compartments.' : `Not time yet: ${dayLabel(dose.time, now)}, ${formatTime(slot.at)}`}
        </Text>
      </View>
      <Card style={{ alignItems: 'center' }}>
        <PillGrid count={MAX_BOXES} take={dose.items} />
      </Card>
      <Card style={{ gap: 10, backgroundColor: '#EAF1FD' }}>
        {dose.items.map((p) => (
          <View key={p.box} style={s.rowBetween}>
            <Text style={s.body}>Compartment {p.box}</Text>
            <Text style={s.h2}>{plural(p.count)}</Text>
          </View>
        ))}
        <View style={s.divider} />
        <View style={[s.row, { justifyContent: 'center' }]}>
          <MaterialCommunityIcons name="pill" size={26} color={C.primary} />
          <Text style={{ fontSize: 24, fontWeight: '700', color: C.text }}>{plural(dose.pills)} in total</Text>
        </View>
      </Card>
      {due && (
        <>
          <Button title="I've Taken It" onPress={async () => { await markTaken(due); router.replace('/done'); }} />
          <Button outline icon="time-outline" title="Snooze 15 min"
            onPress={async () => { if (await snooze()) router.back(); }} />
        </>
      )}
    </Screen>
  );
}
