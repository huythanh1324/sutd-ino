# Assembly guide: PillPal dock (version 3, addressable strip)

This builds one complete unit: the 20-compartment pill box screwed onto the black dock, which holds the ESP32, the OLED and the wiring.

- What to buy: [SHOPPING_LIST_6.md](SHOPPING_LIST_6.md) (6 units) or [PARTS_LIST.md](PARTS_LIST.md) (one unit).
- Full wiring notes, the other light versions and the strip numbering: [LED_WIRING.md](LED_WIRING.md).
- Design files: [enclosure/pillpal_dock.scad](enclosure/pillpal_dock.scad) (tray and panel) and [enclosure/pillbox.scad](enclosure/pillbox.scad) (box and lids). Renders: [enclosure/dock_exploded.png](enclosure/dock_exploded.png), [enclosure/dock_assembly.png](enclosure/dock_assembly.png).

Printing takes about 8 h 40 m per unit.

**Before you print:** measure your ESP32, OLED and perfboard. The design assumes an ESP32 DevKit of 51.5 × 28.5 mm, an OLED module of 27.5 × 28 mm and a 70 × 50 mm perfboard. If yours differ, change `esp`, `oled` and `perf` in `pillpal_dock.scad` and export the STLs again.

---

## 1. Parts for one unit

| Part | Qty |
|---|---|
| Printed `pillbox.stl` (white) | 1 |
| Printed `pillbox_lids.stl` (white, 20 lids) | 1 set |
| Printed `dock_tray.stl` (black) | 1 |
| Printed `dock_panel.stl` (black) | 1 |
| 1.75 mm PLA filament, 140 mm pieces (hinge pins) | 5 |
| ESP32-WROOM-32 DevKit | 1 |
| SSD1306 0.96" OLED, 4-pin I2C | 1 |
| WS2812B strip, 60 LEDs/m, 10 mm wide | 35 LEDs |
| 7 × 5 cm perfboard | 1 |
| LiPo cell 503450, 3.7 V, 1000 mAh | 1 |
| TP4056 charger module with protection (has OUT+ / OUT– pads) | 1 |
| MT3608 boost module (3.7 V to 5 V) | 1 |
| USB-A to USB-C cable (stays in the dock for charging) | 1 |
| USB phone charger with a USB-A port, 5 V, 1 A or more (any you already have) | 1 |
| 330 Ω resistor (strip data line) | 1 |
| 1000 µF capacitor, 10V+ (optional) | 1 |
| Female–female jumper wires (OLED) | 4 |
| Male–female jumper wires (ESP32 to perfboard) | about 5 |
| 26 AWG wire, 3 colours (5V, GND, data) | about 0.5 m each |
| 22 AWG wire, red + black | about 0.3 m each |
| M3 × 6 self-tapping screws (tray into the pill box) | 4 |
| M3 × 8 self-tapping screws (screen panel) | 4 |
| M2 × 6 self-tapping screws (perfboard) | 4 |

Tools: soldering iron, thin solder, flux pen, wire stripper, flush cutters, scissors, multimeter, heat-shrink and a heat gun, hot glue gun, small Phillips screwdriver.

---

## 2. Print the parts

FabLab settings for every part: Bambu P1S or X1E, PLA Basic, "0.20mm Standard @BBL X1C", 15% grid infill, support Normal/Tree (auto), brim auto. No part should need supports.

| File (in `enclosure/`) | Colour | Lay it | Time |
|---|---|---|---|
| `pillbox.stl` | white | open side up | 3 h 37 m |
| `pillbox_lids.stl` | white | face down (as exported) | 1 h 27 m |
| `dock_tray.stl` | black | open side up | 3 h 09 m |
| `dock_panel.stl` | black | face down (as exported) | 25 m |

The pill box must be **white**: the LEDs shine through its 0.8 mm floor.

After printing:

- Remove the brim and any strings.
- Check that the 2 small holes in each end of the pill box and the holes in the tray's 4 support columns are open. These are pilot holes for the self-tapping screws.

---

## 3. Fit the lids to the pill box

