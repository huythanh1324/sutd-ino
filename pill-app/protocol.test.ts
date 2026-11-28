// Run with: node --test protocol.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPayload, isValidTime, parseReading, slotsFromBox, type Slot } from './protocol.ts';

test('parseReading', () => {
  assert.deepEqual(parseReading('HR=72 bpm SpO2=98%'), { finger: true, hr: '72', spo2: '98' });
  assert.deepEqual(parseReading('HR=-- bpm SpO2=--%'), { finger: true, hr: null, spo2: null });
  assert.deepEqual(parseReading('No finger'), { finger: false, hr: null, spo2: null });
});

test('isValidTime', () => {
  assert.ok(isValidTime('08:00'));
  assert.ok(isValidTime('23:59'));
  assert.ok(!isValidTime('8:00'));
  assert.ok(!isValidTime('24:00'));
});

test('buildPayload keeps the {time, color: count} shape and round-trips', () => {
  const slots: Slot[] = [
    { time: 'morning', at: '08:00', pills: [{ color: 'blue', count: '1' }, { color: 'red', count: '2' }, { color: ' ', count: '5' }] },
  ];
  const p = buildPayload(slots, new Date());
  assert.deepEqual(p.slots, [{ time: 'morning', at: '08:00', blue: 1, red: 2 }]);
  assert.equal(typeof p.now, 'number');
  assert.deepEqual(slotsFromBox(JSON.stringify(p.slots)), [
    { time: 'morning', at: '08:00', pills: [{ color: 'blue', count: '1' }, { color: 'red', count: '2' }] },
  ]);
  assert.deepEqual(slotsFromBox('not json'), []);
});
