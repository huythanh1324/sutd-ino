// Run with: node --test protocol.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SLOTS, MAX_SLOTS, adherence, boxIdOf, boxLabel, cleanName, nameFor, newSlot, payloadFits, sortSlots, withIds, buildPayload, doseKey, doseStatus, doses, dueDose, formatTime, isValidTime, nextDose,
  reminderText, reminders, slotsFromBox, type Slot,
} from './protocol.ts';

// Monday 30 Nov 2026
const at = (h: number, m = 0, date = 30) => new Date(2026, 10, date, h, m);

test('isValidTime and formatTime', () => {
  assert.ok(isValidTime('08:00'));
  assert.ok(!isValidTime('8:00'));
  assert.ok(!isValidTime('24:00'));
  assert.equal(formatTime('07:00'), '7:00 AM');
  assert.equal(formatTime('00:05'), '12:05 AM');
  assert.equal(formatTime('20:30'), '8:30 PM');
});

test('buildPayload sends compartment -> count and round-trips through the box', () => {
  const slots: Slot[] = [
    { id: 'a', name: 'Morning', at: '07:00', days: 31, on: true, pills: [{ box: 3, count: 1 }, { box: 1, count: 2 }, { box: 2, count: 0 }] },
    { id: 'b', name: 'Night', at: '20:00', days: 127, on: false, pills: [{ box: 2, count: 1 }] },
    { id: 'c', name: 'Backup', at: '22:00', days: 127, on: true, pills: [] },
  ];
  const p = buildPayload(slots, at(7));
  assert.deepEqual(p.slots[0], { time: 'Morning', at: '07:00', days: 31, 1: 2, 3: 1 });
  assert.equal(p.slots[1].days, 0); // off
  assert.equal(p.slots[2].days, 0); // no pills
  const back = slotsFromBox(JSON.stringify(p.slots));
  assert.deepEqual(back[0], { id: '0', name: 'Morning', at: '07:00', days: 31, on: true, pills: [{ box: 1, count: 2 }, { box: 3, count: 1 }] });
  assert.equal(back[1].on, false);
  // a dose using all 20 compartments still fits the firmware buffer
  const full = DEFAULT_SLOTS.map((s) => ({ ...s, pills: Array.from({ length: 20 }, (_, i) => ({ box: i + 1, count: 1 })) }));
  assert.ok(JSON.stringify(buildPayload(full.slice(0, 1), at(7))).length < 512);
  assert.deepEqual(slotsFromBox('[{"time":"morning","at":"08:00","blue":1}]'), []); // old format
  assert.deepEqual(slotsFromBox('not json'), []);
});

test('doses carry the compartments to open and the total', () => {
  const ds = doses(DEFAULT_SLOTS, at(0), at(23, 59));
  assert.deepEqual(ds.map((d) => d.slot), [0, 1, 2]);
  assert.equal(ds[0].pills, 2);
  assert.deepEqual(ds[0].items, [{ box: 1, count: 1 }, { box: 2, count: 1 }]);
  const weekdays = doses([{ ...DEFAULT_SLOTS[0], days: 31 }], new Date(2026, 11, 5), new Date(2026, 11, 6, 23));
  assert.equal(weekdays.length, 0); // Sat + Sun off
});

test('due, next, status and adherence', () => {
  const now = at(12, 30);
  const taken: Record<string, string> = {};
  const morning = doses(DEFAULT_SLOTS, at(7), at(7))[0];
  assert.equal(dueDose(DEFAULT_SLOTS, taken, now)?.slot, 1); // noon is the one lit
  assert.equal(nextDose(DEFAULT_SLOTS, now)?.slot, 2);
  assert.equal(doseStatus(morning, taken, dueDose(DEFAULT_SLOTS, taken, now), now), 'missed');
  taken[doseKey(morning)] = now.toISOString();
  assert.equal(doseStatus(morning, taken, null, now), 'taken');
  // morning 2 pills taken, noon is due (not counted), night upcoming
  assert.deepEqual(adherence(DEFAULT_SLOTS, taken, at(0), at(23, 59), now), { taken: 2, total: 2 });
  const noon = dueDose(DEFAULT_SLOTS, taken, now)!;
  taken[doseKey(noon)] = now.toISOString();
  assert.equal(dueDose(DEFAULT_SLOTS, taken, now), null);
});

