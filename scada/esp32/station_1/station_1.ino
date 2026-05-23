/**
 * SCADA – ESP32 Station 1 – Panou Intrare
 * Hardware: ESP32 + W5500 Ethernet module (SPI)
 *
 * W5500 wiring (SPI):
 *   SCK  → GPIO 18   MOSI → GPIO 23
 *   MISO → GPIO 19   CS   → GPIO  5
 *   RST  → GPIO 26   INT  → not used
 *
 * Libraries (install via Arduino Library Manager):
 *   • Ethernet          by Various
 *   • ArduinoModbus     by Arduino
 *   • ArduinoRS485      by Arduino  (dependency)
 */

#include <SPI.h>
#include <Ethernet.h>
#include <ArduinoModbus.h>

// ── Network ───────────────────────────────────────────────────────────────────
byte     mac[]    = {0xDE, 0xAD, 0xBE, 0xEF, 0xFE, 0x01};
IPAddress ip      (192, 168, 1, 101);
IPAddress gateway (192, 168, 1,   1);
IPAddress subnet  (255, 255, 255, 0);
IPAddress dns_srv (  8,   8,   8, 8);

// ── Pins ──────────────────────────────────────────────────────────────────────
static const int CS_PIN  =  5;
static const int RST_PIN = 26;   // set to -1 if not wired

// ── Modbus register map ───────────────────────────────────────────────────────
enum Reg : int {
  R_V_L1 = 0, R_V_L2, R_V_L3,
  R_I_L1, R_I_L2, R_I_L3,
  R_P, R_Q, R_S,
  R_PF, R_FREQ, R_TEMP,
  R_E_MSW, R_E_LSW,
  R_STATUS,
  NUM_REGS
};
static const int COIL_CB = 0;

// ── Electrical data ───────────────────────────────────────────────────────────
struct Data {
  float  vL1 = 230.0f, vL2 = 230.0f, vL3 = 230.0f;    // V
  float  iL1 = 48.0f,  iL2 = 46.5f,  iL3 = 47.2f;     // A
  float  P   = 32000,  Q   = 5500,   S   = 32468;      // W / VAr / VA
  float  pf  = 0.987f;
  float  freq = 50.0f;
  float  temp = 36.0f;
  double energy_wh = 125000.0;
  bool   cb  = true;
};

Data           data;
EthernetServer srv(502);
float          t   = 0;
unsigned long  lastMs  = 0;
unsigned long  lastEMs = 0;

// ── Helpers ───────────────────────────────────────────────────────────────────
void simulate() {
  t += 0.08f;
  float vn = sinf(t * 0.09f) * 2.0f + (random(-8, 8) * 0.01f);
  data.vL1 = 230.0f + vn;
  data.vL2 = 230.0f + sinf(t * 0.09f + 2.094f) * 2.0f + (random(-8, 8) * 0.01f);
  data.vL3 = 230.0f + sinf(t * 0.09f + 4.189f) * 2.0f + (random(-8, 8) * 0.01f);

  float lf  = 0.82f + sinf(t * 0.04f) * 0.14f;
  data.iL1  = 50.0f * lf + random(-3, 3) * 0.01f;
  data.iL2  = 48.0f * lf + random(-3, 3) * 0.01f;
  data.iL3  = 49.0f * lf + random(-3, 3) * 0.01f;

  data.pf   = 0.96f + sinf(t * 0.02f) * 0.02f;
  data.S    = data.vL1 * data.iL1 + data.vL2 * data.iL2 + data.vL3 * data.iL3;
  data.P    = data.S * data.pf;
  data.Q    = sqrtf(fabsf(data.S * data.S - data.P * data.P));
  data.freq = 50.0f + random(-4, 4) * 0.01f;
  data.temp = 36.0f + sinf(t * 0.007f) * 4.0f;

  unsigned long now = millis();
  if (lastEMs) {
    data.energy_wh += data.P * ((now - lastEMs) / 3600000.0);
  }
  lastEMs = now;
}

