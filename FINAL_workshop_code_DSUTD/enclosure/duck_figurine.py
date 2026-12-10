"""Stylised duck figurine (white pear body, googly eyes, beak, mint scarf, orange visor).

Approximated from a reference photo; ~85 mm tall. Units mm, +Z up, -Y is the front.
"""
import build123d as bd
from cad import model

H = model.param("height", 85.0)


def ellipsoid(a, b, c, x=0, y=0, z=0, rot=(0, 0, 0)):
    return bd.Pos(x, y, z) * bd.Rot(*rot) * bd.scale(bd.Sphere(1), by=(a, b, c))


def part(shape, label, color):
    shape.label, shape.color = label, color
    return shape


def duck_body(h):
    s = h / 85
    # Pear profile in XZ revolved about Z (flat foot, wide belly), capped by a sphere head:
    # a spline meeting the axis leaves a flat disc at the pole.
    pts = [(20, 0, 0), (31, 0, 16), (30, 0, 38), (22, 0, 56), (21, 0, 65)]
    pts = [(x * s, 0, z * s) for x, _, z in pts]
    spline = bd.Spline(*pts, tangents=[(1, 0, 0.6), (0, 0, 1)])
    top = (0, 0, 65 * s)
    wire = bd.Wire([bd.Line(top, (0, 0, 0)), bd.Line((0, 0, 0), pts[0]), spline, bd.Line(pts[-1], top)])
    body = bd.revolve(bd.Face(wire), bd.Axis.Z, 360) + bd.Pos(*top) * bd.Sphere(21 * s)

    wing_l = ellipsoid(5 * s, 11 * s, 15 * s, -28 * s, 0, 38 * s, rot=(0, -20, 0))
    wing_r = ellipsoid(5 * s, 11 * s, 15 * s, 30 * s, 0, 48 * s, rot=(0, 55, 0))  # raised arm
    return body + wing_l + wing_r, s


@model
def duck():
    body, s = duck_body(H)
    eyes = [ellipsoid(8 * s, 6 * s, 9 * s, x * s, -15 * s, 72 * s) for x in (-8, 8)]
    pupils = [ellipsoid(2.5 * s, 2 * s, 2.5 * s, x * s, -20.6 * s, 72 * s) for x in (-7, 7)]
    beak = ellipsoid(9 * s, 7 * s, 4.5 * s, 0, -20 * s, 63 * s)

    scarf = bd.Pos(0, 0, 54 * s) * bd.Torus(23 * s, 3.5 * s)
    scarf_tail = ellipsoid(4.5 * s, 2 * s, 11 * s, 10 * s, -25 * s, 44 * s, rot=(-15, 15, 0))
    feet = [ellipsoid(8 * s, 12 * s, 3 * s, x * s, -18 * s, 3 * s) for x in (-11, 11)]

    # Visor: tilted band around the head with a brim swept out to the right-back.
    band = bd.Cylinder(19 * s, 5 * s) - bd.Cylinder(16.5 * s, 5 * s)
    brim = bd.Pos(14 * s, 10 * s, 0) * bd.scale(bd.Cylinder(1, 1.5 * s), by=(20 * s, 14 * s, 1)) \
        - bd.Cylinder(17 * s, 5 * s)
    visor = bd.Pos(0, 0, 77 * s) * bd.Rot(-12, 18, 0) * (band + brim)

    white, mint = "#f2f2ee", "#7fd1c0"
    return bd.Compound(children=[
        part(body, "body", white),
        part(bd.Compound(eyes), "eyes", "#ffffff"),
        part(bd.Compound(pupils), "pupils", "#151515"),
        part(beak, "beak", "#f5b51c"),
        part(scarf + scarf_tail, "scarf", mint),
        part(bd.Compound(feet), "feet", mint),
        part(visor, "visor", "#e09a3c"),
    ])


if __name__ == "__main__":
    duck()