Each lid is printed with its compartment number. The lids are not all the same, so each one must go on its own compartment.

Hold the box with its front towards you. "Front" is the long side whose end channel will carry the strip's input wires (step 4); for now any long side will do, but mark it with a pen.

```
        back
   4   8  12  16  20
   3   7  11  15  19
   2   6  10  14  18
   1   5   9  13  17
        front
```

Compartment 1 is front-left. 1 to 4 run from front to back, and each row of 4 steps to the right.

For each of the 5 rows:

1. Lay the row's 4 lids in place. The rounded hinge edge goes on the right of each compartment, and the finger notch on the left.
2. Line up the lid knuckles with the fixed knuckles on the box.
3. Push a 140 mm piece of filament in from the front through the whole row of knuckles until it comes out at the back.
4. Trim both ends flush with flush cutters.
5. Open and close each lid. If one sticks, push the pin back out and clean the knuckle holes with a 2.5 mm drill bit by hand.

---

## 4. Build the LED strip

The strip sits in the 5 channels on the underside of the pill box, one channel per row. The pieces are wired in a snake: row 1 runs front to back, row 2 back to front, and so on.

### 4.1 Cut and test

1. Cut **5 pieces of 7 LEDs**. Cut only across the copper pads between two LEDs.
2. On each piece, mark the arrow end with a pen. The arrows point from **DIN** (data in) towards **DO** (data out).
3. Before soldering anything else, test one piece. Wire it to the ESP32 as in step 5.2 on a breadboard and send the test lines from step 9.

### 4.2 Fit the pieces in the channels

Turn the pill box upside down. Each row has a channel under it, and two cross channels run along the front and back edges for the joining wires.

1. Lay each piece in its row's channel with the **LEDs facing into the channel** (towards the compartments).
2. The 1st LED of each piece must be centred under the row's first compartment. Then the 3rd, 5th and 7th LEDs land under the other three compartments.
3. Point the arrows like this:

| Row (compartments) | DIN end | Arrows point to |
|---|---|---|
| 1 (1–4) | front | back |
| 2 (5–8) | back | front |
| 3 (9–12) | front | back |
| 4 (13–16) | back | front |
| 5 (17–20) | front | back |

This order must match `boxPixel()` in the sketch: compartment 1 = LED 1, compartment 5 = LED 14, compartment 20 = LED 35.

### 4.3 Solder the joins

Join each piece's DO end to the next piece's DIN end with 3 short wires (about 40 mm) of 26 AWG wire, run along the cross channels:

| Join | Along | Wires |
|---|---|---|
| Row 1 DO → row 2 DIN | back channel | 5V → 5V, GND → GND, DO → DIN |
| Row 2 DO → row 3 DIN | front channel | same |
| Row 3 DO → row 4 DIN | back channel | same |
| Row 4 DO → row 5 DIN | front channel | same |

Use the same 3 colours everywhere. Put heat-shrink over every joint.

Then solder 3 lead wires, about **150 mm** long, to row 1's DIN end: 5V, GND and DIN. They leave the box at the front-left corner and drop into the tray.

### 4.4 Fix the strip

The LEDs face into the channel, so the strip's own tape faces outwards and doesn't hold. Put a small dot of hot glue at each end of each piece and on each joint, so nothing hangs below the box's underside. The pill box must still sit flat.

---

## 5. Build the perfboard

### Cut it to size first

The tray takes a **70 × 50 mm** board. A bigger one (for example 7 × 9 cm) runs into the battery, so cut it before you solder anything.

1. Measure 50 mm along the long side and mark the row of holes nearest to it.
2. Score along that row with a utility knife, 5 or 6 times on each side.
3. Lay the scored line on a table edge and snap the board. A hacksaw works too.
4. Sand the edge smooth. Wear a mask or work by an open window: the dust is itchy.
5. The cut-off corners have no screw holes. Drill 2 mm holes 2.5 mm in from each edge to match the standoffs, or hot glue the board onto them in step 6.

![Perfboard layout](guide/img/perfboard.svg)

