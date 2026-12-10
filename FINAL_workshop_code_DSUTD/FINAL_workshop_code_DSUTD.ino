/*
  PillPal pill box reminder for ESP32: OLED + lit compartments, set from the phone app over BLE.

  OLED, 4-pin I2C (OLED_I2C 1, the default):
  -GND -> GND
  -VCC -> 3.3V
  -SCL -> GPIO 22
  -SDA -> GPIO 21
  OLED, 7-pin SPI (set OLED_I2C to 0):
  -GND -> GND
  -VCC -> 3.3V
  -D0 (SCK)  -> GPIO 18
  -D1 (MOSI) -> GPIO 23
  -RES       -> GPIO 4
  -DC        -> GPIO 2
  -CS        -> GPIO 5
  Status LED on GPIO 26: flashes with the compartments while a dose is due.

  BLE: advertises as "PillPal-XXXX", XXXX = this board's ID from its chip MAC, also shown as "Box XXXX"
  at the top right of the OLED home screen so each phone can pick its own box when there are several.
  The phone app writes JSON to SCHEDULE_UUID, e.g.
    {"now":1730448000,"slots":[{"time":"Morning","at":"07:00","days":31,"1":2,"3":1}]}
  "now" is the phone's local time (epoch seconds) and sets the clock; "slots" is saved to flash.
  Each slot is a dose: compartment number -> pill count (2 pills from box 1, 1 from box 3), "days" bit 0 = Monday.
  A slot with no numbered keys (old {"blue":1} format) lights box N = slot N.

  Pill box lights (pick the hardware with LED_MODE 1-4, wiring in LED_WIRING.md):
  when a dose is due, every compartment in it lights (compartment 1 = box 0) and
  stays lit until the app writes {"taken":true}; {"snooze":15} turns them off for 15 min.
  {"identify":true} flashes every compartment fast for 5 s ("which box is this?" in the app's box picker).
  Serial accepts the same JSON lines.

  OLED reminder screens:
  - Home: clock, the next dose (name, time, countdown) and what it contains.
  - Take now (while a dose is lit): dose name, time and one line per compartment with its pill count.
*/

#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <sys/time.h>

// --- BLE config ---
#define BLE_NAME "PillPal"  // + "-" + boxId
char boxId[5];              // last 2 bytes of the chip MAC, e.g. "A3F2"
#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define SCHEDULE_UUID       "1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e"

BLECharacteristic *scheduleChar;

// --- Pill schedule ---
Preferences prefs;
JsonDocument schedule;   // array of slots, loaded from flash
String scheduleJson = "[]";
bool clockSet = false;   // no battery clock: false after every reboot until the app connects
// Written by the BLE task, handled in loop() so `schedule` is only touched by one task.
// shortcut: two writes within ~1 s could overwrite each other; fine for one phone sending occasionally.
char pendingSchedule[513];
volatile bool schedulePending = false;

#define MAX_BOXES 20
bool boxLit[MAX_BOXES];      // box N = compartment N + 1
bool boxesChanged = false;
#define BLINK_MS 10000UL     // lit boxes flash: 10 s on, 10 s off, until taken
unsigned long blinkStart = 0;
bool blinkOn = true;
int lastDueSlot = -1;        // schedule index of the dose due now
time_t lastDueAt = 0;        // when it became due; changes for every occurrence
time_t snoozeUntil = 0;      // 0 = not snoozed
int snoozedSlot = -1;
#define IDENTIFY_MS 5000UL   // {"identify":true}: all compartments flash fast so you can see which box it is
#define IDENTIFY_BLINK_MS 250UL
unsigned long identifyStart = 0;
bool identifying = false;

#define STATUS_LED 26

// Restart advertising after the phone disconnects so it can reconnect
class ServerCallbacks : public BLEServerCallbacks {
  void onDisconnect(BLEServer *server) { BLEDevice::startAdvertising(); }
};

class ScheduleCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) {
    strlcpy(pendingSchedule, c->getValue().c_str(), sizeof(pendingSchedule));
    schedulePending = true;
  }
};

