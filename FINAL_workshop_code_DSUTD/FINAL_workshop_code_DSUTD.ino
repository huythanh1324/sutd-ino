/*
  Combined Heart Rate + SpO2 Test Sketch (MAX30105) + OLED Display for ESP32
  SDA = GPIO21, SCL = GPIO22 (MAX30105, I2C)

  Uses the buffer-based algorithm (maxim_heart_rate_and_oxygen_saturation),
  which computes HR and SpO2 together from the same sample buffer.

  OLED (SPI, 7-pin):
  -GND -> GND
  -VCC -> 3.3V
  -D0 (SCK)  -> GPIO 18
  -D1 (MOSI) -> GPIO 23
  -RES       -> GPIO 4
  -DC        -> GPIO 2
  -CS        -> GPIO 5

  BLE: advertises as "PulseOx". Readings are sent as text notifications
  (e.g. "HR=72 bpm SpO2=98%"); view them with the nRF Connect app.

  Pill schedule: the phone app writes JSON to SCHEDULE_UUID, e.g.
    {"now":1730448000,"slots":[{"time":"morning","at":"08:00","blue":1,"red":2}]}
  "now" is the phone's local time (epoch seconds) and sets the clock; "slots"
  is saved to flash. The OLED top line shows the slot that is due right now.

  Pill box lights (pick the hardware with LED_MODE, wiring in LED_WIRING.md):
  box N lights when slot N (its position in the app's list) is due, and stays
  lit until the app writes {"taken":true}. Serial accepts the same JSON lines.
  While it is lit, the OLED alternates (~3 s each) between a "take now" screen
  (Slot N+1, one line per pill with its count) and heart rate / SpO2.
*/

#include <Wire.h>
#include "MAX30105.h"
#include "spo2_algorithm.h"
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <sys/time.h>

MAX30105 particleSensor;

// --- BLE config ---
#define BLE_NAME "PulseOx"
#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"
#define SCHEDULE_UUID       "1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e"

BLECharacteristic *bleChar;
BLECharacteristic *scheduleChar;
char phoneMsg[22] = "";  // last text from phone; 21 chars fit one OLED line

// --- Pill schedule ---
Preferences prefs;
JsonDocument schedule;   // array of slots, loaded from flash
String scheduleJson = "[]";
bool clockSet = false;   // no battery clock: false after every reboot until the app connects
// Written by the BLE task, handled in loop() so `schedule` is only touched by one task.
// shortcut: two writes within ~1 s could overwrite each other; fine for one phone sending occasionally.
char pendingSchedule[513];
volatile bool schedulePending = false;

#define MAX_BOXES 28
bool boxLit[MAX_BOXES];      // box N = slot N in the app's list
bool boxesChanged = false;

// Restart advertising after the phone disconnects so it can reconnect
class ServerCallbacks : public BLEServerCallbacks {
  void onDisconnect(BLEServer *server) { BLEDevice::startAdvertising(); }
};

// Called when the phone writes text to the characteristic
class CharCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) {
    Serial.print(F("Received from phone: "));
    Serial.println(c->getValue().c_str());
    strlcpy(phoneMsg, c->getValue().c_str(), sizeof(phoneMsg));
  }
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
    if (doc["slots"].is<JsonArray>()) {
      scheduleJson = "";
      serializeJson(doc["slots"], scheduleJson);
      prefs.putString("slots", scheduleJson);
      deserializeJson(schedule, scheduleJson);
      Serial.print(F("Schedule saved: "));
      Serial.println(scheduleJson);
      memset(boxLit, 0, sizeof(boxLit));  // box numbers follow the slot order, which may have changed
      boxesChanged = true;
    }
    if (doc["taken"] | false) {
      memset(boxLit, 0, sizeof(boxLit));
      boxesChanged = true;
      Serial.println(F("Boxes off: taken"));
    }
  }
  // The write replaced the value; restore it so the app reads back the saved slots
  if (scheduleChar) scheduleChar->setValue(scheduleJson.c_str());
}

