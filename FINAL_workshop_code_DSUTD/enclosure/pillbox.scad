// Printable 20-compartment pill box: 5 rows of 4, a hinged lid on each compartment, WS2812B strip under the floor.
// Export: openscad -D 'part="box"' -o pillbox.stl pillbox.scad   and   -D 'part="lids"' -o pillbox_lids.stl
// Print in WHITE PLA with the same FabLab settings as pill_enclosure.scad: the LEDs shine through the 0.8 mm floor.
// Box prints open side up, lids print face down (part="lids" lays out all 20). No supports needed.
// Hinge pins: 5 pieces of 1.75 mm PLA filament, each about 140 mm long. Push one in from the side through each row's
// knuckles and trim it flush.
// Strip: cut 5 pieces of 7 LEDs. Stick each one into its row's channel underneath, with its 1st LED centred under the
// row's first compartment. Snake them with 3 wires through the end channels: row 1 DIN at the front-left wire exit,
// row 2 starts at the far end, and so on. This must match boxPixel() in the firmware.
// Layout seen from the front (y = 0 side), enclosure on the left: compartment 1 is front-left, 1-4 run front to back,
// and rows 5-8 ... 17-20 step to the right. Each lid opens to the right.

part = "assembly";   // "box" | "lids" | "assembly"

// --- Compartments sit over every 2nd LED of a 60 LEDs/m strip ---
led_pitch = 1000 / 60;  led_step = 2;
rows = 5;  cols = 4;
p = led_step * led_pitch;   // compartment pitch along a row (y): 33.3 mm
ci = 20;                    // compartment inside length across rows (x)
depth = 18;  floor_t = 4;  Hb = floor_t + depth;
te = 2;  dv = 2;            // end walls, dividers
ch_w = 11;  ch_d = floor_t - 0.8;   // strip channel under each row: 10 mm strip, 0.8 mm floor over the LEDs
wire_w = 6;                 // end channels for row-to-row wires; they also exit at the front for the DIN wire

// --- Hinge: knuckles on a 1.75 mm filament pin, lid top flush with the knuckle tops ---
lid_t = 1.6;  R = 2.5;  kclr = 0.4;  kw = 5;  pin_d = 2.1;  pin_free_d = 2.5;
za = Hb + lid_t - R;        // hinge axis height
rw = 9.5;                   // rail between rows: knuckle trough + landing for the next row's lid
land = rw - R - kclr;
gap = 0.3;                  // between neighbouring lids
mount_y = [30, 105];  mount_z = 8;  mount_d = 2.5;  mount_l = 5.5;   // M3 pilot holes in both ends: pillpal_dock.scad's tray screws in here
grip = [4, 12];             // finger notch in each lid's front edge (x depth, y width), with a scoop under it

X = land + rows * (ci + rw);  Y = cols * p + 2 * te;
function x0(k) = land + k * (ci + rw);   // row k: compartment inside start (x)
function ax(k) = x0(k) + ci;             // row k: hinge axis (x)

$fn = 40;

// FabLab rules: 250 mm build limit, walls / floors >= 0.8 mm, clearance on moving parts, emboss / deboss >= 0.4 mm
assert(X <= 250 && Y <= 250, "box over the 250 mm build limit");
assert(min([floor_t - ch_d, dv, te, lid_t - 0.6, R - pin_d / 2, R - pin_free_d / 2]) >= 0.8 - 1e-6, "a wall is thinner than 0.8 mm");
assert(kclr >= 0.3 && gap >= 0.3, "moving parts need >= 0.3 mm clearance");
assert(land - 0.8 - grip.x >= 1.5, "finger notch has nothing to hook under");
assert(ch_w + 2 <= ci && wire_w <= led_pitch / 2, "strip channels don't fit");
assert(mount_l + 0.8 <= land && mount_z - mount_d / 2 >= ch_d + 0.8, "mount holes break into a compartment or the strip channel");

module ycyl(r, h) rotate([-90, 0, 0]) cylinder(r = r, h = h);   // cylinder along +y

