# Parts and tools for the three box-light versions

Wiring for each version is in [LED_WIRING.md](LED_WIRING.md). Quantities include a few spares where parts are easy to lose or break.

## Common to all versions (the pill box itself)

You already have most of these.

| Part | Qty | Notes |
|---|---|---|
| ESP32 dev board (ESP32-WROOM DevKit) | 1 | |
| MAX30105 or MAX30102 pulse oximeter sensor | 1 | |
| SSD1306 0.96" OLED, 128×64, 7-pin SPI | 1 | |
| Status LED + 220 Ω resistor | 1 each | Optional, GPIO 26 |
| 5V 2A power supply (DC barrel plug, 5.5 × 2.1 mm) | 1 | Powers the strip and the ESP32 |
| DC barrel jack socket, 5.5 × 2.1 mm | 1 | Power input on the box |
| USB cable for the ESP32 | 1 | For uploading code |
| Pill box with 28 compartments | 1 | |

---

## Version 1: non-addressable strip, one light for all boxes

| Part | Qty | Notes |
|---|---|---|
| Non-addressable LED strip, 5V | 1 | You already have it |
| IRLZ44N logic-level N-MOSFET (TO-220) | 1 (buy 2) | Must be logic level; IRF540N/IRFZ44N won't switch fully at 3.3V |
| 220 Ω resistor | 1 | Gate resistor |
| 10 kΩ resistor | 1 | Gate pull-down |
| Small perfboard (about 5 × 7 cm) | 1 | Or a breadboard for testing |
| Wire, 22–24 AWG, red + black | about 1 m each | Strip power (it carries all the strip current) |
| Wire, 26 AWG, any colour | about 0.5 m | Gate signal |
| Heat-shrink tubing, 2–3 mm and 5 mm | 1 small pack | |
| Male-to-female jumper wires | a few | ESP32 pin to perfboard |

**Total new parts: about 3 components.** Cheapest and quickest version.

---

## Version 2: non-addressable strip, one piece per box (74HC595 + ULN2803)

| Part | Qty | Notes |
|---|---|---|
| Non-addressable LED strip, 5V | enough for 28 pieces | You already have it; cut only at the scissor marks |
| 74HC595 shift register, DIP-16 | 4 (buy 5) | |
| ULN2803 Darlington driver, DIP-18 | 4 (buy 5) | ULN2803A is the same part |
| IC socket, 16-pin | 4 | So chips can be swapped without desoldering |
| IC socket, 18-pin | 4 | |
| 100 nF ceramic capacitor (marked "104") | 4 (buy 10) | One per 74HC595 |
| 100 µF electrolytic capacitor, 10V+ | 1 | Across 5V/GND at the board's power input |
| Perfboard (about 7 × 9 cm or larger) | 1 | Fits 8 chips |
| Wire, 22–24 AWG, red + black | about 1 m each | Main 5V/GND |
| Wire, 26–28 AWG, 2 colours (5V + switched –) | about 5 m each | 28 strip pieces × 2 wires each |
| Ribbon cable, 10-way or more (optional) | about 1 m | Neater than 56 single wires to the boxes |
| Heat-shrink tubing, 2–3 mm | 1 pack (50+) | One per joint on 28 pieces |
| Male-to-female jumper wires | a few | ESP32 pins to perfboard |

**Total new parts: about 30 components plus a lot of wiring.** Most work, but no addressable strip needed.

---

## Version 3: addressable strip (WS2812B)

| Part | Qty | Notes |
|---|---|---|
| WS2812B strip, 5V, 30 LEDs/m, IP30 (bare, not silicone-coated) | 1 m (buy 2 m for spares) | 28 LEDs used, cut one LED per box |
| 330 Ω resistor | 1 | Data line |
| 1000 µF electrolytic capacitor, 6.3V+ | 1 | Across 5V/GND at the first LED |
| 74AHCT125 level shifter (DIP-14) | 1 | Optional, only if LEDs flicker |
| Wire, 26 AWG, 3 colours (5V, GND, data) | about 3 m each | 27 joints between pieces |
| Heat-shrink tubing, 2–3 mm | 1 pack (100+) | 3 wires × 27 joints |
| Male-to-female jumper wires | a few | ESP32 pin to strip |

**Total new parts: about 3 components plus the strip.** Least electronics, most soldering on the strip itself.

---

## Tools

| Tool | V1 | V2 | V3 | Notes |
|---|---|---|---|---|
| Soldering iron, temperature controlled (about 330 °C) | ✓ | ✓ | ✓ | A fine conical or small chisel tip |
| Solder, 0.6–0.8 mm, rosin core | ✓ | ✓ | ✓ | Thin solder is easier on strip pads |
| Flux pen | ✓ | ✓ | ✓ | Makes strip pads much easier to solder |
| Desoldering wick or pump | ✓ | ✓ | ✓ | For fixing mistakes |
| Wire stripper (26–22 AWG) | ✓ | ✓ | ✓ | |
| Flush cutters (side cutters) | ✓ | ✓ | ✓ | Trimming legs and wires |
| Sharp scissors | ✓ | ✓ | ✓ | Cutting the strip on the marks |
| Multimeter (continuity + DC volts) | ✓ | ✓ | ✓ | Check 5V/GND aren't shorted before powering on |
| Heat gun or lighter | ✓ | ✓ | ✓ | Shrinking heat-shrink tubing |
| Helping hands / small vise | | ✓ | ✓ | Holds tiny strip pieces while soldering |
| Tweezers | | ✓ | ✓ | |
| Breadboard + jumper wires | ✓ | ✓ | ✓ | Test the circuit before soldering it |
| Hot glue gun | ✓ | ✓ | ✓ | Fix pieces and wires inside the box |
| Marker pen | | ✓ | ✓ | Number pieces in chain order |

---

## Quick comparison

| | Version 1 | Version 2 | Version 3 |
|---|---|---|---|
| Shows which box | No | Yes | Yes |
| New components | ~3 | ~30 | ~3 + strip |
| Soldering work | Little | A lot (8 chips + 28 pieces) | Medium (28 pieces) |
| Colours | Strip's colour | One colour | Any colour |
| Rough extra cost | Lowest | Medium | Low–medium |
