// BLE protocol shared with FINAL_workshop_code_DSUTD.ino — keep the UUIDs in sync.
export const DEVICE_NAME = 'PulseOx';
export const SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
export const READINGS_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';
export const SCHEDULE_UUID = '1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e';
export const MAX_PAYLOAD = 512; // firmware buffer size

export type Pill = { color: string; count: string };
export type Slot = { time: string; at: string; pills: Pill[] };
export type Reading = { finger: boolean; hr: string | null; spo2: string | null };

// Firmware sends "No finger" or "HR=72 bpm SpO2=98%" ("--" when not valid)
export function parseReading(text: string): Reading {
  const m = text.match(/HR=(\S+) bpm SpO2=([^%]+)%/);
  if (!m) return { finger: false, hr: null, spo2: null };
  const num = (v: string) => (v === '--' ? null : v);
  return { finger: true, hr: num(m[1]), spo2: num(m[2]) };
}

export const isValidTime = (at: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(at);

// Phone's local wall-clock time as epoch seconds, so the ESP32 needs no timezone
export const localEpoch = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 1000);

// -> {"now":..., "slots":[{"time":"morning","at":"08:00","blue":1,"red":2}]}
export function buildPayload(slots: Slot[], now: Date) {
  return {
    now: localEpoch(now),
    slots: slots.map((s) => ({
      time: s.time.trim(),
      at: s.at,
      ...Object.fromEntries(
        s.pills
          .filter((p) => p.color.trim() && p.color.trim() !== 'time' && p.color.trim() !== 'at')
          .map((p) => [p.color.trim(), parseInt(p.count, 10) || 0]),
      ),
    })),
  };
}

// The box returns the saved slots array; turn it back into editable slots
export function slotsFromBox(json: string): Slot[] {
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return [];
    return arr.map(({ time = '', at = '', ...pills }) => ({
      time: String(time),
      at: String(at),
      pills: Object.entries(pills).map(([color, count]) => ({ color, count: String(count) })),
    }));
  } catch {
    return [];
  }
}

// BLE values are base64; colors/slot names are expected to be plain ASCII (the OLED font can't show more)
export const toBase64 = (s: string) => btoa(s);
export const fromBase64 = (b: string) => atob(b);