module box() difference() {
  union() {
    difference() {
      translate([0, -te, 0]) cube([X, Y, Hb]);
      for (k = [0 : rows - 1], j = [0 : cols - 1]) {
        y0 = j ? j * p + dv / 2 : 0;  y1 = j < cols - 1 ? (j + 1) * p - dv / 2 : cols * p;
        translate([x0(k), y0, floor_t]) cube([ci, y1 - y0, Hb]);                       // compartment
      }
    }
    for (k = [0 : rows - 1], j = [0 : cols]) {   // fixed knuckles on the dividers and end walls
      y0 = max(-te, j * p - kw / 2);  y1 = min(cols * p + te, j * p + kw / 2);
      translate([ax(k), y0, za]) ycyl(R, y1 - y0);
    }
  }
  for (k = [0 : rows - 1]) {
    for (j = [0 : cols - 1]) {
      translate([ax(k), j * p + kw / 2, za]) ycyl(R + kclr, p - kw);                    // trough for the lid knuckle
      translate([x0(k) - land - 0.5, (j + 0.5) * p - grip.y / 2 - 2, Hb - 2.5])
        cube([land - 0.3, grip.y + 4, 3]);                // finger scoop (overlaps the trough: no tangent edge)
    }
    translate([ax(k), -te - 1, za]) ycyl(pin_d / 2, Y + 2);                             // pin hole
    translate([x0(k) + (ci - ch_w) / 2, 0, -1]) cube([ch_w, cols * p, ch_d + 1]);      // strip channel
  }
  for (y = [0, cols * p - wire_w]) translate([-1, y, -1]) cube([x0(rows - 1) + (ci + ch_w) / 2 + 1, wire_w, ch_d + 1]);
  for (y = mount_y, e = [[-1, 1], [X + 1, -1]]) translate([e[0], y, mount_z]) rotate([0, 90 * e[1], 0]) cylinder(d = mount_d, h = mount_l + 1);
}

module lid(k, j) {   // modelled in place on the box
  f = x0(k) - land;
  y0 = (j ? j * p : -te) + gap;  y1 = (j < cols - 1 ? (j + 1) * p : cols * p + te) - gap;
  difference() {
    union() {
      translate([f, y0, Hb]) cube([ax(k) - f, y1 - y0, lid_t]);
      translate([ax(k), j * p + kw / 2 + kclr, za]) ycyl(R, p - kw - 2 * kclr);
    }
    translate([ax(k), y0 - 1, za]) ycyl(pin_free_d / 2, y1 - y0 + 2);
    for (jj = [j, j + 1]) translate([ax(k) - R - kclr, jj * p - kw / 2 - kclr, Hb - 1])
      cube([R + kclr + 1, kw + 2 * kclr, lid_t + 2]);                                   // clear the fixed knuckles
    translate([f - 1, (j + 0.5) * p - grip.y / 2, Hb - 1]) cube([grip.x + 1, grip.y, lid_t + 2]);
    translate([(f + grip.x + ax(k)) / 2, (j + 0.5) * p, Hb + lid_t - 0.6]) linear_extrude(1)
      text(str(k * cols + j + 1), size = 8, halign = "center", valign = "center");      // compartment number
  }
}

module lids_flat() {   // all 20 face down, 6 per row
  lx = ci + land + R + 3;  ly = p + te + 3;
  for (k = [0 : rows - 1], j = [0 : cols - 1]) {
    n = k * cols + j;  f = x0(k) - land;
    y1 = (j < cols - 1 ? (j + 1) * p : cols * p + te) - gap;
    translate([(n % 6) * lx - f, floor(n / 6) * ly + y1, Hb + lid_t]) rotate([180, 0, 0]) lid(k, j);
  }
}

if (part == "box") box();
else if (part == "lids") lids_flat();
else if (part == "assembly") {
  box();
  for (k = [0 : rows - 1], j = [0 : cols - 1]) lid(k, j);
  for (k = [0 : rows - 1], j = [0 : cols - 1])   // lit LEDs under each compartment
    %translate([x0(k) + ci / 2 - 2.5, (j + 0.5) * p - 2.5, ch_d - 1.6]) cube([5, 5, 1.6]);
}
