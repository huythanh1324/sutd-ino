# Pill box lights: three hardware versions

The box light works the same in all three versions:

- **Box N = slot N** in the app's schedule list (first slot = box 0, second = box 1, …, up to 28 boxes).
- When a slot's time arrives, its box lights.
- It stays lit until you tap **Pills taken** in the app.

Pick the version in the sketch, near the "Pill box lights" section of `FINAL_workshop_code_DSUTD.ino`:

```cpp
#define LED_MODE 1   // 1, 2 or 3
```

| | Version 1 | Version 2 | Version 3 |
|---|---|---|---|
| Strip | Non-addressable 5V | Non-addressable 5V | Addressable 5V (WS2812B) |
| Shows which box | No: whole strip = "time to take pills" | Yes, one piece per box | Yes, one LED per box |
| Extra chips | 1 MOSFET | 4 × 74HC595 + 4 × ULN2803 | None |
| ESP32 pins | GPIO 27 | GPIO 25, 32, 33 | GPIO 27 |

Pins already used by the current build (don't reuse them): 21/22 (sensor), 18/23/4/2/5 (OLED), 26 (status LED).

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
| 74HC595 shift register (DIP-16) | 4 |
| ULN2803 driver (DIP-18) | 4 |
| 100 nF ceramic capacitor (one at each 74HC595) | 4 |
| 5V 2A supply + DC jack | 1 |
| Perfboard, wire, heat shrink | — |

Cut the strip only at its scissor marks. Each piece needs its own **+5V** and **–** wire.

### ESP32 → 74HC595 chain
| ESP32 | 74HC595 pin | Goes to |
|---|---|---|
| GPIO 25 | 14 SER (data) | **Chip 1 only** |
| GPIO 33 | 11 SRCLK (clock) | All 4 chips |
| GPIO 32 | 12 RCLK (latch) | All 4 chips |
| 3.3V | 16 VCC, 10 SRCLR | All 4 chips |
| GND | 8 GND, 13 OE | All 4 chips |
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
| 3 | Boxes 16–23 |
| 4 | Boxes 24–27 (QE–QH unused) |

---

## Version 3: addressable strip (WS2812B)

Each box gets one LED cut from the strip; all pieces are chained.

### Parts
| Part | Qty |
|---|---|
| WS2812B strip, 5V, 30 LEDs/m | 1 m |
| 330 Ω resistor (data line) | 1 |
| 1000 µF capacitor, 6.3V+ (across 5V/GND at the strip input) | 1 |
| 74AHCT125 level shifter, optional (only if the LEDs flicker) | 1 |
| 5V 2A supply + DC jack | 1 |

### Wiring
```
GPIO 27 ──330 Ω──► DIN [box 0] DO ──► DIN [box 1] DO ──► ... ──► [box 27]
5V supply + ──────── +5V on every piece (chained with the data)
GND ──────────────── GND on every piece (and ESP32 GND)
1000 µF across +5V/GND at box 0 (stripe = – leg → GND)
```
Follow the arrows on the strip: data goes **DO → DIN**. The piece nearest the ESP32 is box 0.

---

## Testing without the phone

Send the same JSON the app sends over the Arduino Serial Monitor (115200 baud, "Newline" line ending):

```
{"now":1796025590,"slots":[{"time":"morning","at":"08:00","blue":1},{"time":"night","at":"22:00","red":1}]}
{"taken":true}
```

The first line sets the clock to Monday 30 Nov 2026 07:59:50 and adds two slots, so box 1 lights at once and box 0 lights at 08:00. The second line turns the lights off, like "Pills taken" in the app.
