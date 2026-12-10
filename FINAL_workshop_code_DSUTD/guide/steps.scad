// Pictures for the assembly guide (index.html). Not for printing.
// Render all: sh render_steps.sh   (one PNG per step into img/)
include <../enclosure/pillpal_dock.scad>   // brings in pillbox.scad too; run with -D 'part="none"' so neither draws itself

step = "lids";   // "lids" | "strip" | "tray" | "panel" | "close" | "power"

WHITE = [0.95, 0.94, 0.91];  BLACK = [0.17, 0.17, 0.19];  PIN = [1, 0.83, 0];
PCB = [0.1, 0.3, 0.55];  PERF = [0.2, 0.55, 0.3];  STRIP = [0.12, 0.12, 0.12];
RED = [0.85, 0.15, 0.15];  LIPO = [0.78, 0.78, 0.82];  WIRE_G = [0.1, 0.1, 0.1];  WIRE_D = [0.15, 0.6, 0.25];  METAL = [0.7, 0.7, 0.72];

module wire(pts, c, d = 1.2) color(c) for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) sphere(d = d, $fn = 8); translate(pts[i + 1]) sphere(d = d, $fn = 8); }
module screw(l, d = 3) color(METAL) { cylinder(d = d, h = l, $fn = 16); translate([0, 0, l]) cylinder(d = d * 1.9, h = 2, $fn = 24); }

// --- Step 2: lids. Row 1 done, row 2's lids lifted with its pin pulled out in front, rows 3-5 empty ---
if (step == "lids") {
  color(WHITE) box();
  for (j = [0 : cols - 1]) color(WHITE) lid(0, j);
  for (j = [0 : cols - 1]) color(WHITE) translate([0, 0, 14]) lid(1, j);
  color(PIN) translate([ax(1), -te - 70, za + 14]) rotate([-90, 0, 0]) cylinder(d = 1.75, h = 140, $fn = 12);
  color(PIN) translate([ax(0), -te, za]) rotate([-90, 0, 0]) cylinder(d = 1.75, h = Y, $fn = 12);
}

// --- Step 3: strip in the underside channels (seen from below), joins in the end channels, leads out at front-left ---
module strip_piece(k) {   // LEDs face into the channel, so from below you see the strip's back
  y0 = p / 2 - led_pitch / 2;  len = 7 * led_pitch;  xc = x0(k) + ci / 2;  up = k % 2 == 0;
  color(STRIP) translate([xc - 5, y0, ch_d - 0.6]) cube([10, len, 0.4]);
  for (i = [0 : 2]) color(PIN) translate([xc, y0 + (i + 0.5) * len / 3, ch_d - 0.8])   // arrows show data direction
    rotate([0, 0, up ? 0 : 180]) linear_extrude(0.2) polygon([[-3, -2.5], [3, -2.5], [0, 3]]);
}
if (step == "strip") {
  color(WHITE) box();
  for (k = [0 : rows - 1]) strip_piece(k);
  for (k = [0 : rows - 2]) {
    back = k % 2 == 0;  yE = back ? p / 2 + 6.5 * led_pitch : p / 2 - led_pitch / 2;  yC = back ? cols * p - wire_w / 2 : wire_w / 2;
    for (w = [[-3, RED], [0, WIRE_D], [3, WIRE_G]])
      wire([[x0(k) + ci / 2 + w[0], yE, 1.5], [x0(k) + ci / 2 + w[0], yC, 1.5], [x0(k + 1) + ci / 2 + w[0], yC, 1.5], [x0(k + 1) + ci / 2 + w[0], yE, 1.5]], w[1]);
  }
  for (w = [[-3, RED], [0, WIRE_D], [3, WIRE_G]])
    wire([[x0(0) + ci / 2 + w[0], p / 2 - led_pitch / 2, 1.5], [x0(0) + ci / 2 + w[0], wire_w / 2, 1.5], [-6, wire_w / 2 + w[0] / 2, 1.5], [-20, wire_w / 2 + w[0] / 2, -25]], w[1]);
}