// Parse a write from the app: set the clock and/or replace + save the slots
void applySchedule() {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, pendingSchedule);
  schedulePending = false;
  if (err) {
    Serial.print(F("Bad schedule JSON: "));
    Serial.println(err.c_str());
  } else {
    if (doc["now"].is<long long>()) {
      timeval tv = { (time_t)doc["now"].as<long long>(), 0 };
      settimeofday(&tv, nullptr);
      clockSet = true;
    }
    String json;
    if (doc["slots"].is<JsonArray>()) serializeJson(doc["slots"], json);
    if (json.length() && json != scheduleJson) {  // the app re-sends the same slots on every connect
      scheduleJson = json;
      prefs.putString("slots", scheduleJson);
      deserializeJson(schedule, scheduleJson);
      Serial.print(F("Schedule saved: "));
      Serial.println(scheduleJson);
      memset(boxLit, 0, sizeof(boxLit));  // box numbers follow the slot order, which may have changed
      boxesChanged = true;
      snoozeUntil = 0;
    }
    if (doc["taken"] | false) {
      memset(boxLit, 0, sizeof(boxLit));
      boxesChanged = true;
      snoozeUntil = 0;
      Serial.println(F("Boxes off: taken"));
    }
    if (doc["identify"] | false) {
      identifyStart = millis();
      identifying = true;
      Serial.println(F("Identify: flashing all boxes"));
    }
    if (doc["snooze"].is<int>() && lastDueSlot >= 0) {  // minutes; the boxes go dark, then light again
      snoozeUntil = time(nullptr) + doc["snooze"].as<int>() * 60;
      snoozedSlot = lastDueSlot;
      memset(boxLit, 0, sizeof(boxLit));
      boxesChanged = true;
      Serial.printf("Snoozed slot %d\n", snoozedSlot);
    }
  }
  // The write replaced the value; restore it so the app reads back the saved slots
  if (scheduleChar) scheduleChar->setValue(scheduleJson.c_str());
}

// Keys of a slot that are not pills
bool metaKey(JsonPair p) { return p.key() == "time" || p.key() == "at" || p.key() == "days"; }

// Compartment number of a pill key ("3" -> box 2), or -1 for a name key like "blue"
int keyBox(JsonPair p) {
  int box = atoi(p.key().c_str()) - 1;
  return box < MAX_BOXES ? box : -1;
}

// Minutes since Monday 00:00 ("now" was already local time, so no timezone here)
int weekMinute(time_t t) {
  struct tm tm;
  gmtime_r(&t, &tm);
  return ((tm.tm_wday + 6) % 7) * 1440 + tm.tm_hour * 60 + tm.tm_min;
}

// Calls f(slot index, minute of the week) for every day a slot is on. "days" bit 0 = Monday; no "days" = every day.
template <typename F> void forEachOccurrence(F f) {
  int i = 0;
  for (JsonObject s : schedule.as<JsonArray>()) {
    int h = 0, m = 0;
    sscanf(s["at"] | "00:00", "%d:%d", &h, &m);
    int days = s["days"] | 127;
    for (int d = 0; d < 7; d++) if (days >> d & 1) f(i, d * 1440 + h * 60 + m);
    i++;
  }
}

// The dose due now: the latest (day, time) at or before now; before this week's first one, last week's
// last one. Sets `at` to when it became due (different for every occurrence). -1 when no dose is on.
int dueSlot(time_t &at) {
  time_t t = time(nullptr);
  int nowMin = weekMinute(t), best = -1, bestMin = -1, latest = -1, latestMin = -1;
  forEachOccurrence([&](int i, int mins) {
    if (mins <= nowMin && mins > bestMin) { best = i; bestMin = mins; }
    if (mins > latestMin) { latest = i; latestMin = mins; }
  });
  if (latest < 0) { at = 0; return -1; }
  int ago = best >= 0 ? nowMin - bestMin : nowMin + 7 * 1440 - latestMin;  // minutes since it became due
  at = (t / 60 - ago) * 60;
  return best >= 0 ? best : latest;
}

// The next dose after this minute, wrapping into next week. Sets `at` to when it is due. -1 when no dose is on.
int nextSlot(time_t &at) {
  time_t t = time(nullptr);
  int nowMin = weekMinute(t), best = -1, bestIn = 0;
  forEachOccurrence([&](int i, int mins) {
    int in = (mins - nowMin + 7 * 1440) % (7 * 1440);
    if (in == 0) in = 7 * 1440;  // due this minute: that is the current dose, not the next
    if (best < 0 || in < bestIn) { best = i; bestIn = in; }
  });
  at = best < 0 ? 0 : (t / 60 + bestIn) * 60;
  return best;
}