void writeRegs() {
  ModbusTCPServer.holdingRegisterWrite(R_V_L1,  (uint16_t)(data.vL1 * 10));
  ModbusTCPServer.holdingRegisterWrite(R_V_L2,  (uint16_t)(data.vL2 * 10));
  ModbusTCPServer.holdingRegisterWrite(R_V_L3,  (uint16_t)(data.vL3 * 10));
  ModbusTCPServer.holdingRegisterWrite(R_I_L1,  (uint16_t)(data.iL1 * 100));
  ModbusTCPServer.holdingRegisterWrite(R_I_L2,  (uint16_t)(data.iL2 * 100));
  ModbusTCPServer.holdingRegisterWrite(R_I_L3,  (uint16_t)(data.iL3 * 100));
  ModbusTCPServer.holdingRegisterWrite(R_P,     (uint16_t)data.P);
  ModbusTCPServer.holdingRegisterWrite(R_Q,     (uint16_t)(int16_t)data.Q);
  ModbusTCPServer.holdingRegisterWrite(R_S,     (uint16_t)data.S);
  ModbusTCPServer.holdingRegisterWrite(R_PF,    (uint16_t)(data.pf   * 1000));
  ModbusTCPServer.holdingRegisterWrite(R_FREQ,  (uint16_t)(data.freq * 100));
  ModbusTCPServer.holdingRegisterWrite(R_TEMP,  (uint16_t)(data.temp * 10));
  uint32_t eInt = (uint32_t)data.energy_wh;
  ModbusTCPServer.holdingRegisterWrite(R_E_MSW, (uint16_t)(eInt >> 16));
  ModbusTCPServer.holdingRegisterWrite(R_E_LSW, (uint16_t)(eInt & 0xFFFF));
  uint16_t st = (data.cb ? 0x01 : 0x00);
  ModbusTCPServer.holdingRegisterWrite(R_STATUS, st);
}

// ── Setup ─────────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  Serial.println("\n=== SCADA ESP32 – Station 1 (Panou Intrare) ===");

  if (RST_PIN >= 0) {
    pinMode(RST_PIN, OUTPUT);
    digitalWrite(RST_PIN, LOW);  delay(100);
    digitalWrite(RST_PIN, HIGH); delay(200);
  }

  SPI.begin(18, 19, 23, CS_PIN);
  Ethernet.init(CS_PIN);
  Ethernet.begin(mac, ip, dns_srv, gateway, subnet);

  if (Ethernet.hardwareStatus() == EthernetNoHardware) {
    Serial.println("[ERROR] W5500 not found – check wiring!");
    while (true) delay(1000);
  }
  Serial.print("IP: "); Serial.println(Ethernet.localIP());

  srv.begin();
  if (!ModbusTCPServer.begin()) {
    Serial.println("[ERROR] Modbus TCP server failed to start!");
    while (true) delay(1000);
  }
  ModbusTCPServer.configureHoldingRegisters(0, NUM_REGS);
  ModbusTCPServer.configureCoils(0, 2);
  ModbusTCPServer.coilWrite(COIL_CB, 1);

  lastEMs = millis();
  Serial.println("Modbus TCP server running on port 502");
}

// ── Loop ──────────────────────────────────────────────────────────────────────
void loop() {
  Ethernet.maintain();

  EthernetClient client = srv.available();
  if (client) {
    ModbusTCPServer.accept(client);
    if (client.connected()) ModbusTCPServer.poll();
  }

  unsigned long now = millis();
  if (now - lastMs >= 1000) {
    lastMs = now;
    simulate();
    // Read CB coil command from SCADA
    int cbCmd = ModbusTCPServer.coilRead(COIL_CB);
    if (cbCmd >= 0) data.cb = (bool)cbCmd;
    writeRegs();

    Serial.printf("[%5lus] V=%.1f/%.1f/%.1f V  I=%.2f/%.2f/%.2f A  "
                  "P=%.0fW  cosφ=%.3f  f=%.2fHz  T=%.1f°C  CB=%s\n",
      now / 1000,
      data.vL1, data.vL2, data.vL3,
      data.iL1, data.iL2, data.iL3,
      data.P, data.pf, data.freq, data.temp,
      data.cb ? "INCHIS" : "DESCHIS");
  }
}
