import { Alert, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../store';
import { C, Card, Screen, s } from '../../ui';

function Row({ icon, label, value, onPress }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; value?: string; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[s.row, { paddingVertical: 10 }]}>
      <Ionicons name={icon} size={24} color={C.text} />
      <Text style={[s.body, { flex: 1 }]}>{label}</Text>
      {value && <Text style={{ color: C.green, fontWeight: '600' }}>{value}</Text>}
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </Pressable>
  );
}

export default function More() {
  const { device, reminders, setReminders } = useStore();
  return (
    <Screen title="More">
      <Card style={{ gap: 4 }}>
        <Row icon="bluetooth" label="Bluetooth" value={device ? 'Connected' : undefined} onPress={() => router.push('/bluetooth')} />
        <View style={s.divider} />
        <Row icon="calendar-outline" label="Schedule" onPress={() => router.navigate('/schedule')} />
        <View style={s.divider} />
        <Row icon="alarm-outline" label="Phone alarms" value={reminders ? 'On' : 'Off'}
          onPress={() => Alert.alert('Phone alarms', reminders
            ? 'Your phone rings at each dose time, even when PillPal is closed.'
            : 'Turn on to make your phone ring at each dose time, even when PillPal is closed.', [
            { text: 'Cancel', style: 'cancel' },
            { text: reminders ? 'Turn off' : 'Turn on', onPress: () => setReminders(!reminders) },
          ])} />
        <View style={s.divider} />
        <Row icon="information-circle-outline" label="About PillPal" onPress={() => Alert.alert('PillPal',
          'Lights the pill box compartment to open at each time slot and shows the reminder on the box screen.\n\nSUTD Innovation by Design.')} />
        <View style={s.divider} />
        <Row icon="help-circle-outline" label="Help & Support" onPress={() => Alert.alert('Help',
          '1. Power on the pill box and keep Bluetooth on.\n2. PillPal connects by itself (or tap the Bluetooth badge).\n3. Set times on the Schedule tab.\n4. When a compartment lights up, open it and tap "I\'ve Taken It".')} />
      </Card>
    </Screen>
  );
}
