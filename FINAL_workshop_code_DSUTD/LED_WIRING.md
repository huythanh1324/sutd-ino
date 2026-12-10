# Pill box lights: four hardware versions

The box light works the same in all versions:

- **Box N = compartment N + 1**, the number printed on its lid and shown in the app (box 0 = compartment 1, … box 19 = compartment 20). Seen from the front (screen side), compartment 1 is front-left, 1–4 run away from you, and 5–8 … 17–20 are the next columns to the right.
- When a dose time arrives, the compartments in that dose light.
- It flashes white, 10 s on and 10 s off, until you tap **Pills taken** in the app (`BLINK_MS` in the sketch).

Pick the version in the sketch, near the "Pill box lights" section of `FINAL_workshop_code_DSUTD.ino`:

```cpp
#define LED_MODE 3   // 1, 2, 3 or 4 (3 is the default)
```

## Version 4 (demo): plain 5 mm LEDs, one per box

For the demo, before the strip parts arrive. No extra chips or power supply: it runs on USB.

Wire each LED like this: **GPIO pin → 220 Ω resistor → LED long leg (+)**, then **LED short leg (–) → GND**.

| LED | Box / app slot | ESP32 pin |
|---|---|---|
| 1 | Slot 1 | GPIO 27 (D27) |
| 2 | Slot 2 | GPIO 25 (D25) |
| 3 | Slot 3 | GPIO 33 (D33) |

- To use more or fewer LEDs, or other pins, edit `BOX_PINS` in the sketch. Slots past the last LED still show on the OLED, but no LED lights.
- Any resistor from 100 Ω to 1 kΩ works; a bigger value gives a dimmer LED.
- Don't use GPIO 26: it is already the status LED that flashes while a dose is due.

| | Version 1 | Version 2 | Version 3 |
|---|---|---|---|
| Strip | Non-addressable 5V | Non-addressable 5V | Addressable 5V (WS2812B) |
| Shows which box | No: whole strip = "time to take pills" | Yes, one piece per box | Yes, one LED per box |
| Extra chips | 1 MOSFET | 3 × 74HC595 + 3 × ULN2803 | None |
| ESP32 pins | GPIO 27 | GPIO 25, 32, 33 | GPIO 27 |