// Index of the slot with the latest "at" <= now; before the first slot of the day, yesterday's last slot.
// -1 when there are no slots.
int currentSlotIndex() {
  time_t t = time(nullptr);
  struct tm tm;
  gmtime_r(&t, &tm);  // "now" was already local time, so no timezone here
  int nowMin = tm.tm_hour * 60 + tm.tm_min;

  int best = -1, latest = -1, bestMin = -1, latestMin = -1, i = 0;
  for (JsonObject s : schedule.as<JsonArray>()) {
    int h = 0, m = 0;
    sscanf(s["at"] | "00:00", "%d:%d", &h, &m);
    int mins = h * 60 + m;
    if (mins <= nowMin && mins > bestMin) { best = i; bestMin = mins; }
    if (mins > latestMin) { latest = i; latestMin = mins; }
    i++;
  }
  return best >= 0 ? best : latest;
}

// OLED top line, e.g. "morning blue1 red2"
String scheduleLine() {
  if (schedule.as<JsonArray>().size() == 0) return F("Pulse Oximeter");
  if (!clockSet) return F("Open app to set time");
  JsonObject s = schedule[currentSlotIndex()].as<JsonObject>();
  String line = s["time"] | "";
  for (JsonPair p : s) {
    if (p.key() == "time" || p.key() == "at") continue;
    line += ' ';
    line += p.key().c_str();
    line += p.value().as<int>();
  }
  return line;  // shortcut: the OLED cuts this at 21 chars; scroll or use 2 lines if boxes get many colors
}

// --- Pill box lights ---
#ifndef LED_MODE
#define LED_MODE 1  // 1 = non-addressable strip as one light (1 MOSFET)
                    // 2 = non-addressable strip, one piece per box (74HC595 + ULN2803)
                    // 3 = addressable WS2812B strip, one LED per box
#endif
#if LED_MODE == 1
#define STRIP_PIN 27   // MOSFET gate
#elif LED_MODE == 2
#define SR_DATA 25     // SER (pin 14) of the first 74HC595
#define SR_CLOCK 33    // SRCLK (pin 11) of all chips
#define SR_LATCH 32    // RCLK (pin 12) of all chips
#define SR_OUTPUTS 32  // 4 chained chips x 8 outputs
#elif LED_MODE == 3
#include <Adafruit_NeoPixel.h>
#define STRIP_PIN 27   // DIN of the first LED
Adafruit_NeoPixel strip(MAX_BOXES, STRIP_PIN, NEO_GRB + NEO_KHZ800);
#else
#error "LED_MODE must be 1, 2 or 3"
#endif
int lastDueSlot = -1;
int pageTick = 0;  // loop count for alternating the OLED screens

void showBoxes() {
#if LED_MODE == 1
  bool any = false;
  for (bool lit : boxLit) any |= lit;
  digitalWrite(STRIP_PIN, any);
#elif LED_MODE == 2
  // The first bit shifted travels to the last chip, so send box 31 first and box 0 (chip 1, QA) last
  for (int i = SR_OUTPUTS - 1; i >= 0; i--) {
    digitalWrite(SR_DATA, i < MAX_BOXES && boxLit[i]);
    digitalWrite(SR_CLOCK, HIGH);
    digitalWrite(SR_CLOCK, LOW);
  }
  digitalWrite(SR_LATCH, HIGH);
  digitalWrite(SR_LATCH, LOW);
#elif LED_MODE == 3
  for (int i = 0; i < MAX_BOXES; i++) strip.setPixelColor(i, boxLit[i] ? strip.Color(0, 255, 0) : 0);
  strip.show();
#endif
}

void setupBoxes() {
#if LED_MODE == 1
  pinMode(STRIP_PIN, OUTPUT);
#elif LED_MODE == 2
  pinMode(SR_DATA, OUTPUT);
  pinMode(SR_CLOCK, OUTPUT);
  pinMode(SR_LATCH, OUTPUT);
#elif LED_MODE == 3
  strip.begin();
  strip.setBrightness(50);  // keeps 28 LEDs well within a USB supply
#endif
  showBoxes();  // all off (74HC595 outputs are random at power-up)
}

// A box lights once when its slot's time arrives and stays lit until "taken"
void updateBoxes() {
  int due = clockSet ? currentSlotIndex() : -1;
  if (due != lastDueSlot) {
    lastDueSlot = due;
    if (due >= 0 && due < MAX_BOXES && !boxLit[due]) {
      boxLit[due] = boxesChanged = true;
      pageTick = 0;  // OLED opens on the "take now" screen
      Serial.printf("Box lit: %d\n", due);
    }
  }
  if (boxesChanged) showBoxes();
  boxesChanged = false;
}

// --- I2C pins (ESP32) ---
#define SDA_PIN 21
#define SCL_PIN 22

