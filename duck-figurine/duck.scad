// Chubby duck figurine holding a disc overhead, styled after the reference photo.
// Units: mm. About 85 mm tall. Prints in one piece standing up; the disc and raised wing need supports.
// Colours show in the OpenSCAD preview only. For a one-colour print, paint the beak, eyes, scarf and disc afterwards.

$fn = 64;
sink = 3;     // sinks the model into the bed so the flat bottom is wide enough to stand on

module body()  color("white") hull() {
    translate([0, 0, 20]) scale([1, 0.9, 0.9]) sphere(22);   // round belly
    translate([0, 0, 44]) sphere(17);                          // head
}

module eyes() for (s = [-1, 1]) {
    color("white") translate([s * 7.5, -14, 50]) scale([1, 0.6, 1.15]) sphere(6);
    color("black") translate([s * 7.5 - 1.2, -17, 50.5]) sphere(2.2);    // pupils look slightly inward
}

module beak() color("orange") {
    translate([0, -17, 42.5]) scale([1.4, 0.85, 0.5]) sphere(6);     // upper bill
    translate([0, -16, 39.8]) scale([1.0, 0.7, 0.35]) sphere(5.5);   // lower bill
}

module scarf() color("mediumaquamarine") {
    translate([0, 0, 35]) scale([1, 0.93, 1])
        rotate_extrude() translate([20, 0]) scale([1, 1.4]) circle(2.6);
    hull() {                                                   // loose end hanging down the front
        translate([8, -18.5, 34]) scale([1, 0.5, 1]) sphere(3.2);
        translate([11, -20.5, 24]) scale([1.2, 0.5, 1]) sphere(3.2);
    }
}

module wings() color("white") {
    hull() { translate([-18, -1, 33]) sphere(4.5); translate([-24, -3, 23]) sphere(3); }   // left wing down
    hull() { translate([16, 2, 40]) sphere(4.5);   translate([25, 5, 66.5]) sphere(3); }     // right wing up, holding the disc
}

module disc() color("goldenrod") translate([18, 6, 72]) rotate([10, 20, 0]) {
    cylinder(r = 16, h = 2.5, center = true);
    rotate_extrude() translate([16, 0]) circle(1.8);           // rolled rim
}

module feet() color("mediumaquamarine") {
    translate([-9, -12, 4.5]) scale([1.1, 1.6, 0.6]) sphere(6);                    // front foot
    translate([14, 8, 4.5]) rotate([0, 0, 35]) scale([1.8, 1, 0.55]) sphere(6);    // back foot, kicked out
}

intersection() {
    translate([0, 0, -sink]) { body(); eyes(); beak(); scarf(); wings(); disc(); feet(); }
    translate([-100, -100, 0]) cube(200);                      // flat bottom for the print bed
}
