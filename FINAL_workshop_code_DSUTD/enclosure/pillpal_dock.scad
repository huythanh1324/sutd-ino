// PillPal dock: the 20-compartment pill box (pillbox.scad) sits on a tray that holds the electronics,
// with a sloped screen panel in front. One unit, no strap, no outside cable: the strip wires drop
// from the pill box's underside channels straight into the tray.
//
// Prints (FabLab 2026 rules: Bambu P1S / X1E, PLA Basic, "0.20mm Standard @BBL X1C", 15% grid infill,
// support Normal/Tree (auto) - nothing here should need any, brim auto):
//   tray   black, open side up      openscad -D 'part="tray"'  -o dock_tray.stl  pillpal_dock.scad
//   panel  black, face down          openscad -D 'part="panel"' -o dock_panel.stl pillpal_dock.scad
//   box    white, open side up       openscad -D 'part="box"'   -o pillbox.stl    pillbox.scad
//   lids   white, face down          openscad -D 'part="lids"'  -o pillbox_lids.stl pillbox.scad
// Hardware: 4 M3 x 6 self-tapping screws (tray sides into the pill box ends; x 8 would bottom out), 4 M3 x 8 self-tapping (panel corners),
// 2 M2 x 6 per perfboard standoff, 5 x 140 mm of 1.75 mm filament for the hinge pins.
// Board sizes are typical values: MEASURE YOUR BOARDS and edit before printing.

include <pillbox.scad>   // the pill box and its numbers (X, Y, rows, ...); part names below don't collide with its own

part = "assembly";   // "tray" | "panel" | "assembly" | "exploded"

// --- Tray: hugs the pill box, which rests on an inner lip at z = 0 ---
g = 0.3;  w = 1.6;  tf = 2;  lip = 3;   // gap round the pill box, wall, floor, lip width
hin = 30;                               // inside depth under the pill box
hug = 12;                               // walls rise this far up the pill box's sides
YB = cols * p + te;                     // pill box back face (front face is y = -te)
xi0 = -g;  xi1 = X + g;  xo0 = xi0 - w;  xo1 = xi1 + w;
yS = -te - g;  ybi = YB + g;  ybo = ybi + w;
// --- Screen ledge: slope from zf at the front wall up to zb where it meets the pill box ---
led_d = 44;  zf = -12;  zb = 6;
yo0 = yS - led_d;  yi0 = yo0 + w;
a = atan2(zb - zf, led_d);              // slope angle
function zs(y) = zf + (y - yo0) * tan(a);
pt = 2;                                  // panel thickness
plen = (led_d - 1) / cos(a);             // panel length along the slope (stops 1 mm short of the pill box)
// --- Panel parts (x across, v up the slope from the front edge) ---
oled = [27.5, 28];  oled_at = [22, 11];  oled_win = [23.5, 12.5];  oled_win_off = [0, 2];  rib = 1.5;  rib_h = 3;
led_hole = 5.2;  led_at = [66, 25];
clr = 0.6;
col_d = 8;  pilot = 2.5;  screw = 3.4;
cols_xy = [for (x = [xi0 + 3.5, xi1 - 3.5], y = [yi0 + 3.5, yS - 5]) [x, y]];
function v_of(y) = (y - yo0) / cos(a);
// --- Inside the tray (z = 0 is where the pill box sits; floor at -hin) ---
esp = [51.5, 28.5];  pcb_t = 1.6;  esp_z = -15;   // board bottom: 15 mm above the floor for header pins + jumpers
esp_pos = [xi0 + lip, 62];                        // USB end against the left wall
usb_hole = [12, 8];
perf = [70, 50];  perf_pos = [74, 12];  perf_inset = 2.5;  perf_h = 5;
dc_hole_d = 8;  dc_x = 125;  dc_z = -18;          // back wall

$fn = 48;

// FabLab rules: 250 mm build limit, walls >= 0.8 mm, >= 0.3 mm clearance on mating parts
assert(xo1 - xo0 <= 250 && ybo - yo0 <= 250 && hin + tf + hug <= 250, "over the 250 mm build limit");
assert(min([w, tf, pt, rib, lip, (col_d - pilot) / 2, (5 - 1.8) / 2]) >= 0.8, "a wall is thinner than 0.8 mm");
assert(g >= 0.3 && clr / 2 >= 0.3, "mating parts need >= 0.3 mm clearance");
assert(esp_pos.x + esp[0] + 3 < perf_pos.x && perf_pos.x + perf[0] <= xi1 - lip, "boards overlap or leave the tray");
assert(esp_z + pcb_t + 6 < 0 && perf_h + 20 < hin, "tray too shallow for the boards");
assert(v_of(yi0) < oled_at.y - rib && oled_at.y + oled.y + rib < v_of(yS - 3) && oled_at.x - rib > cols_xy[0].x + col_d / 2,
       "OLED hits the front wall, the rib under the pill box or a panel support");

module xprism(pts, x0, x1) translate([x0, 0, 0]) rotate([90, 0, 90]) linear_extrude(x1 - x0) polygon(pts);   // (y, z) polygon along x

module above_slope() xprism([[yo0 - 1, zs(yo0 - 1)], [yS, zs(yS)], [yS, 99], [yo0 - 1, 99]], xo0 - 1, xo1 + 1);

module on_slope() translate([0, yo0, zf]) rotate([a, 0, 0]) children();   // panel space -> tray space