// --- OLED (SPI) config ---
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64

#define OLED_MOSI 23
#define OLED_CLK  18
#define OLED_DC    2
#define OLED_CS    5
#define OLED_RESET 4

#ifdef WOKWI  // simulator build (see sim.ps1): Wokwi's SSD1306 is I2C-only, so it shares the sensor's bus
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
#else
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, OLED_MOSI, OLED_CLK, OLED_DC, OLED_RESET, OLED_CS);
#endif

uint32_t irBuffer[100];
uint32_t redBuffer[100];

int32_t bufferLength = 100;
int32_t spo2;
int8_t validSPO2;
int32_t heartRate;
int8_t validHeartRate;

#define MIN_PLAUSIBLE_HR 40
#define MAX_PLAUSIBLE_HR 180
#define MIN_PLAUSIBLE_SPO2 70  // was 90: hid real low readings and uncalibrated boards that read a few % low
#define FINGER_THRESHOLD 50000

bool fingerPresent = false;
byte readLED = 26;

void filterHeartRate() {
  if (heartRate < MIN_PLAUSIBLE_HR || heartRate > MAX_PLAUSIBLE_HR) {
    validHeartRate = 0;
  }
}

void filterSpO2() {
  if (spo2 < MIN_PLAUSIBLE_SPO2) {
    validSPO2 = 0;
  }
}

void checkFingerPresent() {
  // Every sample must be above threshold: a window where the finger lifted even briefly gives garbage HR/SpO2
  uint32_t irMin = irBuffer[0];
  for (byte i = 1; i < bufferLength; i++) if (irBuffer[i] < irMin) irMin = irBuffer[i];

  fingerPresent = (irMin > FINGER_THRESHOLD);
  if (!fingerPresent) {
    validHeartRate = 0;
    validSPO2 = 0;
  }
}

// Maxim's peak finder counts every noise ripple as a beat (height threshold only 30-60 counts,
// beats allowed 0.16 s apart), so HR reads far too high. Feed it a smoothed copy instead.
// Both channels get the same smoothing, so the red/IR ratio used for SpO2 is kept.
// shortcut: 7-sample (0.28 s) average also damps real HR above ~150 bpm; fine at rest, lower SMOOTH_N for exercise.
#define SMOOTH_N 7
uint32_t irSmooth[100], redSmooth[100];

void runAlgorithm() {
  for (int32_t i = 0; i < bufferLength; i++) {
    int32_t a = i - SMOOTH_N / 2 < 0 ? 0 : i - SMOOTH_N / 2;
    int32_t b = i + SMOOTH_N / 2 >= bufferLength ? bufferLength - 1 : i + SMOOTH_N / 2;
    uint32_t si = 0, sr = 0;
    for (int32_t j = a; j <= b; j++) { si += irBuffer[j]; sr += redBuffer[j]; }
    irSmooth[i] = si / (b - a + 1);
    redSmooth[i] = sr / (b - a + 1);
  }
  maxim_heart_rate_and_oxygen_saturation(irSmooth, bufferLength, redSmooth, &spo2, &validSPO2, &heartRate, &validHeartRate);
}

// Median of last 5 valid readings; drops the algorithm's occasional spikes
#define HIST_N 5
int32_t hrHist[HIST_N], spHist[HIST_N];
byte hrCount = 0, spCount = 0, hrIdx = 0, spIdx = 0;

int32_t pushMedian(int32_t *hist, byte &count, byte &idx, int32_t v) {
  hist[idx] = v;
  idx = (idx + 1) % HIST_N;
  if (count < HIST_N) count++;
  int32_t s[HIST_N];
  memcpy(s, hist, count * sizeof(int32_t));
  for (byte i = 1; i < count; i++)  // insertion sort, 5 items
    for (byte j = i; j > 0 && s[j - 1] > s[j]; j--) { int32_t t = s[j]; s[j] = s[j - 1]; s[j - 1] = t; }
  return s[count / 2];
}

// getFIFORed/IR read the sample available() just found; getRed/IR would block for a newer one and skip samples (HR read ~2x high)
// One-time initial fill of the 100-sample buffer
void primeBuffers() {
  for (byte i = 0; i < bufferLength; i++) {
    while (!particleSensor.available()) particleSensor.check();
    redBuffer[i] = particleSensor.getFIFORed();
    irBuffer[i] = particleSensor.getFIFOIR();
    particleSensor.nextSample();
  }
  runAlgorithm();
  filterHeartRate();
  filterSpO2();
  checkFingerPresent();
}