// What a dose contains, e.g. "B1x2 B3x1" (or "blue1 red2" in the old format)
String pillsText(JsonObject s) {
  String line;
  for (JsonPair p : s) {
    if (metaKey(p)) continue;
    if (line.length()) line += ' ';
    if (keyBox(p) >= 0) line += 'B';
    line += p.key().c_str();
    if (keyBox(p) >= 0) line += 'x';
    line += p.value().as<int>();
  }
  return line.length() ? line : String(F("No pills listed"));
}

// --- Pill box lights ---
#ifndef LED_MODE
#define LED_MODE 3  // 1 =non-addressable strip as one light (1 MOSFET)
                    // 2 = non-addressable strip, one piece per box (74HC595 + ULN2803)
                    // 3 = addressable WS2812B strip, one LED per box
                    // 4 = plain 5 mm LEDs straight on GPIO pins, one per box (demo)
#endif
#if LED_MODE == 4
// Box 0 (slot 1) on the first pin. Add or remove pins to match your LEDs; slots past the last pin get no LED.
const int BOX_PINS[] = {27, 25, 33};
#elif LED_MODE == 1
#define STRIP_PIN 27   // MOSFET gate
#elif LED_MODE == 2
#define SR_DATA 25     // SER (pin 14) of the first 74HC595
#define SR_CLOCK 33    // SRCLK (pin 11) of all chips
#define SR_LATCH 32    // RCLK (pin 12) of all chips
#define SR_OUTPUTS 32  // 3 chips are enough for 20 boxes; the extra 8 bits fall off the end (or feed a 4th chip)
#elif LED_MODE == 3
#include <Adafruit_NeoPixel.h>
#define STRIP_PIN 27   // DIN of the first LED
// 60 LEDs/m strip cut into one 7-LED piece per row of 4 compartments (enclosure/pillbox.scad), every 2nd LED
// under a compartment, pieces wired in a snake: compartments 1-4 = LEDs 1, 3, 5, 7 and 5-8 = LEDs 14, 12, 10, 8.
#define BOX_COLS 4
#define LED_STEP 2
#define ROW_LEDS ((BOX_COLS - 1) * LED_STEP + 1)
int boxPixel(int box) {
  int row = box / BOX_COLS, col = box % BOX_COLS;
  return row * ROW_LEDS + (row % 2 ? BOX_COLS - 1 - col : col) * LED_STEP;  // odd rows run back the other way
}
#define STRIP_LEDS (MAX_BOXES / BOX_COLS * ROW_LEDS)
Adafruit_NeoPixel strip(STRIP_LEDS, STRIP_PIN, NEO_GRB + NEO_KHZ800);
#else
#error "LED_MODE must be 1, 2, 3 or 4"
#endif

bool anyLit() {
  for (bool lit : boxLit) if (lit) return true;
  return false;
}

// While identifying every box flashes fast; otherwise the lit ones follow the slow dose blink
bool fastOn() { return (millis() - identifyStart) / IDENTIFY_BLINK_MS % 2 == 0; }
bool boxOn(int i) { return identifying ? fastOn() : boxLit[i] && blinkOn; }

void showBoxes() {
  bool any = identifying ? fastOn() : anyLit() && blinkOn;
  digitalWrite(STATUS_LED, any);
#if LED_MODE == 1
  digitalWrite(STRIP_PIN, any);
#elif LED_MODE == 2
  // The first bit shifted travels to the last chip, so send box 31 first and box 0 (chip 1, QA) last
  for (int i = SR_OUTPUTS - 1; i >= 0; i--) {
    digitalWrite(SR_DATA, i < MAX_BOXES && boxOn(i));
    digitalWrite(SR_CLOCK, HIGH);
    digitalWrite(SR_CLOCK, LOW);
  }
  digitalWrite(SR_LATCH, HIGH);
  digitalWrite(SR_LATCH, LOW);
#elif LED_MODE == 3
  strip.clear();
  for (int i = 0; i < MAX_BOXES; i++) if (boxOn(i)) strip.setPixelColor(boxPixel(i), strip.Color(255, 255, 255));
  strip.show();
#elif LED_MODE == 4
  for (int i = 0; i < (int)(sizeof(BOX_PINS) / sizeof(BOX_PINS[0])); i++) digitalWrite(BOX_PINS[i], boxOn(i));
#endif
}