module tray() difference() {
  union() {
    difference() {
      union() {
        translate([xo0, yS, -hin - tf]) cube([xo1 - xo0, ybo - yS, hin + tf + hug]);
        xprism([[yo0, -hin - tf], [yS, -hin - tf], [yS, zb], [yo0, zf]], xo0, xo1);
      }
      translate([xi0, yS - 1, 0]) cube([xi1 - xi0, ybi - yS + 1, hug + 1]);                  // pocket for the pill box
      translate([xi0 + lip, yS - 1, -hin]) cube([xi1 - xi0 - 2 * lip, ybi - lip - yS + 1, hin + 0.01]);   // under the lip
      xprism([[yi0, -hin], [yS + 0.01, -hin], [yS + 0.01, 99], [yi0, 99]], xi0, xi1);         // ledge, open to the slope
    }
    // Rib under the pill box's front edge, with two openings for the OLED wires
    difference() {
      translate([xi0, yS - 3, -hin]) cube([xi1 - xi0, 3 + te + 1, hin]);
      for (x = [0.18, 0.62]) translate([xi0 + x * (xi1 - xi0), yS - 4, -hin - 1]) cube([30, 6 + te + 1, 21]);
    }
    for (c = cols_xy) translate([c.x, c.y, -hin - 1]) cylinder(d = col_d, h = 60);            // panel supports (cut to the slope below)
    esp_cradle();
    for (x = [perf_inset, perf.x - perf_inset], y = [perf_inset, perf.y - perf_inset])
      translate([perf_pos.x + x, perf_pos.y + y, -hin - 0.01]) cylinder(d = 5, h = perf_h);
  }
  above_slope();
  for (c = cols_xy) on_slope() translate([c.x, v_of(c.y), -10]) cylinder(d = pilot, h = 11);
  for (x = [perf_inset, perf.x - perf_inset], y = [perf_inset, perf.y - perf_inset])
    translate([perf_pos.x + x, perf_pos.y + y, -hin + 1]) cylinder(d = 1.8, h = perf_h);
  for (y = mount_y, x = [xo0 - 1, xi1 - 1]) translate([x, y, mount_z]) rotate([0, 90, 0]) cylinder(d = screw, h = w + 2);   // pill box screws
  translate([xo0 - 1, esp_pos.y + esp.y / 2, esp_z + pcb_t + 1.5]) rotate([0, 90, 0])                 // USB
    hull() for (d = [-1, 1]) translate([0, d * (usb_hole.x - usb_hole.y) / 2, 0]) cylinder(d = usb_hole.y, h = w + lip + 2);
  translate([dc_x, ybi - lip - 1, dc_z]) rotate([-90, 0, 0]) cylinder(d = dc_hole_d, h = w + lip + 2);   // DC jack
}

module esp_cradle() {   // ledges under both board ends, side lips, a stop at the antenna end
  e = esp + [clr, clr];  y0 = esp_pos.y;  top = esp_z + pcb_t + 2;
  for (end = [[0, false], [e.x - 3, true]]) translate([esp_pos.x + end[0], 0, -hin - 0.01]) {
    translate([0, y0 - 2, 0]) cube([3, e.y + 4, esp_z + hin]);
    for (y = [y0 - 2, y0 + e.y]) translate([0, y, 0]) cube([3, 2, top + hin]);
    if (end[1]) translate([3, y0 - 2, 0]) cube([2, e.y + 4, top + hin]);
  }
}

module panel() difference() {   // panel space: z = 0 is the underside resting on the walls
  union() {
    translate([xo0, 0, 0]) cube([xo1 - xo0, plen, pt]);
    translate([oled_at.x - clr / 2 - rib, oled_at.y - clr / 2 - rib, -rib_h]) difference() {     // frame that holds the OLED
      cube([oled.x + clr + 2 * rib, oled.y + clr + 2 * rib, rib_h + 0.01]);
      translate([rib, rib, -1]) cube([oled.x + clr, oled.y + clr, rib_h + 2]);
    }
  }
  translate([oled_at.x + (oled.x - oled_win.x) / 2 + oled_win_off.x, oled_at.y + (oled.y - oled_win.y) / 2 + oled_win_off.y, -1])
    cube([oled_win.x, oled_win.y, pt + 2]);
  translate([led_at.x, led_at.y, -1]) cylinder(d = led_hole, h = pt + 2);
  for (c = cols_xy) translate([c.x, v_of(c.y), -1]) cylinder(d = screw, h = pt + 2);
  translate([xo1 - 12, plen / 2, pt - 0.6]) linear_extrude(1)
    text("PillPal", size = 9, halign = "right", valign = "center", font = "Liberation Sans:style=Bold");
}

if (part == "tray") tray();
else if (part == "panel") translate([0, plen, pt]) rotate([180, 0, 0]) panel();   // print face down
else if (part == "assembly" || part == "exploded") {
  e = part == "exploded" ? 1 : 0;   // exploded: pill box and panel lifted off to show inside
  color([0.17, 0.17, 0.19]) tray();
  color([0.12, 0.12, 0.14]) translate([0, -25 * e, 45 * e]) on_slope() panel();
  color([0.95, 0.94, 0.91]) translate([0, 0, 70 * e]) { box(); for (k = [0 : rows - 1], j = [0 : cols - 1]) lid(k, j); }
  // ghosts: boards and OLED glass
  %translate([esp_pos.x, esp_pos.y, esp_z]) cube([esp.x, esp.y, pcb_t + 3]);
  %translate([perf_pos.x, perf_pos.y, -hin + perf_h]) cube([perf.x, perf.y, 15]);
  %on_slope() translate([oled_at.x, oled_at.y, -4]) cube([oled.x, oled.y, 4]);
}
