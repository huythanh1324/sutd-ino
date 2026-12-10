#!/bin/sh
# Exports the real printed parts (in assembled position) as binary STLs into parts/, then bundles them into
# parts.json for index.html (the artifact host doesn't serve .stl files). Re-run after editing either .scad.
cd "$(dirname "$0")"
OS="/c/Program Files/OpenSCAD/openscad.com"
E=../../enclosure   # relative to parts/, where the wrapper .scad files live
ex() { echo "use <$E/$2>; $3" > "parts/$1.scad"; "$OS" --export-format binstl -o "parts/$1.stl" "parts/$1.scad" 2>/dev/null & }
ex box pillbox.scad "box();"
ex enc_base pill_enclosure.scad "base();"
ex enc_lid pill_enclosure.scad "lid();"
for k in 0 1 2 3 4 5 6; do for j in 0 1 2 3; do ex "lid_${k}_$j" pillbox.scad "lid($k, $j);"; done; wait; done
wait
rm parts/*.scad
python -c "import json,base64,glob,os; json.dump({os.path.basename(f)[:-4]: base64.b64encode(open(f,'rb').read()).decode() for f in sorted(glob.glob('parts/*.stl'))}, open('parts.json','w'))"
