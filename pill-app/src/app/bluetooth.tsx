import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MAX_BOXES, boxLabel, formatTime, hhmm } from '../../protocol';
import { NearbyBox, useStore } from '../store';
import { Button, C, Card, PillGrid, Screen, s } from '../ui';

const signal = (rssi: number) => (rssi > -70 ? 'strong' : rssi > -85 ? 'fair' : 'weak');

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={[s.rowBetween, { paddingVertical: 8 }]}>
      <Text style={s.body}>{label}</Text>
      <Text style={s.body}>{value}</Text>
    </View>
  );
}

function SmallButton({ title, outline, onPress }: { title: string; outline?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6}
      style={({ pressed }) => [s.btn, outline && s.btnOutline, { paddingVertical: 8, paddingHorizontal: 14 }, pressed && { opacity: 0.6 }]}>
      <Text style={[s.btnText, { fontSize: 15, color: outline ? C.primary : '#fff' }]}>{title}</Text>
    </Pressable>
  );
}

// No box picked yet: list the nearby ones so the user can match the ID on their box's screen
function Picker() {
  const { nearby, scanning, status, scan, chooseBox, identify } = useStore();
  const [flashing, setFlashing] = useState<string | null>(null);

  const flash = async (b: NearbyBox) => {
    setFlashing(b.device.id);
    await identify(b);
    setTimeout(() => setFlashing(null), 5000);
  };

  return (
    <>
      <Card style={{ gap: 6 }}>
        <Text style={s.h2}>Choose your pill box</Text>
        <Text style={s.muted}>
          Each box shows its ID at the top right of its screen, like &quot;Box A3F2&quot;. Pick the one with the same ID.
          Not sure? Tap Flash and watch which box lights up.
        </Text>
      </Card>

      {nearby.length > 0 && (
        <Card style={{ gap: 4 }}>
          {nearby.map((b, i) => (
            <View key={b.device.id}>
              {i > 0 && <View style={s.divider} />}
              <View style={[s.row, { paddingVertical: 10 }]}>
                <Ionicons name="cube-outline" size={26} color={C.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={s.h2}>{boxLabel(b.id)}</Text>
                  <Text style={s.muted}>
                    {flashing === b.device.id ? 'Flashing now...' : b.rssi !== null ? `Signal is ${signal(b.rssi)}` : 'Nearby'}
                  </Text>
                </View>
                <SmallButton outline title="Flash" onPress={() => flash(b)} />
                <SmallButton title="Use" onPress={() => chooseBox(b)} />
              </View>
            </View>
          ))}
        </Card>
      )}

      <View style={[s.row, { justifyContent: 'center' }]}>
        {scanning && <ActivityIndicator color={C.primary} />}
        <Text style={s.muted}>{status}</Text>
      </View>
      <Button outline icon="refresh" title={scanning ? 'Searching...' : 'Search again'} disabled={scanning} onPress={scan} />
    </>
  );
}

export default function Bluetooth() {
  const { box, device, status, lastSync, connect, disconnect, forgetBox } = useStore();
  const [lastRssi, setRssi] = useState<number | null>(null);
  const rssi = device ? lastRssi : null;

  useEffect(() => {
    if (!device) return;
    const read = () => device.readRSSI().then((d) => setRssi(d.rssi)).catch(() => {});
    read();
    const t = setInterval(read, 5000);
    return () => clearInterval(t);
  }, [device]);

  const name = box ? boxLabel(box.id) : '';
  const forget = () => Alert.alert(`Forget ${name}?`, 'This phone stops connecting to it, and you can pick another box.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Forget', style: 'destructive', onPress: forgetBox },
  ]);

  return (
    <Screen back title="Bluetooth">
      <View style={[s.row, { justifyContent: 'center', gap: 18, marginVertical: 10 }]}>
        <View style={{ width: 70, height: 110, borderRadius: 14, borderWidth: 4, borderColor: C.text, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F0FE' }}>
          <Ionicons name="bluetooth" size={36} color={C.primary} />
        </View>
        <Text style={{ fontSize: 26, color: device ? C.primary : C.muted, letterSpacing: 4 }}>•••</Text>
        <PillGrid compact count={MAX_BOXES} />
      </View>

      {!box ? <Picker /> : (
        <>
          <Card style={[s.row, { backgroundColor: device ? C.greenBg : '#EEF1F6' }]}>
            <Ionicons name={device ? 'checkmark-circle' : 'bluetooth'} size={30} color={device ? C.green : C.muted} />
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>{device ? `Connected to ${name}` : 'Not connected'}</Text>
              <Text style={s.muted}>{device ? (rssi !== null ? `Signal is ${signal(rssi)}` : 'Reading signal...') : status}</Text>
            </View>
          </Card>

          <Card>
            <Info label="My box" value={name} />
            <View style={s.divider} />
            <Info label="Signal" value={rssi !== null ? `${rssi} dBm` : '--'} />
            <View style={s.divider} />
            <Info label="Last Sync" value={lastSync ? `Today, ${formatTime(hhmm(lastSync))}` : '--'} />
          </Card>

          {device
            ? <Button outline title="Disconnect" onPress={disconnect} />
            : <Button title={`Connect to ${name}`} icon="bluetooth" onPress={connect} />}
          <Button outline icon="swap-horizontal" title="Forget this box" onPress={forget} />
        </>
      )}
    </Screen>
  );
}
