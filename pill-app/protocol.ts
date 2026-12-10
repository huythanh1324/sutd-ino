// BLE protocol shared with FINAL_workshop_code_DSUTD.ino — keep the UUIDs in sync.
export const DEVICE_NAME = 'PillPal';
// Each box advertises "PillPal-A3F2" and shows "Box A3F2" on its screen. Returns the ID ("A3F2"), '' for a box with
// the old firmware (plain "PillPal", no ID), or null when the name is not a pill box.
export function boxIdOf(name: string | null | undefined): string | null {
  if (name === DEVICE_NAME) return '';
  const m = name ? /^PillPal-([0-9A-F]{4})$/.exec(name) : null;
  return m ? m[1] : null;
}
export const boxLabel = (id: string) => (id ? `Box ${id}` : 'Pill box (old firmware)');
export const SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
export const SCHEDULE_UUID = '1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e';
export const MAX_PAYLOAD = 512; // firmware buffer size

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const ALL_DAYS = 127;

// The pill box has 20 compartments (5 rows of 4), each holding one kind of medicine, numbered from 1
// (box 1 = firmware box 0). Matches MAX_BOXES in the firmware.
export const MAX_BOXES = 20;

// What to take from one compartment
export type Pill = { box: number; count: number };
// One dose time; days: bit 0 = Monday ... bit 6 = Sunday. id stays the same when times are added, removed or
// reordered, so the taken history follows the right time (the first app version's slots get their old index as id).
export type Slot = { id: string; name: string; at: string; days: number; on: boolean; pills: Pill[] };
// One occurrence of a slot; slot = its index in the current list, pills = total pill count,
// items = what to take from which compartment
export type Dose = { day: number; slot: number; slotId: string; time: Date; pills: number; items: Pill[] };
export type DoseStatus = 'taken' | 'missed' | 'due' | 'upcoming';

export const DEFAULT_SLOTS: Slot[] = [
  { id: '0', name: 'Morning', at: '07:00', days: ALL_DAYS, on: true, pills: [{ box: 1, count: 1 }, { box: 2, count: 1 }] },
  { id: '1', name: 'Noon', at: '12:00', days: ALL_DAYS, on: true, pills: [{ box: 2, count: 1 }] },
  { id: '2', name: 'Night', at: '20:00', days: ALL_DAYS, on: true, pills: [{ box: 3, count: 1 }] },
];

// Up to 8 dose times: 8 x 7 weekly phone alarms stays under iOS's 64 scheduled notifications.
// The box takes at most MAX_PAYLOAD bytes per write, so many compartments per time can hit payloadFits() first.
export const MAX_SLOTS = 8;
export const NAME_MAX = 10; // the box's home screen shows 10 characters of the name

// Slots saved before ids existed get their position as id, which matches their old history keys
export const withIds = (slots: (Omit<Slot, 'id'> & { id?: string })[]): Slot[] =>
  slots.map((s, i) => ({ ...s, id: s.id || String(i) }));
export const newSlotId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const sortSlots = (slots: Slot[]) => [...slots].sort((a, b) => a.at.localeCompare(b.at));

// A name for a new time from when it is, e.g. "Morning"; the box's font is ASCII only
export function nameFor(at: string) {
  const h = Number(at.slice(0, 2));
  return h < 5 ? 'Night' : h < 11 ? 'Morning' : h < 14 ? 'Noon' : h < 18 ? 'Afternoon' : h < 21 ? 'Evening' : 'Night';
}
export const cleanName = (name: string) => name.replace(/[^\x20-\x7E]/g, '').trim().slice(0, NAME_MAX);

export const newSlot = (at = '08:00'): Slot => ({ id: newSlotId(), name: nameFor(at), at, days: ALL_DAYS, on: true, pills: [] });

export const doseItems = (s: Slot) => s.pills.filter((p) => p.count > 0).sort((a, b) => a.box - b.box);
export const totalPills = (s: Slot) => doseItems(s).reduce((n, p) => n + p.count, 0);
export const plural = (n: number, word = 'pill') => `${n} ${word}${n === 1 ? '' : 's'}`;

export const isValidTime = (at: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(at);

// Phone's local wall-clock time as epoch seconds, so the ESP32 needs no timezone
export const localEpoch = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 1000);

// -> {"now":..., "slots":[{"time":"Morning","at":"07:00","days":127,"1":1,"2":1}, ...]}
// Compartment number -> pill count; a slot turned off or with no pills is days 0 (the firmware would
// otherwise treat a slot without numbered keys as the old one-box-per-slot format)
export function buildPayload(slots: Slot[], now: Date) {
  return {
    now: localEpoch(now),
    slots: slots.map((s) => ({
      time: s.name,
      at: s.at,
      days: s.on && totalPills(s) ? s.days : 0,
      ...Object.fromEntries(doseItems(s).map((p) => [String(p.box), p.count])),
    })),
  };
}

// The box can only take MAX_PAYLOAD bytes in one write (time 1 Jan 2100 = the longest "now")
export const payloadFits = (slots: Slot[]) =>
  JSON.stringify(buildPayload(slots, new Date(2100, 0, 1))).length <= MAX_PAYLOAD;

