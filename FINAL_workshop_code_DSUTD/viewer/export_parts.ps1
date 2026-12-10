Set-Location $PSScriptRoot
# Exports each coloured part of ../enclosure/pillbox_assembly.scad as a binary STL into parts/ for index.html.
$scad = "C:\Program Files\OpenSCAD\openscad.exe"
$src = Join-Path $PSScriptRoot "..\enclosure\pillbox_assembly.scad"
$names = "base","lid","pillbox","tabs_white","tabs_orange","strap","oled","screen","sensor","led","battery","esp","perf"
$jobs = foreach ($n in $names) {
  $out = Join-Path $PSScriptRoot "parts\$n.stl"
  Start-Process $scad -ArgumentList "-D", "part=\`"$n\`"", "--export-format", "binstl", "-o", "`"$out`"", "`"$src`"" -NoNewWindow -PassThru
}
$jobs | Wait-Process
Get-ChildItem (Join-Path $PSScriptRoot "parts") | Select-Object Name, Length
# Pack them into parts.json (base64 per part) for the published page
python -c "import base64,json,glob,os; json.dump({os.path.basename(f)[:-4]: base64.b64encode(open(f,'rb').read()).decode() for f in sorted(glob.glob('parts/*.stl')) if 'screen' not in f}, open('parts.json','w'))"