// One "tick": shifts buffer, pulls in 25 new samples, recomputes HR + SpO2
void updateSensorReadings() {
  for (byte i = 25; i < 100; i++) {
    redBuffer[i - 25] = redBuffer[i];
    irBuffer[i - 25] = irBuffer[i];
  }

  for (byte i = 75; i < 100; i++) {
    while (!particleSensor.available()) particleSensor.check();
    digitalWrite(readLED, !digitalRead(readLED));
    redBuffer[i] = particleSensor.getFIFORed();
    irBuffer[i] = particleSensor.getFIFOIR();
    particleSensor.nextSample();
  }

  runAlgorithm();
  filterHeartRate();
  filterSpO2();
  checkFingerPresent();

  if (!fingerPresent) hrCount = spCount = hrIdx = spIdx = 0;  // new finger = fresh history
  if (validHeartRate) heartRate = pushMedian(hrHist, hrCount, hrIdx, heartRate);
  if (validSPO2)      spo2      = pushMedian(spHist, spCount, spIdx, spo2);
}

void setup() {
  Serial.begin(115200);
  delay(1000);

  pinMode(readLED, OUTPUT);
  setupBoxes();

  // --- OLED init ---
  Serial.println(F("Initializing OLED..."));
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {  // address is ignored in SPI mode
    Serial.println(F("SSD1306 OLED not found. Check wiring."));
    while (1) delay(10);
  }
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextWrap(false);  // long lines get cut at the edge instead of spilling onto the next line
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println(F("Initializing sensor..."));
  display.display();

  // --- MAX30105 init ---
  Wire.begin(SDA_PIN, SCL_PIN);

  Serial.println(F("Initializing MAX30105..."));

  while (!particleSensor.begin(Wire, 400000)) { // 400kHz I2C
    Serial.println(F("MAX30105 not found. Check wiring (SDA=21, SCL=22) and power."));
    display.clearDisplay();
    display.setCursor(0, 0);
    display.println(F("Sensor not found!"));
    display.println(F("Check wiring."));
    display.display();
    delay(1000);
  }

  Serial.println(F("MAX30105 found!"));

  prefs.begin("pillbox");
  scheduleJson = prefs.getString("slots", "[]");
  deserializeJson(schedule, scheduleJson);

  // --- BLE init ---
#ifndef WOKWI  // Wokwi does not simulate Bluetooth; bleChar/scheduleChar stay null
  BLEDevice::init(BLE_NAME);
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());
  BLEService *service = server->createService(SERVICE_UUID);
  bleChar = service->createCharacteristic(CHARACTERISTIC_UUID,
              BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY | BLECharacteristic::PROPERTY_WRITE);
  bleChar->setCallbacks(new CharCallbacks());
  bleChar->addDescriptor(new BLE2902());

  scheduleChar = service->createCharacteristic(SCHEDULE_UUID,
                   BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_WRITE);
  scheduleChar->setCallbacks(new ScheduleCallbacks());
  scheduleChar->setValue(scheduleJson.c_str());
  service->start();
  BLEDevice::getAdvertising()->addServiceUUID(SERVICE_UUID);
  BLEDevice::startAdvertising();
  Serial.println(F("BLE advertising as \"" BLE_NAME "\""));
#endif

  display.clearDisplay();
  display.setCursor(0, 0);
  display.println(F("Place finger on"));
  display.println(F("sensor..."));
  display.println();
  display.println(F("BLE: " BLE_NAME));
  display.display();

  byte ledBrightness = 50;
  byte sampleAverage = 4;
  byte ledMode = 2;
  byte sampleRate = 100;
  int pulseWidth = 411;
  int adcRange = 4096;
  particleSensor.setup(ledBrightness, sampleAverage, ledMode, sampleRate, pulseWidth, adcRange);

  primeBuffers();

  Serial.println(F("Starting HR + SpO2 readings..."));
}

// While the due slot's box is lit: "take now" screen for 3 loops (~3 s), then vitals for 3, and so on
bool showPillScreen() {
  bool lit = lastDueSlot >= 0 && lastDueSlot < MAX_BOXES && boxLit[lastDueSlot];
  return lit && (pageTick++ / 3) % 2 == 0;
}