test('phone alarms: one daily alarm for every-day slots, weekly ones otherwise', () => {
  // defaults: Morning, Noon, Night every day
  assert.deepEqual(reminders(DEFAULT_SLOTS), [
    { slot: 0, weekday: null, hour: 7, minute: 0 },
    { slot: 1, weekday: null, hour: 12, minute: 0 },
    { slot: 2, weekday: null, hour: 20, minute: 0 },
  ]);
  // Mon (bit 0) and Sun (bit 6) -> expo weekdays 2 and 1
  const s: Slot = { id: 'w', name: 'Weekend', at: '09:30', days: 1 | 64, on: true, pills: [{ box: 4, count: 1 }] };
  assert.deepEqual(reminders([s]).map((r) => r.weekday), [2, 1]);
  assert.equal(reminders([{ ...s, pills: [] }]).length, 0); // no pills
  assert.equal(reminders([{ ...s, days: 0 }]).length, 0);
  assert.equal(reminders([{ ...s, at: '9:30' }]).length, 0); // bad time
  assert.ok(reminders(DEFAULT_SLOTS.map((x) => ({ ...x, on: true, pills: [{ box: 1, count: 1 }], days: 63 }))).length <= 64);
  assert.deepEqual(reminderText(DEFAULT_SLOTS[0]), { title: 'Morning time', body: 'Take 2 pills: compartment 1, compartment 2' });
  assert.equal(reminderText({ ...s, pills: [{ box: 3, count: 2 }] }).body, 'Take 2 pills: compartment 3 (x2)');
});

test('box IDs from the advertised name', () => {
  assert.equal(boxIdOf('PillPal-A3F2'), 'A3F2');
  assert.equal(boxIdOf('PillPal'), ''); // old firmware
  assert.equal(boxIdOf('PillPal-a3f2'), null);
  assert.equal(boxIdOf('PillPal-A3F'), null);
  assert.equal(boxIdOf('Galaxy Buds'), null);
  assert.equal(boxIdOf(null), null);
  assert.equal(boxLabel('A3F2'), 'Box A3F2');
});

test('adding, removing and reordering times keeps the taken history on the right time', () => {
  const now = at(12, 30);
  const taken: Record<string, string> = {};
  const morning = doses(DEFAULT_SLOTS, at(7), at(7))[0];
  taken[doseKey(morning)] = now.toISOString();
  // remove Noon and add an earlier time: Morning moves index but keeps its id, so it is still taken
  const early = { ...newSlot('06:00'), pills: [{ box: 5, count: 1 }] };
  const slots = sortSlots([early, ...DEFAULT_SLOTS.filter((x) => x.name !== 'Noon')]);
  assert.deepEqual(slots.map((x) => x.name), ['Morning', 'Morning', 'Night']);
  const again = doses(slots, at(7), at(7))[0];
  assert.equal(again.slot, 1);
  assert.equal(doseStatus(again, taken, null, now), 'taken');
  assert.notEqual(early.id, newSlot().id);
  // slots saved before ids existed keep their old index as id, matching the old history keys
  const legacy = withIds(DEFAULT_SLOTS.map(({ id: _id, ...rest }) => rest));
  assert.deepEqual(legacy.map((x) => x.id), ['0', '1', '2']);
});

test('new time names and the box payload limit', () => {
  assert.equal(nameFor('06:30'), 'Morning');
  assert.equal(nameFor('12:00'), 'Noon');
  assert.equal(nameFor('15:00'), 'Afternoon');
  assert.equal(nameFor('19:00'), 'Evening');
  assert.equal(nameFor('23:00'), 'Night');
  assert.equal(cleanName('  Médicine time é '), 'Mdicine ti');
  // MAX_SLOTS times with 2 compartments each fit; all 20 compartments in every time do not
  const two = Array.from({ length: MAX_SLOTS }, (_, i) => ({ ...newSlot(`0${i}:00`), name: 'Afternoon', pills: [{ box: 10, count: 2 }, { box: 20, count: 9 }] }));
  assert.ok(payloadFits(two));
  const full = two.map((x) => ({ ...x, pills: Array.from({ length: 20 }, (_, b) => ({ box: b + 1, count: 1 })) }));
  assert.ok(!payloadFits(full));
});
