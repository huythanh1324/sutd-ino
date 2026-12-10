// DRAFT concepts only (block shapes, not printable): the pill box and the electronics as one unit.
// Render: openscad -D 'concept="dock"' -D 'exploded=false' -o x.png --imgsize=1600,1000 combined_draft.scad
// "dock":    electronics tray under the pill box, screen ledge in front. Strip sealed between them, no outside cable.
// "console": sloped electronics console moulded onto the pill box's front edge, printed as one body.
use <pillbox.scad>

concept = "dock";     // "dock" | "console"
exploded = false;

X = 213.1;  Y0 = -2;  Y1 = 135.33;  za = 21.1;   // pill box outside (from pillbox.scad)
WHITE = [0.95, 0.94, 0.91];  DARK = [0.17, 0.17, 0.19];  GLASS = [0.04, 0.05, 0.07];
GLOW = [0.8, 0.92, 1];  PCB = [0.1, 0.12, 0.14];  PERF = [0.78, 0.62, 0.35];

module rblock(p0, p1, r = 4) hull() for (x = [p0.x + r, p1.x - r], y = [p0.y + r, p1.y - r])
  translate([x, y, p0.z]) cylinder(r = r, h = p1.z - p0.z, $fn = 32);

module pillbox(lift = 0) translate([0, 0, lift]) {
  color(WHITE) box();
  for (k = [0 : 6], j = [0 : 3]) color(WHITE)
    if (k == 0 && j == 0) translate([ax(0), 0, za]) rotate([0, 105, 0]) translate([-ax(0), 0, -za]) lid(0, 0);
    else lid(k, j);
  color(GLOW) translate([7.6, 1, 4.01]) cube([18, 30, 0.3]);   // compartment 1 lit from below
}

module strip_pieces() for (k = [0 : 6]) translate([6.6 + k * 29.5 + 5, 8.3, 0]) {
  color([0.1, 0.1, 0.1]) cube([10, 116.7, 0.4]);
  for (m = [0 : 6]) color(m % 2 ? [0.9, 0.9, 0.85] : [1, 0.95, 0.7]) translate([2.5, 5.8 + m * 16.67, 0.4]) cube([5, 5, 1.6]);
}

module face_items(w) {   // items on a sloped face; local x along the face, y up the slope
  color(GLASS) translate([18, 6, 0]) cube([30, 18, 0.6]);                       // OLED window
  color([0.85, 0.95, 1]) translate([22, 11, 0.7]) linear_extrude(0.1) text("Box 1", size = 6);
  color([0.15, 0.85, 0.35]) translate([60, 15, 0]) sphere(d = 5, $fn = 24);           // status LED
  color([0.55, 0.55, 0.58]) translate([w - 70, 10, 0]) linear_extrude(0.4) text("PillPal", size = 9, font = "Liberation Sans:style=Bold");
}

module esp_and_perf(z) {
  color(PCB) translate([12, 20, z]) cube([51.5, 28.5, 1.6]);
  color([0.75, 0.76, 0.78]) translate([38, 25, z + 1.6]) cube([17, 15, 3]);
  color(PERF) translate([80, 15, z - 6]) cube([70, 50, 1.6]);
  color([0.13, 0.23, 0.55]) translate([92, 27, z - 4.4]) cylinder(r = 5, h = 13, $fn = 24);
}

if (concept == "dock") {
  // Tray: same footprint as the pill box plus a front ledge for the screen.
  e = exploded ? 55 : 0;  a = atan2(14, 33);
  color(DARK) difference() {
    union() {
      rblock([-3, -5, -40], [X + 3, Y1 + 3, 0]);
      hull() {
        translate([-3, -42, -40]) cube([X + 6, 1, 22]);
        translate([-3, -9, -40]) cube([X + 6, 4, 36]);
      }
    }
    if (exploded) translate([0, -2, -36]) cube([X, Y1 + 2, 40]);        // open top, to show inside
    translate([-4, 60, -24]) cube([3, 12, 7]);                             // USB, left side
    translate([170, Y1 + 2, -26]) rotate([-90, 0, 0]) cylinder(d = 8, h = 3, $fn = 24);   // DC jack, back
  }
  translate([-3, -42, -18]) rotate([a, 0, 0]) translate([0, 0, 0.3]) face_items(X + 6);
  if (exploded) { esp_and_perf(-30); translate([0, 0, e - 3]) strip_pieces(); }
  pillbox(e * 1.6);
} else {
  // Console: one body with the pill box, sloped panel along the front edge, removable panel lid.
  lift = exploded ? 50 : 0;  a = atan2(18, 46);
  color(WHITE) difference() {
    hull() {
      translate([0, -50, 0]) cube([X, 2, 22]);
      translate([0, -4, 0]) cube([X, 2, 40]);
    }
    if (exploded) hull() {   // hollow, to show inside
      translate([2, -48, 2]) cube([X - 4, 1, 21]);
      translate([2, -5, 2]) cube([X - 4, 1, 40]);
    }
  }
  translate([0, 0, lift]) {
    color(DARK) translate([0, -50, 22]) rotate([a, 0, 0]) cube([X, norm([46, 18]), 1.6]);   // panel lid (black)
    translate([0, -50, 22]) rotate([a, 0, 0]) translate([0, 0, 1.8]) face_items(X);
  }
  if (exploded) translate([0, -48, 0]) esp_and_perf(8);
  pillbox();
}