What the finished board looks like from the top: rails, capacitor, 330 Ω resistor and the 3-pin header for the ESP32 jumpers. Hole positions are a suggestion: what matters is what joins what.

### 5.1 Power

Solder two rails along the board: a **5V rail** and a **GND rail**, using 22 AWG wire.

| From | To |
|---|---|
| USB-C charging cable | TP4056's USB-C port (no soldering) |
| Battery red | TP4056 B+ |
| Battery black | TP4056 B– |
| TP4056 OUT+ | MT3608 VIN+ |
| TP4056 OUT– | MT3608 VIN– |
| MT3608 VOUT+ | 5V rail |
| MT3608 VOUT– | GND rail |
| 5V rail | ESP32 **VIN** (5V) pin, by jumper wire |
| GND rail | ESP32 **GND** pin, by jumper wire |
| 5V rail | strip lead 5V |
| GND rail | strip lead GND |
| 1000 µF capacitor (optional) | across 5V and GND, next to the strip leads. The stripe (– leg) goes to GND. Add it if the ESP32 restarts or the strip flickers in step 9. |

The battery can't feed the ESP32 directly: its 3.0–4.2 V is too low for the ESP32's 5V pin, and it resets during Bluetooth. The MT3608 raises it to 5 V.

**Before you connect VOUT to the rails:**

1. Measure the battery: it must read 3.0–4.2 V, and the red wire must be +. Some cells come with the plug wired the other way round.
2. Wire the battery, TP4056 and MT3608 but leave VOUT unconnected. Turn the MT3608's small brass screw until VOUT reads **5.0 V**. New modules are often set far higher, which would destroy the ESP32 and the strip.
3. Then solder VOUT+ and VOUT– to the rails.

### 5.2 Signals

| ESP32 pin | Through | To |
|---|---|---|
| GPIO 27 | 330 Ω resistor | strip lead DIN |

Optional: if the strip flickers in step 9, add a 74AHCT125 level shifter between GPIO 27 and the 330 Ω resistor. See [PARTS_LIST.md](PARTS_LIST.md).

### 5.3 Check before power

With the multimeter on continuity, check that 5V and GND are **not** connected. Fix any short before going on.

---

## 6. Fit the electronics into the tray

1. **Charging cable:** feed the USB-A end of a USB-A to USB-C cable out through the 8 mm hole in the back wall from inside (only the cable fits, not the plug), and plug the USB-C end into the TP4056. Put a blob of hot glue or a cable tie on the cable inside so a pull from outside can't tear the TP4056 off.
2. **Battery and modules:** lay the battery flat on the floor behind the perfboard, to the right of the ESP32. Put the TP4056 to its right and the MT3608 behind it. Fix all three with double-sided tape. Keep the TP4056 off the battery: it gets warm while charging.
3. **Perfboard:** sit it on the 4 standoffs on the tray floor (right-hand side) and fix it with 4 × M2 × 6 screws, or hot glue it onto the standoffs if you didn't drill new holes after cutting.
4. **ESP32:** the board sits with its **header pins pointing down**, on two ledges, with 15 mm of room underneath. Push all its jumper wires onto the pins **first** (VIN, GND, GPIO 27 and the 4 OLED wires from step 7), then lower it into the cradle on the left. The USB end goes against the left wall, lined up with the USB opening. The antenna end goes against the stop.

Plug a USB cable in from outside to check it reaches the ESP32.

---

## 7. Fit the OLED into the panel

The panel has a raised frame on its back that holds the OLED.

