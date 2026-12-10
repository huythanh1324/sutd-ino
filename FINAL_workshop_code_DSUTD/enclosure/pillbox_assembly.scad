// PillPal full product view: electronics enclosure + 28-compartment pill box strapped to its right wall,
// with the due compartments lit green. For looking at, not printing (print parts from pill_enclosure.scad).
// Render: openscad -o pillbox_assembly.png --imgsize=1600,1000 --viewall --autocenter pillbox_assembly.scad
// Web viewer parts: openscad -D 'part="strap"' -o strap.stl pillbox_assembly.scad  (see ../viewer/export_parts.ps1)

part = "all";   // "all", or one part name below (one colour each, for the web viewer)
module show(n, c) if (part == "all" || part == n) color(c) children();

use <pill_enclosure.scad>

// shortcut: copies of pill_enclosure.scad's sizes (use<> doesn't share variables); keep in sync if it changes
L = 130;  W = 85;  H = 40;  wall = 2;  lid_t = 2;  r_out = 4;
oled = [27.5, 28];  oled_pos = [8, 8];  oled_win = [23.5, 12.5];  oled_win_off = [0, 2];
led_pos = [20, 44];
esp_y = W - 7 - 28.5 - 1;   // ESP32 board y, from esp_pos there
loop_x = L + wall - r_out - 1 - 10;                  // strap loops start here

// --- Pill box: compartments numbered 1..28, 4 per row, rows running away from the enclosure ---
lit = [10, 15];                // compartments due now (as in the strip test)
rows = 7;  cols = 4;
cell = [26, 22];  t = 1.6;  box_h = 24;
pb = [rows * cell.x + t, cols * cell.y + t];
pb_x0 = L + wall + 1;
pb_y0 = (W - pb.y) / 2;

WHITE = [0.96, 0.96, 0.95];
FROST = [0.9, 0.94, 1, 0.45];
GREEN = [0.2, 1, 0.35];

$fn = 40;

module pillbox() {
  show("pillbox", WHITE) difference() {
    cube([pb.x, pb.y, box_h]);
    for (r = [0 : rows - 1], c = [0 : cols - 1])
      translate([r * cell.x + t, c * cell.y + t, t]) cube([cell.x - t, cell.y - t, box_h]);
  }
  for (r = [0 : rows - 1], c = [0 : cols - 1]) {
    n = r * cols + c + 1;
    on = len(search(n, lit)) > 0;
    translate([r * cell.x + t, c * cell.y + t, 0]) {
      if (on && part == "all") color(GREEN) translate([2, 2, t]) cube([cell.x - t - 4, cell.y - t - 4, 0.6]);  // LED glow
      // a few tablets in every compartment
      for (i = [0 : n % 3]) show(i % 2 ? "tabs_orange" : "tabs_white", i % 2 ? [1, 0.6, 0.2] : [1, 1, 1])
        translate([6 + i * 6, 6 + (i % 2) * 7, t + 0.6]) cylinder(d = 5, h = 2.5);
      // flip lid, tinted green when lit
      if (part == "all") color(on ? [0.45, 1, 0.55, 0.75] : FROST) translate([0.3, 0.3, box_h - t])
        cube([cell.x - t - 0.6, cell.y - t - 0.6, 1.6]);
    }
  }
}

module strap() {   // velcro strap: through the enclosure's front and back loops, around the pill box
  far = pb_x0 + pb.x + 1.5;  z0 = 0.5;  sw = 13;  y0 = -wall - 3;  y1 = W + wall + 3;
  show("strap", [0.15, 0.15, 0.18]) {
    translate([loop_x, y0 - 1.5, z0]) cube([far - loop_x, 1.5, sw]);
    translate([loop_x, y1, z0]) cube([far - loop_x, 1.5, sw]);
    translate([far - 1.5, y0 - 1.5, z0]) cube([1.5, y1 - y0 + 3, sw]);
  }
}

module panel_parts() {   // what shows through the lid
  win = oled_pos + (oled - oled_win) / 2 + oled_win_off;
  show("oled", [0.05, 0.05, 0.08]) translate([oled_pos.x, oled_pos.y, H - 1.2]) cube([oled[0], oled[1], 1.2]);
  show("screen", [0.45, 0.75, 1]) translate([win.x + 1, win.y + 1, H - 0.2]) cube([oled_win[0] - 2, oled_win[1] - 2, 0.2]);
  show("led", [1, 0.15, 0.1]) translate([led_pos.x, led_pos.y, H]) { cylinder(d = 5, h = lid_t + 2); translate([0, 0, lid_t + 2]) sphere(d = 5); }
}

module inside() {   // boards under the lid (typical sizes, as in pill_enclosure.scad's ghosts)
  esp = [51.5, 28.5];  perf = [70, 50];
  show("esp", [0.1, 0.25, 0.45]) translate([0, esp_y, 18]) {
    cube([esp[0], esp[1], 1.6]);
    translate([14, 6, 1.6]) cube([18, 16, 3]);   // WROOM module can
  }
  // shortcut: generic flat LiPo pack (50 x 34 x 10 mm) on the floor, swap in the real battery's size once chosen
  show("battery", [0.72, 0.75, 0.8]) translate([3, 10, 2]) cube([50, 34, 10]);
  show("perf", [0.2, 0.5, 0.25]) translate([L - perf[0] - 4, 8, 5]) {
    cube([perf[0], perf[1], 1.6]);
    for (i = [0 : 2]) translate([10 + i * 20, 15, 1.6]) cube([8, 5, 12]);   // regulator / MOSFETs
  }
}

show("base", WHITE) base();
show("lid", WHITE) translate([0, 0, H]) lid();
panel_parts();
if (part != "all") inside();
translate([pb_x0, pb_y0, 0]) pillbox();
strap();