// The box returns the saved slots array. Only this app's format (with "days") maps back onto slots.
export function slotsFromBox(json: string): Slot[] {
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr) || !arr.length || !arr.every((s) => typeof s?.days === 'number')) return [];
    return arr.map(({ time = '', at = '', days, ...rest }, i) => ({
      id: String(i),
      name: String(time),
      at: isValidTime(at) ? at : '08:00',
      days: days || ALL_DAYS,
      on: days > 0,
      pills: Object.entries(rest)
        .map(([k, v]) => ({ box: Number(k), count: Number(v) }))
        .filter((p) => Number.isInteger(p.box) && p.box >= 1 && p.box <= MAX_BOXES && p.count > 0),
    }));
  } catch {
    return [];
  }
}

export const mondayIndex = (date: Date) => (date.getDay() + 6) % 7;
const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const doseKey = (d: Dose) => `${ymd(d.time)}#${d.slotId}`;

// Every dose of the turned-on slots with from <= time <= to, oldest first
export function doses(slots: Slot[], from: Date, to: Date): Dose[] {
  const out: Dose[] = [];
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  for (; day <= to; day.setDate(day.getDate() + 1)) {
    const d = mondayIndex(day);
    slots.forEach((s, i) => {
      if (!s.on || !((s.days >> d) & 1) || !isValidTime(s.at) || !totalPills(s)) return;
      const [h, m] = s.at.split(':').map(Number);
      const time = new Date(day);
      time.setHours(h, m, 0, 0);
      if (time >= from && time <= to) out.push({ day: d, slot: i, slotId: s.id, time, pills: totalPills(s), items: doseItems(s) });
    });
  }
  return out.sort((a, b) => a.time.getTime() - b.time.getTime());
}

const DAY_MS = 86400000;

// The dose the box is lighting now: the latest one in the past day, unless it was taken
export function dueDose(slots: Slot[], taken: Record<string, string>, now: Date): Dose | null {
  const last = doses(slots, new Date(now.getTime() - DAY_MS), now).pop();
  return last && !taken[doseKey(last)] ? last : null;
}

export const nextDose = (slots: Slot[], now: Date): Dose | null =>
  doses(slots, new Date(now.getTime() + 1000), new Date(now.getTime() + 8 * DAY_MS))[0] ?? null;

export function doseStatus(d: Dose, taken: Record<string, string>, due: Dose | null, now: Date): DoseStatus {
  if (taken[doseKey(d)]) return 'taken';
  if (d.time > now) return 'upcoming';
  return due && doseKey(due) === doseKey(d) ? 'due' : 'missed';
}

// Pills taken vs pills that were due (taken + missed) in [from, to]
export function adherence(slots: Slot[], taken: Record<string, string>, from: Date, to: Date, now: Date) {
  const due = dueDose(slots, taken, now);
  let got = 0;
  let total = 0;
  for (const d of doses(slots, from, to)) {
    const st = doseStatus(d, taken, due, now);
    if (st === 'taken') got += d.pills;
    if (st === 'taken' || st === 'missed') total += d.pills;
  }
  return { taken: got, total };
}

// One repeating phone alarm. weekday follows expo-notifications: 1 = Sunday ... 7 = Saturday; null = every day
// (one daily alarm instead of 7 weekly ones keeps under iOS's 64 scheduled notifications).
export type Reminder = { slot: number; weekday: number | null; hour: number; minute: number };

export function reminders(slots: Slot[]): Reminder[] {
  const out: Reminder[] = [];
  slots.forEach((s, slot) => {
    const days = s.days & ALL_DAYS;
    if (!s.on || !days || !totalPills(s) || !isValidTime(s.at)) return;
    const [hour, minute] = s.at.split(':').map(Number);
    if (days === ALL_DAYS) return out.push({ slot, weekday: null, hour, minute });
    for (let d = 0; d < 7; d++) if ((days >> d) & 1) out.push({ slot, weekday: ((d + 1) % 7) + 1, hour, minute });
  });
  return out;
}

// What the phone alarm says, e.g. "Morning pills" / "Take 3 pills: compartment 1 (x2), compartment 3"
export function reminderText(s: Slot) {
  const items = doseItems(s).map((p) => `compartment ${p.box}${p.count > 1 ? ` (x${p.count})` : ''}`);
  return { title: `${s.name || 'Pill'} time`, body: `Take ${plural(totalPills(s))}: ${items.join(', ')}` };
}

// "07:00" -> "7:00 AM"
export function formatTime(at: string) {
  const [h, m] = at.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// "Today" / "Tomorrow" / "Wednesday"
export function dayLabel(d: Date, now: Date) {
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY_MS);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return DAY_NAMES[mondayIndex(d)];
}

// BLE values are base64; slot names are expected to be plain ASCII (the OLED font can't show more)
export const toBase64 = (s: string) => btoa(s);
export const fromBase64 = (b: string) => atob(b);
