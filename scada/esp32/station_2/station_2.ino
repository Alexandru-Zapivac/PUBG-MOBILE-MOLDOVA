/**
 * SCADA – ESP32 Station 2 – Feeder Sector A
 * Hardware: ESP32 + W5500 Ethernet module (SPI)
 * IP: 192.168.1.102   MAC: DE:AD:BE:EF:FE:02
 */

#include <SPI.h>
#include <Ethernet.h>
#include <ArduinoModbus.h>

byte     mac[]    = {0xDE, 0xAD, 0xBE, 0xEF, 0xFE, 0x02};
IPAddress ip      (192, 168, 1, 102);
IPAddress gateway (192, 168, 1,   1);
IPAddress subnet  (255, 255, 255, 0);
IPAddress dns_srv (  8,   8,   8, 8);

static const int CS_PIN  =  5;
static const int RST_PIN = 26;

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

struct Data {
  float  vL1 = 228.0f, vL2 = 228.5f, vL3 = 228.2f;
  float  iL1 = 23.0f,  iL2 = 22.5f,  iL3 = 22.8f;
  float  P   = 14500,  Q   = 2800,   S   = 14767;
  float  pf  = 0.982f;
  float  freq = 50.0f;
  float  temp = 32.0f;
  double energy_wh = 62000.0;
  bool   cb  = true;
};

Data           data;
EthernetServer srv(502);
float          t   = 1.5f;     // phase offset vs station 1
unsigned long  lastMs  = 0;
unsigned long  lastEMs = 0;

void simulate() {
  t += 0.08f;
  float vn = sinf(t * 0.09f) * 1.8f + (random(-6, 6) * 0.01f);
  data.vL1 = 228.0f + vn;
  data.vL2 = 228.0f + sinf(t * 0.09f + 2.094f) * 1.8f + (random(-6, 6) * 0.01f);
  data.vL3 = 228.0f + sinf(t * 0.09f + 4.189f) * 1.8f + (random(-6, 6) * 0.01f);

  float lf  = 0.78f + sinf(t * 0.05f) * 0.12f;
  data.iL1  = 24.0f * lf + random(-2, 2) * 0.01f;
  data.iL2  = 23.0f * lf + random(-2, 2) * 0.01f;
  data.iL3  = 23.5f * lf + random(-2, 2) * 0.01f;

  data.pf   = 0.97f + sinf(t * 0.03f) * 0.015f;
  data.S    = data.vL1 * data.iL1 + data.vL2 * data.iL2 + data.vL3 * data.iL3;
  data.P    = data.S * data.pf;
  data.Q    = sqrtf(fabsf(data.S * data.S - data.P * data.P));
  data.freq = 50.0f + random(-4, 4) * 0.01f;
  data.temp = 32.0f + sinf(t * 0.006f) * 3.5f;

  unsigned long now = millis();
  if (lastEMs) data.energy_wh += data.P * ((now - lastEMs) / 3600000.0);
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
  ModbusTCPServer.holdingRegisterWrite(R_STATUS, (data.cb ? 0x01 : 0x00));
}

void setup() {
  Serial.begin(115200);
  Serial.println("\n=== SCADA ESP32 – Station 2 (Feeder Sector A) ===");

  if (RST_PIN >= 0) {
    pinMode(RST_PIN, OUTPUT);
    digitalWrite(RST_PIN, LOW);  delay(100);
    digitalWrite(RST_PIN, HIGH); delay(200);
  }
  SPI.begin(18, 19, 23, CS_PIN);
  Ethernet.init(CS_PIN);
  Ethernet.begin(mac, ip, dns_srv, gateway, subnet);

  if (Ethernet.hardwareStatus() == EthernetNoHardware) {
    Serial.println("[ERROR] W5500 not found!");
    while (true) delay(1000);
  }
  Serial.print("IP: "); Serial.println(Ethernet.localIP());

  srv.begin();
  if (!ModbusTCPServer.begin()) {
    Serial.println("[ERROR] Modbus TCP server failed!");
    while (true) delay(1000);
  }
  ModbusTCPServer.configureHoldingRegisters(0, NUM_REGS);
  ModbusTCPServer.configureCoils(0, 2);
  ModbusTCPServer.coilWrite(COIL_CB, 1);

  lastEMs = millis();
  Serial.println("Modbus TCP server running on port 502");
}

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
