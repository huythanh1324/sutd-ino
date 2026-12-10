import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DEVICE_NAME, formatTime, hhmm } from '../../protocol';
import { useStore } from '../store';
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

export default function Bluetooth() {
  const { device, status, lastSync, boxes, connect, disconnect } = useStore();
  const [lastRssi, setRssi] = useState<number | null>(null);
  const rssi = device ? lastRssi : null;

  useEffect(() => {
    if (!device) return;
    const read = () => device.readRSSI().then((d) => setRssi(d.rssi)).catch(() => {});
    read();
    const t = setInterval(read, 5000);
    return () => clearInterval(t);
  }, [device]);

  return (
    <Screen back title="Bluetooth">
      <View style={[s.row, { justifyContent: 'center', gap: 18, marginVertical: 10 }]}>
        <View style={{ width: 70, height: 110, borderRadius: 14, borderWidth: 4, borderColor: C.text, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F0FE' }}>
          <Ionicons name="bluetooth" size={36} color={C.primary} />
        </View>
        <Text style={{ fontSize: 26, color: device ? C.primary : C.muted, letterSpacing: 4 }}>•••</Text>
        <PillGrid compact count={boxes} />
      </View>

      <Card style={[s.row, { backgroundColor: device ? C.greenBg : '#EEF1F6' }]}>
        <Ionicons name={device ? 'checkmark-circle' : 'bluetooth'} size={30} color={device ? C.green : C.muted} />
        <View style={{ flex: 1 }}>
          <Text style={s.h2}>{device ? 'Connected to PillBox' : 'Not connected'}</Text>
          <Text style={s.muted}>{device ? (rssi !== null ? `Signal is ${signal(rssi)}` : 'Reading signal...') : status}</Text>
        </View>
      </Card>

      <Card>
        <Info label="Device" value={DEVICE_NAME} />
        <View style={s.divider} />
        <Info label="Signal" value={rssi !== null ? `${rssi} dBm` : '--'} />
        <View style={s.divider} />
        <Info label="Last Sync" value={lastSync ? `Today, ${formatTime(hhmm(lastSync))}` : '--'} />
      </Card>

      {device
        ? <Button outline title="Disconnect" onPress={disconnect} />
        : <Button title={`Connect to ${DEVICE_NAME}`} icon="bluetooth" onPress={connect} />}
    </Screen>
  );
}