// Slot number as labelled on the box (slot 0 = "Slot 1"), then one numbered line per pill with its count
void drawPillScreen() {
  JsonObject s = schedule[lastDueSlot].as<JsonObject>();
  display.clearDisplay();
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.print(F("TAKE NOW   "));
  display.print(s["at"] | "");
  display.setTextSize(2);
  display.setCursor(0, 10);
  display.printf("Slot %d", lastDueSlot + 1);
  display.setTextSize(1);
  display.setCursor(84, 14);
  display.print(String(s["time"] | "").substring(0, 7));  // slot name, if it fits
  display.drawLine(0, 27, SCREEN_WIDTH - 1, 27, SSD1306_WHITE);

  int total = 0, i = 0;
  for (JsonPair p : s) if (p.key() != "time" && p.key() != "at") total++;
  if (total == 0) {
    display.setCursor(0, 30);
    display.print(F("No pills listed"));
  }
  for (JsonPair p : s) {
    if (p.key() == "time" || p.key() == "at") continue;
    if (i == 3 && total > 4) {  // 4 lines fit under the header
      display.setCursor(0, 54);
      display.printf("+%d more", total - 3);
      break;
    }
    display.setCursor(0, 30 + 8 * i);
    display.printf("%d. %-13.13s x%d", ++i, p.key().c_str(), p.value().as<int>());
  }
  display.display();
}

void loop() {
  updateSensorReadings();
  // Serial takes the same JSON as the app, one line at a time, for testing without the phone
  if (Serial.available()) {
    pendingSchedule[Serial.readBytesUntil('\n', pendingSchedule, sizeof(pendingSchedule) - 1)] = 0;
    schedulePending = true;
  }
  if (schedulePending) applySchedule();
  updateBoxes();

  Serial.print(F("finger="));
  Serial.print(fingerPresent);

  // Signal level check: aim ~80k-200k with finger; near 262143 = saturated (lower ledBrightness or adcRange=16384), <50k = too weak (raise ledBrightness)
  Serial.print(F(" IR="));
  Serial.print(irBuffer[99]);
  Serial.print(F(" RED="));
  Serial.print(redBuffer[99]);

  Serial.print(F(" HR="));
  if (validHeartRate) {
    Serial.print(heartRate);
    Serial.print(F(" bpm"));
  } else {
    Serial.print(F("--"));
  }

  Serial.print(F(" SpO2="));
  if (validSPO2) {
    Serial.print(spo2);
    Serial.println(F("%"));
  } else {
    Serial.println(F("--"));
  }

  // --- Send to phone over BLE ---
  char msg[32];
  if (!fingerPresent) {
    snprintf(msg, sizeof(msg), "No finger");
  } else {
    char hr[8] = "--", sp[8] = "--";
    if (validHeartRate) snprintf(hr, sizeof(hr), "%ld", (long)heartRate);
    if (validSPO2) snprintf(sp, sizeof(sp), "%ld", (long)spo2);
    snprintf(msg, sizeof(msg), "HR=%s bpm SpO2=%s%%", hr, sp);
  }
  if (bleChar) {
    bleChar->setValue((uint8_t *)msg, strlen(msg));
    bleChar->notify();
  }

  // --- Update OLED ---
  if (showPillScreen()) {
    drawPillScreen();
    return;
  }
  display.clearDisplay();
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println(scheduleLine());
  display.drawLine(0, 10, SCREEN_WIDTH - 1, 10, SSD1306_WHITE);

  if (!fingerPresent) {
    display.setTextSize(2);
    display.setCursor(0, 20);
    display.println(F("No finger"));
    display.println(F("founded"));
  } else {
    display.setTextSize(1);
    display.setCursor(0, 18);
    display.print(F("HR: "));
    display.setTextSize(2);
    display.setCursor(30, 16);
    if (validHeartRate) {
      display.print(heartRate);
      display.println(F(" bpm"));
    } else {
      display.println(F("--"));
    }

    display.setTextSize(1);
    display.setCursor(0, 42);
    display.print(F("SpO2:"));
    display.setTextSize(2);
    display.setCursor(40, 40);
    if (validSPO2) {
      display.print(spo2);
      display.println(F("%"));
    } else {
      display.println(F("--"));
    }
  }

  // Bottom line: last message from phone
  display.setTextSize(1);
  display.setCursor(0, 56);
  display.print(phoneMsg);
  display.display();
}