void setupBoxes() {
  pinMode(STATUS_LED, OUTPUT);
#if LED_MODE == 1
  pinMode(STRIP_PIN, OUTPUT);
#elif LED_MODE == 2
  pinMode(SR_DATA, OUTPUT);
  pinMode(SR_CLOCK, OUTPUT);
  pinMode(SR_LATCH, OUTPUT);
#elif LED_MODE == 3
  strip.begin();
  strip.setBrightness(50);  // keeps 35 LEDs well within a USB supply
  // Wiring check at boot: every LED on the strip for 3 s (power and solder joints), then compartments 1-3
  // one at a time for 1 s each (snake order)
  strip.fill(strip.Color(255, 255, 255));
  strip.show();
  delay(3000);
  for (int i = 0; i < 3; i++) {
    strip.clear();
    strip.setPixelColor(boxPixel(i), strip.Color(255, 255, 255));
    strip.show();
    delay(1000);
  }
  strip.clear();
#elif LED_MODE == 4
  for (int pin : BOX_PINS) pinMode(pin, OUTPUT);
  // Wiring check at boot: each LED alone for 1 s in slot order, then all on for 3 s
  for (int pin : BOX_PINS) { digitalWrite(pin, HIGH); delay(1000); digitalWrite(pin, LOW); }
  for (int pin : BOX_PINS) digitalWrite(pin, HIGH);
  delay(3000);
#endif
  showBoxes();  // all off (74HC595 outputs are random at power-up)
}

// Light every compartment in a dose; a dose with no numbered keys (old format) is box = slot index
void lightSlot(int slot) {
  bool numbered = false;
  for (JsonPair p : schedule[slot].as<JsonObject>()) {
    int box = keyBox(p);
    if (metaKey(p) || box < 0) continue;
    numbered = true;
    if (p.value().as<int>() <= 0) continue;
    boxLit[box] = true;
    Serial.printf("Box lit: %d\n", box);
  }
  if (!numbered && slot < MAX_BOXES) {
    boxLit[slot] = true;
    Serial.printf("Box lit: %d\n", slot);
  }
  boxesChanged = true;
  blinkStart = millis();  // start each dose on the "on" half
}

// A dose's boxes light once when its time arrives and stay lit until "taken"
void updateBoxes() {
  time_t at = 0;
  int slot = clockSet ? dueSlot(at) : -1;
  if (snoozeUntil && time(nullptr) >= snoozeUntil) {
    snoozeUntil = 0;
    if (snoozedSlot >= 0 && snoozedSlot < (int)schedule.as<JsonArray>().size()) lightSlot(snoozedSlot);
  }
  if (at != lastDueAt) {
    lastDueAt = at;
    lastDueSlot = slot;
    if (slot >= 0) lightSlot(slot);
  }
  bool on = (millis() - blinkStart) / BLINK_MS % 2 == 0;
  if (on != blinkOn) { blinkOn = on; boxesChanged = true; }
  if (identifying) {
    boxesChanged = true;  // fast blink: redraw every loop
    if (millis() - identifyStart >= IDENTIFY_MS) identifying = false;  // last redraw puts the dose lights back
  }
  if (boxesChanged) showBoxes();
  boxesChanged = false;
}

// --- OLED config ---
#define OLED_I2C 1     // 1 = 4-pin I2C module (GND VCC SCL SDA), 0 = 7-pin SPI module
#define OLED_ADDR 0x3C // I2C address; a few modules use 0x3D (printed on the back)
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64

#define OLED_MOSI 23
#define OLED_CLK  18
#define OLED_DC    2
#define OLED_CS    5
#define OLED_RESET 4

#if OLED_I2C || defined(WOKWI)  // the simulator (sim.ps1) is I2C-only too
#define SDA_PIN 21
#define SCL_PIN 22
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
#else
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, OLED_MOSI, OLED_CLK, OLED_DC, OLED_RESET, OLED_CS);
#endif

