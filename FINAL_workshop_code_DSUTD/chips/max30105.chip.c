// Wokwi custom chip: minimal MAX30105 at 0x57 with a synthetic PPG pulse (Wokwi has no pulse-ox part).
// Emulates only what the SparkFun library uses: register file, PART_ID, soft reset, and the 32-sample FIFO.
// Attributes (diagram.json): bpm (default 72), finger (1 = on sensor, 0 = off).
#include "wokwi-api.h"
#include <stdint.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define REG_FIFO_WR 0x04
#define REG_FIFO_RD 0x06
#define REG_FIFO_DATA 0x07
#define REG_MODE 0x09
#define FIFO_N 32
#define SAMPLE_US 40000  // firmware sets 100 Hz with 4x averaging = 25 samples/s

typedef struct {
  uint8_t regs[256];
  uint8_t reg;        // register pointer
  bool want_reg;      // next written byte is the register pointer
  uint32_t red[FIFO_N], ir[FIFO_N];
  uint8_t wr, rd, byte_idx;
  float phase;        // 0..1 within one heartbeat
  uint32_t bpm_attr, finger_attr;
} chip_state_t;

static bool on_connect(void *user_data, uint32_t address, bool read) {
  chip_state_t *c = user_data;
  if (!read) c->want_reg = true;
  return true;
}

static uint8_t on_read(void *user_data) {
  chip_state_t *c = user_data;
  if (c->reg == REG_FIFO_DATA) {  // FIFO reads don't advance the register pointer
    uint32_t v = c->byte_idx < 3 ? c->red[c->rd] : c->ir[c->rd];
    uint8_t b = (v >> (8 * (2 - c->byte_idx % 3))) & 0xFF;
    if (++c->byte_idx == 6) { c->byte_idx = 0; if (c->rd != c->wr) c->rd = (c->rd + 1) % FIFO_N; }
    return b;
  }
  uint8_t v = c->reg == REG_FIFO_WR ? c->wr : c->reg == REG_FIFO_RD ? c->rd : c->regs[c->reg];
  c->reg++;
  return v;
}

static bool on_write(void *user_data, uint8_t data) {
  chip_state_t *c = user_data;
  if (c->want_reg) { c->reg = data; c->want_reg = false; c->byte_idx = 0; return true; }
  if (c->reg == REG_FIFO_WR) c->wr = data % FIFO_N;
  else if (c->reg == REG_FIFO_RD) c->rd = data % FIFO_N;
  else if (c->reg == REG_MODE) data &= ~0x40;  // soft reset completes instantly
  c->regs[c->reg++] = data;
  return true;
}

static void on_sample(void *user_data) {
  chip_state_t *c = user_data;
  float bpm = attr_read(c->bpm_attr);
  c->phase += bpm / 60.0f * (SAMPLE_US / 1e6f);
  if (c->phase >= 1.0f) c->phase -= 1.0f;
  // Fast systolic rise, slow fall; blood absorbs light, so the signal dips on each beat
  float p = c->phase < 0.15f ? c->phase / 0.15f : (1.0f - c->phase) / 0.85f;
  uint32_t r, i;
  if (attr_read(c->finger_attr)) {
    i = 100000 - (uint32_t)(1000 * p);
    r = 80000 - (uint32_t)(440 * p);  // red/IR AC-DC ratio ~0.55 -> SpO2 ~97% in Maxim's formula
  } else {
    i = 2000; r = 1500;  // below the firmware's 50000 finger threshold
  }
  c->red[c->wr] = r; c->ir[c->wr] = i;
  c->wr = (c->wr + 1) % FIFO_N;
  if (c->wr == c->rd) c->rd = (c->rd + 1) % FIFO_N;  // FIFO rollover: drop the oldest sample
}

void chip_init(void) {
  chip_state_t *c = calloc(1, sizeof(chip_state_t));
  c->regs[0xFE] = 0x03;  // revision ID
  c->regs[0xFF] = 0x15;  // part ID the library checks
  c->bpm_attr = attr_init("bpm", 72);
  c->finger_attr = attr_init("finger", 1);

  const i2c_config_t i2c = {
    .address = 0x57,
    .scl = pin_init("SCL", INPUT_PULLUP),
    .sda = pin_init("SDA", INPUT_PULLUP),
    .connect = on_connect,
    .read = on_read,
    .write = on_write,
    .user_data = c,
  };
  i2c_init(&i2c);

  const timer_config_t timer = { .callback = on_sample, .user_data = c };
  timer_start(timer_init(&timer), SAMPLE_US, true);
  printf("MAX30105 sim ready\n");
}