Version 4 uses GPIO 27, 25, 33 (see above). Pins already used by the current build (don't reuse them): 18/23/4/2/5 (OLED), 26 (status LED).

---

## Power (all versions)

- One **5V 2A supply** powers the strip and the ESP32 (into its **5V/VIN** pin).
- **All grounds connected together**: supply GND, ESP32 GND, strip GND, chip GNDs.
- When you plug in USB to upload code, unplug the external supply's 5V from VIN first. Most dev boards have a protection diode, but not all.

---

## Version 1: non-addressable strip, one light for all boxes

The whole strip turns on when any box is due and off when you tap "Pills taken". It can't show which box.

### Parts
| Part | Qty |
|---|---|
| IRLZ44N logic-level N-MOSFET (must be logic level, so 3.3V can switch it) | 1 |
| 220 Ω resistor (gate) | 1 |
| 10 kΩ resistor (keeps the strip off while the ESP32 boots) | 1 |
| 5V 2A supply + DC jack | 1 |

### Wiring
```
                         5V supply +
                             │
                        strip  +5V
                        strip  –  (RGB strip: the G pad, or R+G+B joined for white)
                             │
                           Drain
GPIO 27 ──220 Ω──┬──── Gate        IRLZ44N
                 │        Source
               10 kΩ        │
                 │          │
GND ─────────────┴──────────┴──── 5V supply –   (and ESP32 GND)
```
IRLZ44N pins, flat side facing you, legs down: **Gate, Drain, Source** (left to right).

---

## Version 2: non-addressable strip, one piece per box (74HC595 + ULN2803)

Each box has its own strip piece, so only the due box lights.

### Parts
| Part | Qty |
|---|---|
| 74HC595 shift register (DIP-16) | 3 |
| ULN2803 driver (DIP-18) | 3 |
| 100 nF ceramic capacitor (one at each 74HC595) | 3 |
| 5V 2A supply + DC jack | 1 |
| Perfboard, wire, heat shrink | — |

Cut the strip only at its scissor marks. Each piece needs its own **+5V** and **–** wire.

### ESP32 → 74HC595 chain
| ESP32 | 74HC595 pin | Goes to |
|---|---|---|
| GPIO 25 | 14 SER (data) | **Chip 1 only** |
| GPIO 33 | 11 SRCLK (clock) | All 3 chips |
| GPIO 32 | 12 RCLK (latch) | All 3 chips |
| 3.3V | 16 VCC, 10 SRCLR | All 3 chips |
| GND | 8 GND, 13 OE | All 3 chips |
| — | 9 QH' (data out) | → pin 14 SER of the **next** chip |

Put a 100 nF capacitor between pin 16 and pin 8 of every 74HC595, close to the chip.

### 74HC595 → ULN2803 → strip piece
Each 74HC595 drives one ULN2803:

| 74HC595 output | ULN2803 input | ULN2803 output → strip piece **–** |
|---|---|---|
| QA (pin 15) | 1B (pin 1) | 1C (pin 18) |
| QB (pin 1) | 2B (pin 2) | 2C (pin 17) |
| QC (pin 2) | 3B (pin 3) | 3C (pin 16) |
| QD (pin 3) | 4B (pin 4) | 4C (pin 15) |
| QE (pin 4) | 5B (pin 5) | 5C (pin 14) |
| QF (pin 5) | 6B (pin 6) | 6C (pin 13) |
| QG (pin 6) | 7B (pin 7) | 7C (pin 12) |
| QH (pin 7) | 8B (pin 8) | 8C (pin 11) |

- ULN2803 **pin 9 → GND**, **pin 10 (COM) → 5V**.
- Every strip piece's **+5V → 5V supply**; its **–** (or G pad on an RGB strip) → the ULN2803 output.

### Which box is on which chip
| Chip | Outputs QA → QH |
|---|---|
| 1 (connected to the ESP32) | Boxes 0–7 |
| 2 | Boxes 8–15 |
| 3 | Boxes 16–19 (QE–QH unused) |

---

## Version 3: addressable strip (WS2812B)

The strip goes in the channels under the printed pill box (`enclosure/pillbox.scad`).

1. Cut it into **5 pieces of 7 LEDs**, one per row of 4 compartments.
2. In each piece, the **1st, 3rd, 5th and 7th** LEDs sit under the compartments. The LEDs in between stay off.
3. Wire the pieces in a snake with 3 wires (5V, GND, data) through the end channels. Every second row runs back the other way:

| Compartment | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Strip LED | 1 | 3 | 5 | 7 |

| Compartment | 5 | 6 | 7 | 8 |
|---|---|---|---|---|
| Strip LED | 14 | 12 | 10 | 8 |

LED numbers count from 1 at the DIN end. Rows 3–5 follow the same pattern (compartment 9 = LED 15, compartment 20 = LED 35), so the box uses 35 LEDs. The mapping is `boxPixel()` in the sketch; change `LED_STEP` or `BOX_COLS` there if the strip is laid differently.

### Parts
| Part | Qty |
|---|---|
| WS2812B strip, 5V, 60 LEDs/m, 10 mm wide | 1 m |
| 330 Ω resistor (data line) | 1 |
| 1000 µF capacitor, 6.3V+ (across 5V/GND at the strip input) | 1 |
| 74AHCT125 level shifter, optional (only if the LEDs flicker) | 1 |
| 5V 2A supply + DC jack | 1 |

### Wiring
```
GPIO 27 ──330 Ω──► DIN of LED 1 ──► ... (5 pieces wired in a snake under the rows)
5V supply + ──────── strip +5V
GND ──────────────── strip GND (and ESP32 GND)
1000 µF across +5V/GND at the strip input (stripe = – leg → GND)
```
Follow the arrows on the strip: data goes **DO → DIN**. LED 1 is the end wired to the ESP32.

---

## Testing without the phone

Send the same JSON the app sends over the Arduino Serial Monitor (115200 baud, "Newline" line ending):

```
{"now":1796025590,"slots":[{"time":"morning","at":"08:00","blue":1},{"time":"night","at":"22:00","red":1}]}
{"taken":true}
```

The first line sets the clock to Monday 30 Nov 2026 07:59:50 and adds two slots, so box 1 lights at once and box 0 lights at 08:00. The second line turns the lights off, like "Pills taken" in the app.