const char *const WEEKDAYS[] = {"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"};

// "08:05" for a time_t (already local time)
String hhmm(time_t t) {
  struct tm tm;
  gmtime_r(&t, &tm);
  char buf[6];
  snprintf(buf, sizeof(buf), "%02d:%02d", tm.tm_hour, tm.tm_min);
  return buf;
}

// Countdown, e.g. "in 3h 18m", "in 2d 4h", "in 12m"
String countdown(time_t at) {
  long m = (at - time(nullptr) + 59) / 60;
  char buf[16];
  if (m >= 1440) snprintf(buf, sizeof(buf), "in %ldd %ldh", m / 1440, m % 1440 / 60);
  else if (m >= 60) snprintf(buf, sizeof(buf), "in %ldh %ldm", m / 60, m % 60);
  else snprintf(buf, sizeof(buf), "in %ldm", m < 1 ? 1 : m);
  return buf;
}

// Top bar on every screen: weekday + clock on the left, a title on the right
void drawHeader(const String &title) {
  display.clearDisplay();
  display.setTextSize(1);
  display.setCursor(0, 0);
  if (clockSet) {
    time_t t = time(nullptr);
    struct tm tm;
    gmtime_r(&t, &tm);
    display.print(WEEKDAYS[tm.tm_wday]);
    display.print(' ');
    display.print(hhmm(t));
  }
  int16_t x, y;
  uint16_t w, h;
  display.getTextBounds(title, 0, 0, &x, &y, &w, &h);
  display.setCursor(SCREEN_WIDTH - w, 0);
  display.print(title);
  display.drawLine(0, 10, SCREEN_WIDTH - 1, 10, SSD1306_WHITE);
}

// Two lines in the middle of the screen, for the "nothing to show" states
void drawMessage(const __FlashStringHelper *big, const __FlashStringHelper *small) {
  display.setTextSize(2);
  display.setCursor(0, 20);
  display.print(big);
  display.setTextSize(1);
  display.setCursor(0, 44);
  display.print(small);
}

// Home: the next dose, when, and what it contains
void drawHomeScreen() {
  drawHeader(String(F("Box ")) + boxId);  // the ID the app lists, so you can pick this box
  time_t at;
  int slot = clockSet ? nextSlot(at) : -1;
  if (schedule.as<JsonArray>().size() == 0) drawMessage(F("No doses"), F("Set them in the app"));
  else if (!clockSet) drawMessage(F("Open app"), F("to set the clock"));
  else if (slot < 0) drawMessage(F("All off"), F("No doses turned on"));
  else {
    JsonObject s = schedule[slot].as<JsonObject>();
    display.setCursor(0, 14);
    display.print(snoozeUntil ? F("Snoozed, again at ") : F("Next dose"));
    if (snoozeUntil) display.print(hhmm(snoozeUntil));
    display.setTextSize(2);
    display.setCursor(0, 24);
    display.print(String(s["time"] | "").substring(0, 10));  // dose name, if it fits
    display.setTextSize(1);
    display.setCursor(0, 43);
    display.print(s["at"] | "");
    display.print(' ');
    if (at / 86400 != time(nullptr) / 86400) {  // not today: say which day
      struct tm tm;
      gmtime_r(&at, &tm);
      display.print(WEEKDAYS[tm.tm_wday]);
      display.print(' ');
    }
    display.print(countdown(at));
    display.setCursor(0, 55);
    display.print(pillsText(s));  // shortcut: cut at 21 chars; scroll it if doses get more than ~4 compartments
  }
  display.display();
}

