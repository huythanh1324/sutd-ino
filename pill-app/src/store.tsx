import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BleManager, Device, Subscription } from 'react-native-ble-plx';
import {
  DEFAULT_BOXES, DEFAULT_SLOTS, MAX_PAYLOAD, SCHEDULE_UUID, SERVICE_UUID,
  Dose, Slot, boxIdOf, boxLabel, buildPayload, doseKey, dueDose, fromBase64, slotsFromBox, toBase64,
} from '../protocol';
import { allowExactAlarms, allowReminders, clearReminders, scheduleReminders, scheduleSnooze } from './reminders';

const ble = new BleManager();
const KEY = 'pillpal';

type Saved = {
  slots: Slot[] | null; taken: Record<string, string>; since: number; boxes?: number;
  reminders?: boolean; // phone alarms at each dose time (default on)
  exactAsked?: boolean; // asked once at launch for Android exact alarms
  box?: MyBox | null; // the pill box this phone uses; null until picked on the Bluetooth screen
};

// deviceId: Bluetooth id this phone sees (MAC on Android, a per-phone UUID on iOS); id: "A3F2" from "PillPal-A3F2"
export type MyBox = { deviceId: string; id: string };
// A box heard while scanning, for the picker
export type NearbyBox = { device: Device; id: string; rssi: number | null };