1. Peel any film off the OLED glass.
2. Push the OLED into the frame from the back, glass towards the window. Turn it so the whole lit area shows through the window (the window sits 2 mm off centre, away from the module's pin header). Fix the edges with a little hot glue, keeping glue off the glass.
3. Connect the OLED with 4 female–female jumpers. Go by the labels printed on the module: the pin order differs between makers, and some put VCC first.

| OLED pin | ESP32 |
|---|---|
| GND | GND |
| VCC | 3V3 |
| SCL | GPIO 22 |
| SDA | GPIO 21 |

The firmware is set for this 4-pin module (`#define OLED_I2C 1`). For a 7-pin SPI module, set it to 0 and wire it as in the comment at the top of the sketch.

Run the OLED wires through the two openings in the rib under the pill box's front edge, into the main space of the tray.

The 5.2 mm hole beside the screen was for a status LED, which this build leaves out. Leave it open or cover it with tape from the back.

---

## 8. Upload the firmware

1. Open `FINAL_workshop_code_DSUTD.ino` in the Arduino IDE. Check that `#define LED_MODE 3` is set.
2. Plug the USB cable into the ESP32 and upload. The battery can stay connected.

---

## 9. Test before closing

With the panel and pill box still off, so you can reach everything:

1. Keep USB plugged in, open the Serial Monitor at 115200 baud with "Newline" line ending, and send:

   ```
   {"now":1796025590,"slots":[{"time":"morning","at":"08:00","blue":1},{"time":"night","at":"22:00","red":1}]}
   ```

   The OLED should show the clock and the next dose. Compartment 2 (box 1) should flash at once, and compartment 1 (box 0) at 08:00, 10 seconds later.

2. Send `{"taken":true}`. The lights should go off.
3. Unplug USB and check the unit keeps running from the battery. Then connect from the phone app.
4. Plug the charging cable into the charger (step 11). The TP4056's red light should come on.

If the wrong compartment lights, a piece is the wrong way round or in the wrong row: check step 4.2. If the LEDs flicker or show random colours, add the level shifter (step 5.2).

---

## 10. Close the dock

1. **Panel:** lay it on the sloped front ledge, OLED window lower left, and screw it to the 4 columns with 4 × M3 × 8 screws.
2. **Pill box:** feed the strip leads down into the tray and lower the pill box onto the inner ledge, compartment 1 at front-left, so the front edge sits above the panel. No wire should get pinched under it.
3. Screw the tray's side walls into the pill box ends with 4 × **M3 × 6** screws (2 per side). Don't use M3 × 8 here: they bottom out in the holes.

To open it later: take out the 4 side screws and lift the pill box off.

---

## 11. Charge the battery

The dock runs from its own battery. To charge it, plug the cable coming out of the back wall into the **USB-A port** of a 5 V phone charger, 1 A or more. The dock keeps running while it charges.

Use a **USB-A to USB-C** cable, not USB-C to USB-C: many TP4056 boards leave out the parts a USB-C charger needs to see, so with a C-to-C cable it never charges.

1. A full charge from empty takes about 1.5 to 2 hours. With the dock open, the TP4056's light is red while charging and blue or green when full.
2. On the battery alone the dock runs about **5 to 10 hours**. That is an estimate for 0.3 to 0.6 W at about 85% boost efficiency; the dock's real draw is not measured yet.
3. Time it once: charge it full, unplug it and note when it goes off. Use that time, not the estimate.

So keep it plugged in at home, and the battery covers moving it and power cuts. Charge it every night if you run it on the battery during the day. When the battery runs flat, the protection on the TP4056 cuts the power and the dock forgets the time until the phone app connects again.

---

## Quick checks

| Problem | Check |
|---|---|
| Nothing lights, OLED blank | Battery charged (plug in the charger); measure 5.0 V between the rails, else set the MT3608 again (step 5.1) |
| OLED blank, strip works | The 4 OLED wires: SDA and SCL not swapped, VCC on 3V3 not 5V. If the Serial Monitor says "OLED not found", try `#define OLED_ADDR 0x3D` |
| Only the first few LEDs light | A broken join between rows (step 4.3) |
| Wrong compartment lights | Piece direction or row order (step 4.2) |
| Lid stiff | Knuckle holes: clean with a 2.5 mm drill bit by hand |
| Goes off after a few hours | Battery flat: plug in the charger (step 11) |
| TP4056 light stays off when charging | Use a USB-A to USB-C cable from the charger's USB-A port (step 11) |
| Restarts when lights come on | Battery nearly flat, or MT3608 set below 5 V |
| Pill box rocks on the tray | Glue or wires sticking out below the pill box's underside |
