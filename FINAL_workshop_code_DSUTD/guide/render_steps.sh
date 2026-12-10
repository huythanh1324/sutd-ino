#!/bin/sh
# Renders the guide's step pictures into img/ (OpenSCAD preview colours). Args per picture: camera eye and the point it looks at (mm).
cd "$(dirname "$0")"
OS="/c/Program Files/OpenSCAD/openscad.com"
mkdir -p img
r() { "$OS" -D 'part="none"' -D "step=\"$1\"" --camera=$2,$3 --imgsize=1400,900 --colorscheme=Tomorrow -o "img/$1.png" steps.scad 2>/dev/null & }
r lids  -90,-240,250   77,40,15
r strip -88,-241,-327  77,66,5
r tray  -75,-274,341   77,45,-10
r panel 7,-147,-315    77,24,0
r close -90,-360,380  77,40,25

r power 380,470,230    95,120,-5
wait
