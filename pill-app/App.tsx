import { useEffect, useRef, useState } from 'react';
import { Alert, Button, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BleManager, Device, Subscription } from 'react-native-ble-plx';
import {
  DEVICE_NAME, MAX_PAYLOAD, READINGS_UUID, SCHEDULE_UUID, SERVICE_UUID,
  Pill, Reading, Slot, buildPayload, fromBase64, isValidTime, localEpoch, parseReading, slotsFromBox, toBase64,
} from './protocol';

const ble = new BleManager();

async function requestPermissions() {
  if (Platform.OS !== 'android') return true; // iOS asks by itself on first scan
  const perms = Number(Platform.Version) >= 31
    ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
    : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const res = await PermissionsAndroid.requestMultiple(perms);
  return perms.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function App() {
  const [device, setDevice] = useState<Device | null>(null);
  const [status, setStatus] = useState('Not connected');
  const [reading, setReading] = useState<Reading | null>(null);
  const [slots, setSlots] = useState<Slot[]>([
    { time: 'morning', at: '08:00', pills: [{ color: 'blue', count: '1' }, { color: 'red', count: '2' }] },
  ]);
  const subs = useRef<Subscription[]>([]);
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanup = () => {
    subs.current.forEach((s) => s.remove());
    subs.current = [];
  };
  useEffect(() => () => { cleanup(); ble.stopDeviceScan(); }, []);

  async function onFound(d: Device) {
    try {
      setStatus('Connecting...');
      const dev = await d.connect({ requestMTU: MAX_PAYLOAD });
      await dev.discoverAllServicesAndCharacteristics();

      // Load the schedule saved on the box, then set the box clock to the phone's time
      const saved = await dev.readCharacteristicForService(SERVICE_UUID, SCHEDULE_UUID);
      const boxSlots = slotsFromBox(fromBase64(saved.value ?? ''));
      if (boxSlots.length) setSlots(boxSlots);
      await dev.writeCharacteristicWithResponseForService(
        SERVICE_UUID, SCHEDULE_UUID, toBase64(JSON.stringify({ now: localEpoch(new Date()) })));

      subs.current.push(
        dev.monitorCharacteristicForService(SERVICE_UUID, READINGS_UUID, (err, c) => {
          if (!err && c?.value) setReading(parseReading(fromBase64(c.value)));
        }),
        ble.onDeviceDisconnected(dev.id, () => {
          cleanup();
          setDevice(null);
          setReading(null);
          setStatus('Disconnected');
        }),
      );
      setDevice(dev);
      setStatus(`Connected to ${DEVICE_NAME}`);
    } catch (e) {
      setStatus('Connection failed: ' + errMsg(e));
    }
  }

  async function connect() {
    if (!(await requestPermissions())) return setStatus('Bluetooth permission denied');
    setStatus(`Searching for ${DEVICE_NAME}...`);
    scanTimer.current = setTimeout(() => {
      ble.stopDeviceScan();
      setStatus(`${DEVICE_NAME} not found. Is it powered on?`);
    }, 15000);
    ble.startDeviceScan(null, null, (error, d) => {
      if (error) {
        if (scanTimer.current) clearTimeout(scanTimer.current);
        return setStatus('Scan error: ' + error.message + ' (is Bluetooth on?)');
      }
      if (!d || (d.name !== DEVICE_NAME && d.localName !== DEVICE_NAME)) return;
      ble.stopDeviceScan();
      if (scanTimer.current) clearTimeout(scanTimer.current);
      onFound(d);
    });
  }

  async function sendSchedule() {
    if (!device) return;
    const bad = slots.find((s) => !isValidTime(s.at));
    if (bad) return Alert.alert('Check the time', `"${bad.at}" is not a valid time. Use HH:MM, e.g. 08:00.`);
    const json = JSON.stringify(buildPayload(slots, new Date()));
    if (json.length > MAX_PAYLOAD) return Alert.alert('Too big', 'Remove some slots or pills and try again.');
    try {
      await device.writeCharacteristicWithResponseForService(SERVICE_UUID, SCHEDULE_UUID, toBase64(json));
      Alert.alert('Sent', 'The box saved the schedule.');
    } catch (e) {
      Alert.alert('Send failed', errMsg(e));
    }
  }

  // Turns off the box lights on the pill box
  async function markTaken() {
    if (!device) return;
    try {
      await device.writeCharacteristicWithResponseForService(
        SERVICE_UUID, SCHEDULE_UUID, toBase64(JSON.stringify({ taken: true })));
      Alert.alert('Done', 'The box light is off.');
    } catch (e) {
      Alert.alert('Send failed', errMsg(e));
    }
  }

  const updateSlot = (i: number, patch: Partial<Slot>) =>
    setSlots((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const updatePill = (si: number, pi: number, patch: Partial<Pill>) =>
    setSlots((all) => all.map((s, j) =>
      (j === si ? { ...s, pills: s.pills.map((p, k) => (k === pi ? { ...p, ...patch } : p)) } : s)));

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <StatusBar style="auto" />
      <Text style={styles.title}>Pill Box</Text>

      <View style={styles.card}>
        <Text style={styles.status}>{status}</Text>
        {!device && <Button title={`Connect to ${DEVICE_NAME}`} onPress={connect} />}
        {device && <Button title="Pills taken" color="#27ae60" onPress={markTaken} />}
        {device && <Button title="Disconnect" color="#888" onPress={() => device.cancelConnection()} />}
      </View>

      <View style={[styles.card, styles.row]}>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Heart rate</Text>
          <Text style={styles.metricValue}>{reading?.hr ?? '--'}</Text>
          <Text style={styles.metricUnit}>bpm</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Blood oxygen</Text>
          <Text style={styles.metricValue}>{reading?.spo2 ?? '--'}</Text>
          <Text style={styles.metricUnit}>% SpO2</Text>
        </View>
      </View>
      {reading && !reading.finger && <Text style={styles.hint}>No finger on the sensor</Text>}

      <Text style={styles.section}>Pill schedule</Text>
      {slots.map((slot, si) => (
        <View key={si} style={styles.card}>
          <View style={styles.row}>
            <TextInput style={[styles.input, styles.flex]} value={slot.time} placeholder="morning"
              autoCapitalize="none" onChangeText={(time) => updateSlot(si, { time })} />
            <TextInput style={[styles.input, styles.timeInput, !isValidTime(slot.at) && styles.invalid]}
              value={slot.at} placeholder="08:00" keyboardType="numbers-and-punctuation" maxLength={5}
              onChangeText={(at) => updateSlot(si, { at })} />
          </View>
          {slot.pills.map((pill, pi) => (
            <View key={pi} style={styles.row}>
              <TextInput style={[styles.input, styles.flex]} value={pill.color} placeholder="color"
                autoCapitalize="none" onChangeText={(color) => updatePill(si, pi, { color })} />
              <TextInput style={[styles.input, styles.countInput]} value={pill.count} placeholder="0"
                keyboardType="number-pad" maxLength={2} onChangeText={(count) => updatePill(si, pi, { count })} />
              <Pressable accessibilityLabel="Remove pill" style={styles.remove}
                onPress={() => updateSlot(si, { pills: slot.pills.filter((_, j) => j !== pi) })}>
                <Text style={styles.removeText}>✕</Text>
              </Pressable>
            </View>
          ))}
          <View style={styles.row}>
            <Button title="+ Pill" onPress={() => updateSlot(si, { pills: [...slot.pills, { color: '', count: '1' }] })} />
            <Button title="Remove time" color="#c0392b" onPress={() => setSlots((all) => all.filter((_, j) => j !== si))} />
          </View>
        </View>
      ))}
      <Button title="+ Add time" onPress={() => setSlots((all) => [...all, { time: '', at: '', pills: [] }])} />

      <View style={styles.send}>
        <Button title="Send schedule to box" disabled={!device} onPress={sendSchedule} />
        {!device && <Text style={styles.hint}>Connect first to send the schedule.</Text>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingTop: 56, paddingBottom: 48, backgroundColor: '#f4f6f8', flexGrow: 1 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 12 },
  section: { fontSize: 20, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  status: { fontSize: 15, color: '#333' },
  metric: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 14, color: '#666' },
  metricValue: { fontSize: 44, fontWeight: '700' },
  metricUnit: { fontSize: 14, color: '#666' },
  hint: { color: '#888', textAlign: 'center', marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 16 },
  timeInput: { width: 80, textAlign: 'center' },
  countInput: { width: 56, textAlign: 'center' },
  invalid: { borderColor: '#c0392b' },
  remove: { padding: 10 },
  removeText: { fontSize: 18, color: '#c0392b' },
  send: { marginTop: 20 },
});
