import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { MAX_BOXES, DAYS, dayLabel, dueDose, formatTime, hhmm, nextDose, plural } from '../../../protocol';
import { useStore } from '../../store';
import { Button, C, Card, ConnBadge, PillGrid, Screen, s } from '../../ui';

export default function Home() {
  const { slots, taken, now, snoozedUntil } = useStore();
  const due = dueDose(slots, taken, now);
  const dose = due ?? nextDose(slots, now);
  const slot = dose ? slots[dose.slot] : null;

  return (
    <Screen>
      <View style={s.rowBetween}>
        <View style={s.row}>
          <MaterialCommunityIcons name="pill" size={40} color={C.primary} />
          <Text style={{ fontSize: 34, fontWeight: '800', color: C.primary }}>PillPal</Text>
        </View>
        <Pressable accessibilityLabel="Settings" hitSlop={12} onPress={() => router.push('/more')}>
          <Ionicons name="settings-sharp" size={26} color={C.primary} />
        </Pressable>
      </View>
      <Text style={[s.muted, { marginTop: -8 }]}>Take your medicine, live healthier!</Text>
      <ConnBadge />

      <Pressable accessibilityRole="button" disabled={!dose} onPress={() => router.push('/take')}>
        <Card style={s.row}>
          <Ionicons name={due ? 'alarm' : 'time-outline'} size={38} color={due ? C.red : C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{snoozedUntil ? 'Snoozed' : due ? 'Take now' : 'Next Reminder'}</Text>
            {dose && slot ? (
              <>
                <Text style={s.h2}>
                  {snoozedUntil ? `Until ${formatTime(hhmm(snoozedUntil))}` : `${dayLabel(dose.time, now)}, ${formatTime(slot.at)}`}
                </Text>
                <Text style={s.muted}>Take {plural(dose.pills)}</Text>
              </>
            ) : <Text style={s.muted}>No doses are turned on</Text>}
          </View>
          {dose && <Ionicons name="chevron-forward" size={22} color={C.primary} />}
        </Card>
      </Pressable>

      <Text style={s.h2}>Today&apos;s Pillbox Guide</Text>
      <Card style={[s.row, { justifyContent: 'space-around' }]}>
        <PillGrid compact count={MAX_BOXES} take={dose?.items} />
        {dose && slot && (
          <View style={{ alignItems: 'center' }}>
            <Text style={s.body}>{DAYS[dose.day]} {slot.name}</Text>
            <Text style={{ fontSize: 44, fontWeight: '800', color: C.primary }}>{dose.pills}</Text>
            <Text style={s.h2}>{dose.pills === 1 ? 'pill' : 'pills'}</Text>
            <Text style={s.muted}>from {plural(dose.items.length, 'compartment')}</Text>
          </View>
        )}
      </Card>
      {dose && <Button title="View Details" icon="checkmark" onPress={() => router.push('/take')} />}
    </Screen>
  );
}
