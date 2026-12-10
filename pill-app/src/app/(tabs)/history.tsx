import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { DAYS, adherence, doseKey, doseStatus, doses, dueDose, formatTime, hhmm } from '../../../protocol';
import { useStore } from '../../store';
import { C, Card, Screen, s } from '../../ui';

const RANGES = [{ label: '7 Days', days: 7 }, { label: '30 Days', days: 30 }, { label: 'All', days: 0 }];
const DAY = 86400000;

function Ring({ pct }: { pct: number }) {
  const r = 46;
  const len = 2 * Math.PI * r;
  return (
    <View style={{ width: 110, height: 110, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={110} height={110} style={{ position: 'absolute' }}>
        <Circle cx={55} cy={55} r={r} stroke="#E3EBF8" strokeWidth={10} fill="none" />
        <Circle cx={55} cy={55} r={r} stroke={C.green} strokeWidth={10} fill="none" strokeLinecap="round"
          strokeDasharray={`${(len * pct) / 100} ${len}`} rotation={-90} origin="55, 55" />
      </Svg>
      <Text style={{ fontSize: 28, fontWeight: '800', color: C.text }}>{pct}%</Text>
    </View>
  );
}

export default function History() {
  const { slots, taken, since, now } = useStore();
  const [range, setRange] = useState(0);
  const days = RANGES[range].days;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const from = new Date(Math.max(since, days ? start.getTime() - (days - 1) * DAY : since));
  const endOfToday = new Date(start.getTime() + DAY - 1);

  const a = adherence(slots, taken, from, now, now);
  const pct = a.total ? Math.round((100 * a.taken) / a.total) : 100;
  const prevFrom = new Date(Math.max(since, from.getTime() - 7 * DAY));
  const prev = days === 7 ? adherence(slots, taken, prevFrom, new Date(from.getTime() - 1), now) : null;
  const delta = prev?.total ? pct - Math.round((100 * prev.taken) / prev.total) : null;

  const due = dueDose(slots, taken, now);
  const list = doses(slots, from, endOfToday).reverse().slice(0, 200);

  return (
    <Screen title="History">
      <View style={{ flexDirection: 'row', backgroundColor: '#E8EEF8', borderRadius: 22, padding: 4 }}>
        {RANGES.map((r, i) => (
          <Pressable key={r.label} accessibilityRole="tab" accessibilityState={{ selected: i === range }} onPress={() => setRange(i)}
            style={{ flex: 1, paddingVertical: 8, borderRadius: 18, alignItems: 'center', backgroundColor: i === range ? C.primary : 'transparent' }}>
            <Text style={{ color: i === range ? '#fff' : C.text, fontWeight: '600' }}>{r.label}</Text>
          </Pressable>
        ))}
      </View>

      <Card style={[s.row, { gap: 20 }]}>
        <Ring pct={pct} />
        <View style={{ flex: 1 }}>
          <Text style={s.h2}>Adherence</Text>
          <Text style={{ fontSize: 26, fontWeight: '700', color: C.text }}>{a.taken} / {a.total} pills</Text>
          {delta !== null && (
            <Text style={{ color: delta >= 0 ? C.green : C.red, fontWeight: '600' }}>
              {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}% <Text style={s.muted}>vs last week</Text>
            </Text>
          )}
        </View>
      </Card>

      <Text style={s.h2}>{days === 7 ? 'This Week' : days ? 'Last 30 Days' : 'All'}</Text>
      <Card style={{ gap: 12 }}>
        {list.length === 0 && <Text style={s.muted}>Nothing yet. Doses show up here from the day you installed PillPal.</Text>}
        {list.map((d) => {
          const st = doseStatus(d, taken, due, now);
          return (
            <View key={doseKey(d)} style={s.row}>
              <Ionicons size={24}
                name={st === 'taken' ? 'checkmark-circle' : st === 'missed' ? 'alert-circle' : 'time-outline'}
                color={st === 'taken' ? C.green : st === 'missed' ? C.red : C.primary} />
              <Text style={[s.body, { flex: 1 }]}>{DAYS[d.day]}, {formatTime(hhmm(d.time))}</Text>
              <Text style={st === 'missed' ? { color: C.red, fontWeight: '600' } : s.body}>
                {st === 'missed' ? 'Missed' : `${d.pills} pill${d.pills === 1 ? '' : 's'}`}
              </Text>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