// --- Step 5: electronics in the tray (pill box and panel off) ---
module esp32() {
  color(PCB) cube([esp.x, esp.y, pcb_t]);
  color(METAL) translate([esp.x - 18, 4, pcb_t]) cube([17, esp.y - 8, 3]);                 // module can
  color(BLACK) translate([-1, esp.y / 2 - 4.5, pcb_t]) cube([7, 9, 3.2]);                   // USB socket
  for (y = [1.3, esp.y - 1.3], x = [3 : 2.54 : esp.x - 3]) color(BLACK) translate([x, y, -8.5]) cylinder(d = 0.8, h = 8.5, $fn = 6);
}
module perfboard() {
  color(PERF) cube([perf.x, perf.y, 1.6]);
  color(RED) translate([6, 6, 1.6]) cube([perf.x - 12, 1.5, 1]);                            // 5V rail
  color(WIRE_G) translate([6, 11, 1.6]) cube([perf.x - 12, 1.5, 1]);                        // GND rail
  color(BLACK) translate([perf.x - 18, 24, 1.6]) cylinder(d = 10, h = 16, $fn = 24);        // 1000 uF
  for (y = [30, 38]) color([0.85, 0.75, 0.55]) translate([12, y, 3]) rotate([0, 90, 0]) cylinder(d = 2.4, h = 7, $fn = 12);   // resistors
}
if (step == "tray") {
  color(BLACK) tray();
  translate([esp_pos.x + clr / 2, esp_pos.y + clr / 2, esp_z]) esp32();
  translate([perf_pos.x, perf_pos.y, -hin + perf_h]) perfboard();
  for (x = [perf_inset, perf.x - perf_inset], y = [perf_inset, perf.y - perf_inset])
    translate([perf_pos.x + x, perf_pos.y + y, -hin + perf_h + 1.6]) color(METAL) cylinder(d = 3.6, h = 1.2, $fn = 16);   // M2 screw heads
  // battery power: LiPo flat behind the perfboard, TP4056 charger beside it, MT3608 boost behind it (all taped to the floor)
  bat = [perf_pos.x + 4, perf_pos.y + perf.y + 6, -hin];  tp = [bat.x + 52, bat.y, -hin];  mt = [bat.x, bat.y + 40, -hin];
  color(LIPO) translate(bat) cube([50, 34, 5]);
  color(PCB) translate(tp) cube([17, 26, 1.6]);   color(METAL) translate([tp.x + 4, tp.y + 22, -hin + 1.6]) cube([9, 6, 3]);   // TP4056, USB-C socket facing the back wall
  color(PCB) translate(mt) cube([37, 17, 1.6]);   color(BLACK) translate([mt.x + 14, mt.y + 4, -hin + 1.6]) cube([8, 8, 4]);   // MT3608 + its coil
  wire([[bat.x + 50, bat.y + 4, -hin + 3], [tp.x + 3, tp.y + 3, -hin + 3]], RED);                                               // battery to B+/B-
  wire([[tp.x + 8.5, tp.y + 28, -hin + 3], [tp.x + 8.5, tp.y + 36, -hin + 3], [dc_x, ybi - 4, dc_z], [dc_x, ybo + 12, dc_z]], BLACK, 3.5);   // charging cable out through the back-wall hole
  wire([[tp.x + 12, tp.y + 3, -hin + 3], [mt.x + 37, mt.y + 8, -hin + 3]], RED);                                                // TP4056 OUT to MT3608 IN
  wire([[mt.x, mt.y + 8, -hin + 3], [perf_pos.x + 30, perf_pos.y + perf.y - 2, -hin + perf_h + 3]], RED);                       // MT3608 OUT to the 5V rail
}

// --- Step 6: back of the screen panel with the OLED in its frame (status LED hole left empty) ---
if (step == "panel") {
  color(BLACK) panel();
  translate([oled_at.x, oled_at.y, -1.6]) { color(BLACK) cube([oled.x, oled.y, 1.6]); color(PCB) translate([0, 0, -1.2]) cube([oled.x, oled.y, 1.2]); }
  for (i = [0 : 3]) wire([[oled_at.x + 6 + i * 2.54, oled_at.y + oled.y - 2, -3], [oled_at.x + 6 + i * 2.54, oled_at.y + oled.y + 14, -12]], [RED, WIRE_G, PIN, WIRE_D][i]);
}

// --- Step 9: closing, exploded, with the screws ---
if (step == "close") {
  e = [0, -25, 45];  lift = 60;
  color(BLACK) tray();
  translate(e) { color(BLACK) on_slope() panel(); for (c = cols_xy) on_slope() translate([c.x, v_of(c.y), pt + 6]) screw(8); }
  translate([0, 0, lift]) { color(WHITE) { box(); for (k = [0 : rows - 1], j = [0 : cols - 1]) lid(k, j); } }
  for (y = mount_y) {
    translate([xo0 - 8, y, mount_z]) rotate([0, -90, 0]) screw(6);   // tip towards the wall, head outside
    translate([xo1 + 8, y, mount_z]) rotate([0, 90, 0]) screw(6);
  }
}

// --- Step 10: charging: a USB phone charger behind the dock, cable into the DC jack on the back wall ---
BANK = [0.32, 0.34, 0.38];
if (step == "power") {
  z0 = -hin - tf;  bank = [34, 30, 34];  bp = [70, ybo + 40, z0];   // the charger
  color(BLACK) tray();
  color(BLACK) on_slope() panel();
  color(WHITE) { box(); for (k = [0 : rows - 1], j = [0 : cols - 1]) lid(k, j); }
  color(BANK) translate(bp) hull() for (x = [6, bank.x - 6], y = [6, bank.y - 6]) translate([x, y, 0]) cylinder(r = 6, h = bank.z);
  color(BLACK) translate([bp.x + bank.x - 0.5, bp.y + bank.y / 2 - 6, z0 + bank.z / 2 - 3]) cube([1, 12, 5]);   // USB port
  wire([[bp.x + bank.x + 6, bp.y + bank.y / 2, z0 + bank.z / 2], [bp.x + bank.x + 22, bp.y + bank.y / 2, z0 + 4],
        [dc_x + 20, ybo + 40, z0 + 3], [dc_x, ybo + 34, dc_z], [dc_x, ybo - 2, dc_z]], BLACK, 3.5);
  color(BLACK) translate([bp.x + bank.x, bp.y + bank.y / 2, z0 + bank.z / 2]) rotate([0, 90, 0]) cube([7, 11, 12], center = false);   // USB plug
}