// Take now: dose name, then one line per compartment with its pill count ("Box 3   x2").
// The header flips to white-on-black while the compartments are dark, so the screen pulses with them.
void drawPillScreen() {
  JsonObject s = schedule[lastDueSlot].as<JsonObject>();
  drawHeader(F("TAKE NOW"));
  if (!blinkOn) display.fillRect(0, 0, SCREEN_WIDTH, 10, SSD1306_INVERSE);
  display.setTextSize(2);
  display.setCursor(0, 13);
  display.print(String(s["time"] | "").substring(0, 7));
  display.setTextSize(1);
  display.setCursor(96, 17);
  display.print(s["at"] | "");
  display.drawLine(0, 30, SCREEN_WIDTH - 1, 30, SSD1306_WHITE);

  int total = 0, i = 0;
  for (JsonPair p : s) if (!metaKey(p)) total++;
  if (total == 0) {
    display.setCursor(0, 34);
    display.print(F("No pills listed"));
  }
  for (JsonPair p : s) {
    if (metaKey(p)) continue;
    if (i == 2 && total > 3) {  // 3 lines fit under the header
      display.setCursor(0, 54);
      display.printf("+%d more", total - 2);
      break;
    }
    display.setCursor(0, 34 + 10 * i);
    if (keyBox(p) >= 0) display.printf("Box %-3s         x%d", p.key().c_str(), p.value().as<int>());
    else display.printf("%d. %-13.13s x%d", i + 1, p.key().c_str(), p.value().as<int>());
    i++;
  }
  display.display();
}

void setup() {
  Serial.begin(115200);
  delay(1000);

  setupBoxes();

#if OLED_I2C || defined(WOKWI)
  Wire.begin(SDA_PIN, SCL_PIN);
  // display.begin() succeeds even with no screen attached, so ask the bus; modules come as 0x3C or 0x3D
  uint8_t oledAddr = 0;
  for (uint8_t a : {(uint8_t)OLED_ADDR, (uint8_t)0x3C, (uint8_t)0x3D}) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) { oledAddr = a; break; }
  }
  if (oledAddr) Serial.printf("OLED answered at 0x%02X\n", oledAddr);
  else Serial.println(F("No OLED answered on SDA 21 / SCL 22. Check its 4 wires (GND, VCC to 3V3, SCL 22, SDA 21)."));
#else
  uint8_t oledAddr = OLED_ADDR;  // ignored in SPI mode
#endif
  Serial.println(F("Initializing OLED..."));
  if (!display.begin(SSD1306_SWITCHCAPVCC, oledAddr ? oledAddr : OLED_ADDR)) {
    Serial.println(F("SSD1306 OLED not found. Check wiring."));
    while (1) delay(10);
  }
  display.setTextColor(SSD1306_WHITE);
  display.setTextWrap(false);  // long lines get cut at the edge instead of spilling onto the next line

  prefs.begin("pillbox");
  scheduleJson = prefs.getString("slots", "[]");
  deserializeJson(schedule, scheduleJson);

  uint64_t mac = ESP.getEfuseMac();  // bytes in address order from the lowest: the last 2 are bits 32-47
  snprintf(boxId, sizeof(boxId), "%02X%02X", (uint8_t)(mac >> 32), (uint8_t)(mac >> 40));
  Serial.printf("Box ID: %s\n", boxId);

  // --- BLE init ---
#ifndef WOKWI  // Wokwi does not simulate Bluetooth; scheduleChar stays null
  BLEDevice::init(String(BLE_NAME "-") + boxId);  // the name goes in the scan response when the packet is full
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());
  BLEService *service = server->createService(SERVICE_UUID);
  scheduleChar = service->createCharacteristic(SCHEDULE_UUID,
                   BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_WRITE);
  scheduleChar->setCallbacks(new ScheduleCallbacks());
  scheduleChar->setValue(scheduleJson.c_str());
  service->start();
  BLEDevice::getAdvertising()->addServiceUUID(SERVICE_UUID);
  BLEDevice::startAdvertising();
  Serial.printf("BLE advertising as \"" BLE_NAME "-%s\"\n", boxId);
#endif

  Serial.println(F("PillPal ready"));
}

unsigned long lastDraw = 0;

void loop() {
  // Serial takes the same JSON as the app, one line at a time, for testing without the phone
  if (Serial.available()) {
    pendingSchedule[Serial.readBytesUntil('\n', pendingSchedule, sizeof(pendingSchedule) - 1)] = 0;
    schedulePending = true;
  }
  if (schedulePending) applySchedule();
  updateBoxes();

  if (millis() - lastDraw >= 500) {  // the clock and countdown only change once a minute; 2 redraws/s keeps the blink in step
    lastDraw = millis();
    if (anyLit() && lastDueSlot >= 0) drawPillScreen();
    else drawHomeScreen();
  }
  delay(20);
}
