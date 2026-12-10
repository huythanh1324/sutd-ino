// Pill box electronics enclosure (ESP32 + OLED + DC jack + perfboard)
// Export: openscad -D 'part="base"' -o base.stl pill_enclosure.scad   (same with "lid")
// part = "assembly" shows both with ghost (%) parts so you can check clearances in preview (F5).
// All module sizes below are typical values: MEASURE YOUR BOARDS and edit before printing.
// FabLab print settings (2026 SOT 3DP rules): Bambu P1S / X1E, Bambu PLA Basic, "0.20mm Standard @BBL X1C",
// 0.4 nozzle, 15% grid infill, support Normal/Tree (auto) (nothing here overhangs, so it should add none), brim auto.
// Base prints opening up; lid prints face down (part="lid" already flips it). Not waterproof.

part = "assembly";   // "base" | "lid" | "assembly"

// --- Box ---
L = 130;  W = 85;  H = 40;   // inner size (mm)
wall = 2;  floor_t = 2;  lid_t = 2;  r_out = 4;
clr = 0.6;                   // fit clearance around boards (total, 0.3 per side: FDM pockets print undersize)

// --- Lid screws: 4 corner posts, M3 self-tapping (or M3 x 10 pan head into the pilot holes) ---
post_d = 7;  pilot_d = 2.5;  screw_d = 3.4;
lip_h = 4;  lip_w = 1.2;  lip_clr = 0.3;

// --- ESP32 DevKit (30-pin ~51.5 x 28.3; 38-pin ~55 x 28) ---
esp = [51.5, 28.5];  pcb_t = 1.6;
esp_z = 18;          // board height above floor: room for header pins + female jumpers underneath
esp_pos = [0, W - post_d - esp[1] - 1];   // USB end against the left wall
usb_hole = [12, 8];  // micro-USB plug overmould

// --- Perfboard (V1: 70 x 50, V2: 90 x 70), M2 holes near corners ---
perf = [70, 50];  perf_hole_inset = 2.5;  perf_standoff_h = 5;
perf_pos = [L - perf[0] - 4, post_d + 1];

// --- Panel parts ---
dc_hole_d = 8;      // 5.5x2.1 panel jack with M8 thread; DC-099 style needs 11
dc_pos = [100, 18]; // back wall: x, z
strip_hole_d = 7;  strip_pos = [70, 25];  // right wall: y, z  (LED strip cable exit, above the strap)

// --- Strap loops: pill box sits against the right wall. A velcro strap / zip ties run through
// the front and back loops and around the pill box's sides (below its lids), pulling the two together.
strap_w = 13;  strap_gap = 3;   // fits 12 mm velcro or zip ties up to ~2.5 mm thick
loop_t = 2.5;  loop_len = 10;
led_hole_d = 5.2;  led_pos = [20, 44];    // lid: 5 mm status LED

// --- On the lid (positions = lower-left corner of the PCB, inner XY coords) ---
oled = [27.5, 28];  oled_pos = [8, 8];
oled_win = [23.5, 12.5];  oled_win_off = [0, 2];  // visible area offset from PCB centre
rib = 1.5;  rib_h = 3;

$fn = 48;
eps = 0.01;

// self-check: parts must stay inside the box and off each other
assert(esp_pos.x + esp[0] + 2 < perf_pos.x, "ESP32 overlaps perfboard");
assert(perf_pos.x + perf[0] <= L && perf_pos.y + perf[1] <= W, "perfboard outside box");
assert(esp_pos.y + esp[1] <= W - post_d, "ESP32 hits a corner post");
assert(esp_z + pcb_t + 6 < H - lip_h, "box too short for ESP32");
assert(strip_pos.y - strip_hole_d / 2 > strap_w + loop_t, "strip cable hole sits under the strap");
// FabLab rules: 250 mm build limit, walls / top / bottom >= 0.8 mm (2 lines), clearance on mating parts
min_t = 0.8;
assert(L + 2 * wall <= 250 && W + 2 * (wall + strap_gap + loop_t) <= 250 && H + floor_t <= 250, "over the 250 mm build limit");
assert(min([wall, floor_t, lid_t, lip_w, rib, loop_t, (5 - 1.8) / 2,
            (post_d - pilot_d) / 2, r_out - norm([pc - r_out + wall, pc - r_out + wall]) - screw_d / 2]) >= min_t,
       "a wall is thinner than 0.8 mm");
assert(clr / 2 >= 0.3 && lip_clr >= 0.3, "mating parts need >= 0.3 mm clearance per side");

module rbox(s, r) {
  r = max(r, 0.5);
  hull() for (x = [r, s[0] - r], y = [r, s[1] - r]) translate([x, y, 0]) cylinder(r = r, h = s[2]);
}
pc = post_d / 2 - 1;   // posts sink 1 mm into the walls (tangent cylinders make non-manifold STLs)
module post_xy() { for (x = [pc, L - pc], y = [pc, W - pc]) translate([x, y]) children(); }