type Store = {
  slots: Slot[];
  boxes: number; // compartments on the pill box
  taken: Record<string, string>; // doseKey -> ISO time it was taken
  since: number; // first launch; older doses don't count as missed
  now: Date;
  device: Device | null;
  status: string;
  lastSync: Date | null;
  snoozedUntil: Date | null;
  lastTaken: Dose | null;
  reminders: boolean;
  setReminders: (on: boolean) => Promise<void>;
  box: MyBox | null;
  nearby: NearbyBox[];
  scanning: boolean;
  scan: () => Promise<void>;
  chooseBox: (b: NearbyBox) => Promise<void>;
  identify: (b: NearbyBox) => Promise<void>;
  forgetBox: () => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => void;
  saveSlots: (slots: Slot[]) => Promise<void>;
  setBoxes: (n: number) => Promise<void>;
  markTaken: (dose: Dose) => Promise<void>;
  snooze: () => Promise<boolean>;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

async function requestPermissions() {
  if (Platform.OS !== 'android') return true; // iOS asks by itself on first scan
  const perms = Number(Platform.Version) >= 31
    ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
    : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const res = await PermissionsAndroid.requestMultiple(perms);
  return perms.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const write = (dev: Device, msg: object) =>
  dev.writeCharacteristicWithResponseForService(SERVICE_UUID, SCHEDULE_UUID, toBase64(JSON.stringify(msg)));

export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [now, setNow] = useState(new Date());
  const [device, setDevice] = useState<Device | null>(null);
  const [status, setStatus] = useState('Not connected');
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [snoozedUntil, setSnoozedUntil] = useState<Date | null>(null);
  const [lastTaken, setLastTaken] = useState<Dose | null>(null);
  const subs = useRef<Subscription[]>([]);
  const savedRef = useRef<Saved | null>(null);
  const pendingTaken = useRef(false); // "taken" pressed while offline: turn the box light off on next connect
  const [permTick, setPermTick] = useState(0); // a permission changed: schedule the phone alarms again
  const [nearby, setNearby] = useState<NearbyBox[]>([]);
  const [scanning, setScanning] = useState(false);
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback(async (next: Saved) => {
    savedRef.current = next;
    setSaved(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      const s: Saved = raw ? JSON.parse(raw) : { slots: null, taken: {}, since: Date.now() };
      if (s.slots && !s.slots.every((x) => Array.isArray(x.pills))) s.slots = null; // from the first test build
      savedRef.current = s;
      setSaved(s);
      if (!raw) AsyncStorage.setItem(KEY, JSON.stringify(s));
      // Ask for notifications first so the system prompts don't overlap, then connect to the box
      startReminders(s).catch(() => {}).finally(() => connect());
    });
    const t = setInterval(() => setNow(new Date()), 20000); // due/next states follow the clock
    return () => { clearInterval(t); cleanup(); stopScan(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The phone alarms follow the schedule; with no saved schedule yet they ring for the default one the app shows
  const slotsNow = saved?.slots ?? DEFAULT_SLOTS;
  const remindersOn = saved?.reminders ?? true;
  useEffect(() => {
    if (saved) scheduleReminders(slotsNow, remindersOn).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotsNow, remindersOn, permTick, !saved]);

  async function startReminders(s: Saved) {
    if (s.reminders === false || !(await allowReminders())) return;
    if (!s.exactAsked) {
      await allowExactAlarms();
      await persist({ ...savedRef.current!, exactAsked: true });
    }
    setPermTick((n) => n + 1);
  }

  async function setReminders(on: boolean) {
    await persist({ ...savedRef.current!, reminders: on });
    if (!on) return;
    if (!(await allowReminders())) {
      Alert.alert('Notifications are off', 'Turn on notifications for PillPal in your phone settings so doses can ring.');
      return;
    }
    await allowExactAlarms();
    setPermTick((n) => n + 1);
  }

  const cleanup = () => {
    subs.current.forEach((s) => s.remove());
    subs.current = [];
  };

  async function onFound(d: Device) {
    try {
      setStatus('Connecting...');
      const dev = await d.connect({ requestMTU: MAX_PAYLOAD });
      await dev.discoverAllServicesAndCharacteristics();

      // First run: take the schedule saved on the box. Then the box gets this phone's schedule and clock;
      // the firmware keeps its lights when the slots are unchanged.
      const s = savedRef.current!;
      let slots = s.slots;
      if (!slots) {
        const boxValue = await dev.readCharacteristicForService(SERVICE_UUID, SCHEDULE_UUID);
        const boxSlots = slotsFromBox(fromBase64(boxValue.value ?? ''));
        slots = boxSlots.length ? boxSlots : DEFAULT_SLOTS;
        await persist({ ...s, slots });
      }
      await write(dev, buildPayload(slots, new Date()));
      if (pendingTaken.current) {
        await write(dev, { taken: true });
        pendingTaken.current = false;
      }
      setLastSync(new Date());

      subs.current.push(
        ble.onDeviceDisconnected(dev.id, () => {
          cleanup();
          setDevice(null);
          setStatus('Disconnected');
        }),
      );
      setDevice(dev);
      setStatus('Connected');
    } catch (e) {
      setStatus('Connection failed: ' + errMsg(e));
    }
  }

  function stopScan() {
    ble.stopDeviceScan();
    if (scanTimer.current) clearTimeout(scanTimer.current);
    scanTimer.current = null;
    setScanning(false);
  }

  // Scan up to `ms` for pill boxes. `match` sees every box heard with its ID; the first one it accepts stops the scan
  // and goes to `onMatch`. `onTimeout` runs when the time is up with no match.
  async function scanBoxes(ms: number, match: (d: Device, id: string) => boolean, onMatch: (d: Device) => void, onTimeout: () => void) {
    if (!(await requestPermissions())) return setStatus('Bluetooth permission denied');
    stopScan();
    setScanning(true);
    scanTimer.current = setTimeout(() => { stopScan(); onTimeout(); }, ms);
    ble.startDeviceScan(null, null, (error, d) => {
      if (error) {
        stopScan();
        return setStatus('Scan error: ' + error.message + ' (is Bluetooth on?)');
      }
      const id = boxIdOf(d?.name) ?? boxIdOf(d?.localName);
      if (!d || id === null || !match(d, id)) return;
      stopScan();
      onMatch(d);
    });
  }

  // Reconnect to this phone's box only; with no box picked yet, list the nearby ones instead
  async function connect() {
    if (device) return;
    const box = savedRef.current?.box;
    if (!box) return scan();
    const name = boxLabel(box.id);
    setStatus(`Searching for ${name}...`);
    await scanBoxes(15000, (d, id) => d.id === box.deviceId || (!!box.id && id === box.id), onFound,
      () => setStatus(`${name} not found. Is it powered on and nearby?`));
  }

  // Fill `nearby` with every box heard for 10 s, strongest signal first, for the picker
  async function scan() {
    let found = 0;
    setNearby([]);
    setStatus('Looking for pill boxes...');
    await scanBoxes(10000, (d, id) => {
      found++;
      setNearby((list) => [...list.filter((b) => b.device.id !== d.id), { device: d, id, rssi: d.rssi }]
        .sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999)));
      return false;
    }, () => {}, () => setStatus(found ? 'Choose your box' : 'No pill box found. Is it powered on and nearby?'));
  }

  async function chooseBox(b: NearbyBox) {
    stopScan();
    await persist({ ...savedRef.current!, box: { deviceId: b.device.id, id: b.id } });
    setNearby([]);
    await onFound(b.device);
  }

  // "Which one is it?": that box flashes all its compartments for 5 s. Connects only for this; sends no schedule.
  async function identify(b: NearbyBox) {
    stopScan();
    try {
      const dev = await b.device.connect();
      await dev.discoverAllServicesAndCharacteristics();
      await write(dev, { identify: true });
      await dev.cancelConnection();
    } catch (e) {
      Alert.alert('Could not reach that box', errMsg(e));
    }
  }

  async function forgetBox() {
    await persist({ ...savedRef.current!, box: null });
    await device?.cancelConnection().catch(() => {});
    await scan();
  }

  async function saveSlots(slots: Slot[]) {
    await persist({ ...savedRef.current!, slots });
    if (!device) return Alert.alert('Saved on this phone', 'Connect to the pill box to send it the new schedule.');
    try {
      await write(device, buildPayload(slots, new Date()));
      setLastSync(new Date());
    } catch (e) {
      Alert.alert('Saved, but not sent to the pill box', errMsg(e));
    }
  }

  // Fewer compartments: doses lose the ones that are gone
  async function setBoxes(n: number) {
    const s = savedRef.current!;
    await persist({ ...s, boxes: n });
    const slots = s.slots ?? DEFAULT_SLOTS;
    if (slots.some((x) => x.pills.some((p) => p.box > n))) {
      await saveSlots(slots.map((x) => ({ ...x, pills: x.pills.filter((p) => p.box <= n) })));
    }
  }

  async function markTaken(dose: Dose) {
    const s = savedRef.current!;
    await persist({ ...s, taken: { ...s.taken, [doseKey(dose)]: new Date().toISOString() } });
    setLastTaken(dose);
    setSnoozedUntil(null);
    clearReminders().catch(() => {});
    pendingTaken.current = true;
    if (!device) return;
    try {
      await write(device, { taken: true });
      pendingTaken.current = false;
    } catch {
      // stays pending; sent on the next connect
    }
  }

  async function snooze() {
    if (!device) {
      Alert.alert('Not connected', 'Connect to the pill box to snooze its light.');
      return false;
    }
    try {
      await write(device, { snooze: 15 });
      const until = new Date(Date.now() + 15 * 60000);
      setSnoozedUntil(until);
      const s = savedRef.current!;
      const slots = s.slots ?? DEFAULT_SLOTS;
      const due = dueDose(slots, s.taken, new Date());
      if (due && s.reminders !== false) scheduleSnooze(slots[due.slot], until).catch(() => {});
      return true;
    } catch (e) {
      Alert.alert('Snooze failed', errMsg(e));
      return false;
    }
  }

  if (!saved) return null;
  return (
    <Ctx.Provider value={{
      slots: saved.slots ?? DEFAULT_SLOTS, boxes: saved.boxes ?? DEFAULT_BOXES, taken: saved.taken, since: saved.since, now, device, status,
      lastSync, snoozedUntil: snoozedUntil && snoozedUntil > now ? snoozedUntil : null, lastTaken,
      reminders: remindersOn, setReminders,
      box: saved.box ?? null, nearby, scanning, scan, chooseBox, identify, forgetBox,
      connect, disconnect: () => device?.cancelConnection(), saveSlots, setBoxes, markTaken, snooze,
    }}>
      {children}
    </Ctx.Provider>
  );
}
