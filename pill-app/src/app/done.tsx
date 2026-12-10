import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { DAY_NAMES, plural } from '../../protocol';
import { useStore } from '../store';
import { Button, C, Card, Screen, s } from '../ui';

export default function Done() {
  const { slots, lastTaken } = useStore();
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 10, marginTop: 40 }}>
        <View style={{ width: 130, height: 130, borderRadius: 65, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="checkmark" size={90} color="#fff" />
        </View>
        <Text style={{ fontSize: 36, fontWeight: '800', color: C.text, marginTop: 12 }}>Great!</Text>
        <Text style={s.body}>You&apos;ve taken your pills.</Text>
      </View>
      {lastTaken && (
        <Card style={[s.row, { backgroundColor: '#EAF1FD' }]}>
          <MaterialCommunityIcons name="pill" size={36} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{DAY_NAMES[lastTaken.day]} • {slots[lastTaken.slot]?.name}</Text>
            <Text style={s.h1}>{plural(lastTaken.pills)}</Text>
            <Text style={s.muted}>From compartment{lastTaken.items.length === 1 ? '' : 's'} {lastTaken.items.map((p) => p.box).join(', ')}</Text>
          </View>
          <Ionicons name="checkmark-circle" size={32} color={C.green} />
        </Card>
      )}
      <Button title="Done" onPress={() => router.dismissTo('/')} />
      <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/history')}
        style={[s.row, { justifyContent: 'center' }]}>
        <Text style={{ fontSize: 17, color: C.primary, fontWeight: '500' }}>View History</Text>
        <Ionicons name="chevron-forward" size={18} color={C.primary} />
      </Pressable>
    </Screen>
  );
}