module esp_cradle() {
  e = esp + [clr, clr];  y0 = esp_pos.y;  top = esp_z + pcb_t + 2;
  for (end = [[0, false], [e[0] - 3, true]]) translate([esp_pos.x + end[0], 0, 0]) {
    translate([0, y0 - 2, 0]) cube([3, e[1] + 4, esp_z]);                     // ledge under the board end
    for (y = [y0 - 2, y0 + e[1]]) translate([0, y, 0]) cube([3, 2, top]);     // side lips
    if (end[1]) translate([3, y0 - 2, 0]) cube([2, e[1] + 4, top]);           // stop at the antenna end
  }
}

module strap_loops() {   // belt loops on the front and back walls, next to the right end
  x0 = L + wall - r_out - 1 - loop_len;  z0 = -floor_t;  h = strap_w + 2 * loop_t;
  for (side = [[-wall, -1], [W + wall, 1]]) translate([x0, side[0], z0]) mirror([0, side[1] < 0 ? 1 : 0, 0])
    difference() {
      translate([0, -1, 0]) cube([loop_len, 1 + strap_gap + loop_t, h]);    // 1 mm into the wall
      translate([-1, 0, loop_t]) cube([loop_len + 2, strap_gap, strap_w]);
    }
}

module base() {
  difference() {
    union() {
      difference() {
        translate([-wall, -wall, -floor_t]) rbox([L + 2 * wall, W + 2 * wall, H + floor_t], r_out);
        rbox([L, W, H + 1], r_out - wall);
      }
      post_xy() cylinder(d = post_d, h = H);
      esp_cradle();
      strap_loops();
      for (x = [perf_hole_inset, perf[0] - perf_hole_inset], y = [perf_hole_inset, perf[1] - perf_hole_inset])
        translate([perf_pos.x + x, perf_pos.y + y, 0]) cylinder(d = 5, h = perf_standoff_h);
    }
    post_xy() translate([0, 0, H - 12]) cylinder(d = pilot_d, h = 13);
    for (x = [perf_hole_inset, perf[0] - perf_hole_inset], y = [perf_hole_inset, perf[1] - perf_hole_inset])
      translate([perf_pos.x + x, perf_pos.y + y, 1]) cylinder(d = 1.8, h = perf_standoff_h);
    // USB (left wall), centred on the connector sitting on top of the PCB
    translate([-wall - 1, esp_pos.y + esp[1] / 2, esp_z + pcb_t + 1.5])
      rotate([0, 90, 0]) hull() for (d = [-1, 1]) translate([0, d * (usb_hole[0] - usb_hole[1]) / 2, 0])
        cylinder(d = usb_hole[1], h = wall + 2);
    translate([dc_pos.x, W - 1, dc_pos.y]) rotate([-90, 0, 0]) cylinder(d = dc_hole_d, h = wall + 2);
    translate([L - 1, strip_pos.x, strip_pos.y]) rotate([0, 90, 0]) cylinder(d = strip_hole_d, h = wall + 2);
  }
}

module lid() {   // modelled in place: z = 0 is the face resting on the walls
  difference() {
    union() {
      translate([-wall, -wall, 0]) rbox([L + 2 * wall, W + 2 * wall, lid_t], r_out);
      difference() {   // locating lip inside the walls
        translate([lip_clr, lip_clr, -lip_h]) rbox([L - 2 * lip_clr, W - 2 * lip_clr, lip_h + eps], r_out - wall);
        translate([lip_clr + lip_w, lip_clr + lip_w, -lip_h - 1]) cube([L - 2 * (lip_clr + lip_w), W - 2 * (lip_clr + lip_w), lip_h + 2]);
        post_xy() translate([0, 0, -lip_h - 1]) cylinder(d = post_d + 1, h = lip_h + 2);
      }
      translate([oled_pos.x - clr / 2 - rib, oled_pos.y - clr / 2 - rib, -rib_h]) difference() {   // rib frame that holds the OLED (hot glue in)
        cube([oled[0] + clr + 2 * rib, oled[1] + clr + 2 * rib, rib_h + eps]);
        translate([rib, rib, -1]) cube([oled[0] + clr, oled[1] + clr, rib_h + 2]);
      }
    }
    post_xy() translate([0, 0, -1]) cylinder(d = screw_d, h = lid_t + 2);
    translate([oled_pos.x + (oled[0] - oled_win[0]) / 2 + oled_win_off.x,
               oled_pos.y + (oled[1] - oled_win[1]) / 2 + oled_win_off.y, -1]) cube([oled_win[0], oled_win[1], lid_t + 2]);
    translate([led_pos.x, led_pos.y, -1]) cylinder(d = led_hole_d, h = lid_t + 2);
  }
}

module ghosts() {
  %translate([esp_pos.x, esp_pos.y, esp_z]) cube([esp[0], esp[1], pcb_t + 3]);
  %translate([perf_pos.x, perf_pos.y, perf_standoff_h]) cube([perf[0], perf[1], 20]);   // 20 mm: upright TO-220
  %translate([oled_pos.x, oled_pos.y, H - 10]) cube([oled[0], oled[1], 10]);
}

if (part == "base") base();
else if (part == "lid") translate([0, W, lid_t]) rotate([180, 0, 0]) lid();  // print face-down
else { base(); translate([0, 0, H]) lid(); ghosts(); }
