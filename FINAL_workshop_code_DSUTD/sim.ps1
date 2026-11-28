# Build the sketch for the Wokwi simulator and run it headless.
# Needs WOKWI_CLI_TOKEN (create one at https://wokwi.com/dashboard/ci).
# Usage: .\sim.ps1 [-Mode 1|2|3] [-Seconds 30] [-Scenario sim-v1/test-leds.yaml]
#   -Mode 1: whole strip on one MOSFET pin (circuit in sim-v1/)
#   -Mode 2: 74HC595 chain + 28 box LEDs (circuit in sim-v2/)
#   -Mode 3: addressable WS2812B as a 7 x 4 LED grid (circuit in sim-v3/)
param([ValidateSet(1, 2, 3)][int]$Mode = 1, [int]$Seconds = 30, [string]$Scenario)
Set-Location $PSScriptRoot
$project = "sim-v$Mode"
$build = "build-v$Mode"

wokwi-cli chip compile chips/max30105.chip.c -o chips/max30105.chip.wasm -q
if ($LASTEXITCODE) { exit $LASTEXITCODE }

# -DWOKWI: I2C OLED instead of SPI, no BLE (see the #ifdef WOKWI blocks in the sketch)
arduino-cli compile --fqbn esp32:esp32:esp32 --build-property "compiler.cpp.extra_flags=-DWOKWI -DLED_MODE=$Mode" --output-dir $build .
if ($LASTEXITCODE) { exit $LASTEXITCODE }

# A scenario ends the run itself; the OLED screenshot is only taken on plain runs (with a scenario it kept the run waiting).
# The scenario path is made absolute because wokwi-cli would resolve it against the project folder.
if ($Scenario) {
  $extra = '--scenario', (Resolve-Path $Scenario).Path
} else {
  $extra = '--screenshot-part', 'oled', '--screenshot-time', ($Seconds * 1000 - 500), '--screenshot-file', "$build/oled.png"
}
wokwi-cli $project --timeout ($Seconds * 1000) --timeout-exit-code 0 --serial-log-file "$build/serial.log" @extra
