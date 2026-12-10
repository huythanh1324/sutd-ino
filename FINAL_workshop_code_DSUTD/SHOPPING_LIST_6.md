# Shopping list: 6 PillPal units (version 3, addressable strip)

Totals for 6 complete units. "Buy" includes spares for parts that break, get lost or arrive dead. Per-unit details and wiring are in [PARTS_LIST.md](PARTS_LIST.md) and [LED_WIRING.md](LED_WIRING.md).

**Tip:** build and test **one** unit first, then buy or print the other five. That one unit tells you if the level shifter is needed and if the parts fit.

## 1. Electronics

| ✓ | Part | Per unit | Need (×6) | Buy |
|---|---|---|---|---|
| [ ] | ESP32 dev board, ESP32-WROOM-32 DevKit (about 51.5 × 28.5 mm, the size the dock is drawn for) | 1 | 6 | **7** |
| [ ] | SSD1306 0.96" OLED, 128×64, **7-pin SPI** | 1 | 6 | **7** |
| [ ] | WS2812B strip, 5V, 60 LEDs/m, 10 mm wide, IP30 (bare) | 35 LEDs (≈ 0.6 m) | 210 LEDs (≈ 3.5 m) | **1 × 5 m reel** |
| [ ] | 5V 2A power supply, barrel plug 5.5 × 2.1 mm | 1 | 6 | **6** |
| [ ] | Panel-mount DC jack, 5.5 × 2.1 mm, **M8 thread** | 1 | 6 | **8** |
| [ ] | 5 mm LED (status light) | 1 | 6 | **1 pack (10+)** |
| [ ] | 220 Ω resistor (status LED) | 1 | 6 | **1 pack (10+)** |
| [ ] | 330 Ω resistor (strip data line) | 1 | 6 | **1 pack (10+)** |
| [ ] | 1000 µF electrolytic capacitor, 10V+ | 1 | 6 | **10** |
| [ ] | Perfboard, 7 × 5 cm | 1 | 6 | **1 pack of 10** |
| [ ] | Jumper wires, female–female, 10 cm | 10 | 60 | **1 pack of 120** |
| [ ] | Jumper wires, male–female, 10 cm | ~5 | 30 | **1 pack of 40** |
| [ ] | USB data cable for the ESP32 (check the board's plug: micro-USB or USB-C) | — | shared | **2** |

Optional, only if the strip flickers on the test unit:

| ✓ | Part | Per unit | Need (×6) | Buy |
|---|---|---|---|---|
| [ ] | 74AHCT125 level shifter, DIP-14 | 1 | 6 | 7 |
| [ ] | IC socket, 14-pin | 1 | 6 | 7 |
| [ ] | 100 nF ceramic capacitor ("104") | 1 | 6 | 1 pack (10+) |

## 2. Wire and small items

| ✓ | Part | Need (×6) | Buy |
|---|---|---|---|
| [ ] | Hook-up wire, 26 AWG, 3 colours (5V, GND, data), for the joints between strip pieces | ≈ 2 m per colour | **1 kit, 5–10 m per colour** |
| [ ] | Hook-up wire, 22 AWG, red + black (main 5V/GND) | ≈ 3 m per colour | **5 m each** |
| [ ] | Heat-shrink tubing, assorted 2–3 mm | ≈ 150 pieces | **1 assorted box (300+)** |

## 3. Screws

| ✓ | Part | Per unit | Need (×6) | Buy |
|---|---|---|---|---|
| [ ] | M3 × 6 self-tapping screws (tray into the pill box) | 4 | 24 | **1 pack of 50** |
| [ ] | M3 × 8 self-tapping screws (screen panel) | 4 | 24 | **1 pack of 50** |
| [ ] | M2 × 6 self-tapping screws (perfboard) | 4 | 24 | **1 pack of 50** |

## 4. 3D printing (FabLab: Bambu P1S, PLA, 0.20 mm Standard)

| Part (file in `enclosure/`) | Colour | Print time per unit | Plastic per unit (max) | ×6 time |
|---|---|---|---|---|
| `dock_tray.stl` | black | 3 h 09 m | ≤ 200 g | 19 h |
| `dock_panel.stl` | black | 25 m | ≤ 18 g | 2.5 h |
| `pillbox.stl` | white | 3 h 37 m | ≤ 250 g | 21.5 h |
| `pillbox_lids.stl` (all 20 lids) | white | 1 h 27 m | ≤ 41 g | 9 h |
| **Total** | | **≈ 8 h 40 m** | **≤ 510 g** | **≈ 52 h** |

| ✓ | Filament | Need (×6) | Buy (if the FabLab doesn't supply it) |
|---|---|---|---|
| [ ] | PLA, black, 1.75 mm | ≤ 1.3 kg | **2 × 1 kg spools** |
| [ ] | PLA, white, 1.75 mm (parts + hinge pins: 5 × 140 mm per unit, 4.2 m total) | ≤ 1.8 kg | **2 × 1 kg spools** |

Times are Bambu Studio estimates. Plastic weights are the solid volume of each part, so they're an upper limit: the real prints use less, because the inside is only partly filled.

## 5. Tools (one set is enough)

Soldering iron (temperature controlled), thin rosin-core solder (0.6–0.8 mm), flux pen, desoldering wick, wire stripper, flush cutters, scissors, multimeter, heat gun or lighter, helping hands, tweezers, breadboard, hot glue gun, marker, small Phillips screwdriver. Full notes are in [PARTS_LIST.md](PARTS_LIST.md#4-tools-both-versions).
