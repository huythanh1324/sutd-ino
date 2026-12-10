# Buying checklist: box lights version 2 and version 3

Wiring for each version is in [LED_WIRING.md](LED_WIRING.md). Version 1 (one light for all boxes) is left off this list; its wiring is still in LED_WIRING.md.

Tick items as you buy them. Quantities in brackets include spares for parts that are easy to lose or break.

## 1. Common to both versions (the pill box and its enclosure)

You already have most of the electronics.

- [ ] ESP32 dev board (ESP32-WROOM DevKit) × 1
- [ ] SSD1306 0.96" OLED, 128×64, 4-pin I2C × 1 (a 7-pin SPI one works too: set OLED_I2C to 0) (shows the clock, the next dose and "take now")
- [ ] 5 mm status LED + 220 Ω resistor × 1 each (optional, GPIO 26, flashes while a dose is due; the lid hole is 5 mm)
- [ ] 5V 2A power supply, DC barrel plug 5.5 × 2.1 mm × 1 (powers the strip and the ESP32)
- [ ] Panel-mount DC jack socket, 5.5 × 2.1 mm, **M8 thread** × 1 (the enclosure hole is 8 mm; a DC-099 style jack needs 11 mm, change `dc_hole_d`)
- [ ] USB cable for the ESP32 × 1 (for uploading code)
- [ ] Pill box: print `enclosure/pillbox.scad` (box + 20 lids, white PLA), plus 5 × 140 mm of 1.75 mm PLA filament as hinge pins
- [ ] Female-to-female jumper wires × about 10 (7 for the OLED to the ESP32 headers)
- [ ] Male-to-female jumper wires × a few (ESP32 pins to the perfboard or strip)

Dock (`enclosure/pillpal_dock.scad`: `dock_tray.stl` + `dock_panel.stl`; the pill box screws onto the tray, one unit):

- [ ] 3D print of tray (open side up) and screen panel (face down), black PLA, no supports
- [ ] M3 × 6 self-tapping screws × 4 (buy 6), tray side walls into the pill box ends (× 8 is too long)
- [ ] M3 × 8 self-tapping screws × 4 (buy 6), screen panel corners
- [ ] M2 × 6 self-tapping screws × 4 (buy 6), perfboard to its standoffs

---

## 2. Version 2: non-addressable strip, one piece per box (74HC595 + ULN2803)

- [ ] Non-addressable LED strip, 5V, enough for 20 pieces (you already have it; cut only at the scissor marks)
- [ ] 74HC595 shift register, DIP-16 × 3 (buy 4)
- [ ] ULN2803 Darlington driver, DIP-18 × 3 (buy 4); ULN2803A is the same part
- [ ] IC socket, 16-pin × 3, so chips can be swapped without desoldering
- [ ] IC socket, 18-pin × 3
- [ ] 100 nF ceramic capacitor (marked "104") × 3 (buy 10), one per 74HC595
- [ ] 100 µF electrolytic capacitor, 10V+ × 1, across 5V/GND at the board's power input
- [ ] Perfboard, **7 × 5 cm** × 1 (the dock's `perf` size; 3 + 3 chips fit in two rows, a bigger board won't fit)
- [ ] Wire, 22–24 AWG, red + black, about 1 m each (main 5V/GND)
- [ ] Wire, 26–28 AWG, 2 colours (5V + switched –), about 5 m each (20 strip pieces × 2 wires)
- [ ] Ribbon cable, 10-way or more, about 1 m (optional, neater than 40 single wires to the boxes)
- [ ] Heat-shrink tubing, 2–3 mm, 1 pack (50+), one per joint

**About 30 new components plus a lot of wiring.** Most work, but no addressable strip needed.

---

## 3. Version 3: addressable strip (WS2812B)

- [ ] WS2812B strip, 5V, 60 LEDs/m, 10 mm wide, IP30 (bare, not silicone-coated) × 1 m (buy 2 m); 35 LEDs used, every 2nd one under a box
- [ ] 330 Ω resistor × 1 (buy a few), data line
- [ ] 1000 µF electrolytic capacitor, 10V+ × 1, across 5V/GND at the first LED
- [ ] 74AHCT125 level shifter, DIP-14 × 1, plus a 14-pin IC socket and a 100 nF capacitor. Optional, only needed if the LEDs flicker, but cheap: buy it now to avoid a second order
- [ ] Small perfboard, 7 × 5 cm × 1 (optional; the enclosure default size) for the resistor, capacitor and power split
- [ ] Wire, 26 AWG, 3 colours (5V, GND, data), about 3 m each (27 joints between pieces)
- [ ] Heat-shrink tubing, 2–3 mm, 1 pack (100+), 3 wires × 27 joints

**About 3 new components plus the strip.** Least electronics, most soldering on the strip itself.

---

## 4. Tools (both versions)

- [ ] Soldering iron, temperature controlled (about 330 °C), fine conical or small chisel tip
- [ ] Solder, 0.6–0.8 mm, rosin core (thin solder is easier on strip pads)
- [ ] Flux pen (makes strip pads much easier to solder)
- [ ] Desoldering wick or pump
- [ ] Wire stripper (26–22 AWG)
- [ ] Flush cutters (side cutters)
- [ ] Sharp scissors, for cutting the strip on the marks
- [ ] Multimeter (continuity + DC volts): check 5V/GND aren't shorted before powering on
- [ ] Heat gun or lighter, for heat-shrink
- [ ] Helping hands / small vise, to hold tiny strip pieces
- [ ] Tweezers
- [ ] Breadboard + jumper wires, to test the circuit before soldering
- [ ] Hot glue gun, to fix pieces and wires inside the box (and the OLED in the lid)
- [ ] Marker pen, to number pieces in box order
- [ ] Small Phillips screwdriver (M2 and M3 screws)

---

## Quick comparison

| | Version 2 | Version 3 |
|---|---|---|
| Shows which box | Yes, one strip piece per box | Yes, one LED per box |
| New components | ~30 | ~3 + strip |
| Soldering work | A lot (6 chips + 20 pieces) | Medium (5 pieces) |
| Colours | Strip's colour only | Any colour |
| Rough extra cost | Medium | Low–medium |
