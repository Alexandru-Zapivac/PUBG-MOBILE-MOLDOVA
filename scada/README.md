# SCADA – Statie Electrica 0.4kV

Aplicatie SCADA pentru monitorizarea si controlul unei statii electrice cu 3 panouri,
fiecare avand un microcontroller **ESP32 + Ethernet W5500** ca RTU.

---

## Arhitectura sistemului

```
LAPTOP (192.168.1.100)                    SWITCH ETHERNET
┌─────────────────────┐                  ┌───────────────────┐
│  Server SCADA       │                  │                   │
│  Python FastAPI     │◄─── Ethernet ───►│  Port 1 – Laptop  │
│  http://localhost:  │                  │  Port 2 – ESP32#1 │
│          8080       │                  │  Port 3 – ESP32#2 │
│  Dashboard web      │                  │  Port 4 – ESP32#3 │
└─────────────────────┘                  └───────────────────┘
                                              │       │       │
                                         ESP32#1  ESP32#2  ESP32#3
                                         .101     .102     .103
                                      [Panou    [Feeder  [Feeder
                                       Intrare]  Sect.A]  Sect.B]
```

**Protocol comunicatie:** Modbus TCP (port 502) – standard industrial

---

## Configuratie retea

| Dispozitiv       | IP              | Rol                  |
|------------------|-----------------|----------------------|
| Laptop SCADA     | 192.168.1.100   | Server SCADA         |
| ESP32 Station 1  | 192.168.1.101   | Panou Intrare        |
| ESP32 Station 2  | 192.168.1.102   | Feeder Sector A      |
| ESP32 Station 3  | 192.168.1.103   | Feeder Sector B      |
| Gateway/Switch   | 192.168.1.1     | –                    |
| Masca retea      | 255.255.255.0   | /24                  |

> **Important:** Configurati IP static pe laptop (192.168.1.100/24).

---

## Structura proiect

```
scada/
├── backend/
│   ├── main.py          # Server FastAPI + WebSocket
│   ├── config.py        # IP-uri dispozitive, praguri alarme
│   ├── modbus_client.py # Client Modbus TCP (pymodbus)
│   ├── database.py      # SQLite – stocare masuratori si alarme
│   ├── alarms.py        # Motor alarme
│   └── requirements.txt
├── frontend/
│   ├── index.html       # Dashboard SCADA single-page
│   ├── css/style.css    # Tema dark industriala
│   └── js/
│       ├── app.js       # Logica principala + WebSocket client
│       ├── charts.js    # Grafice Chart.js (tendinte istorice)
│       └── diagram.js   # Schema monofilara SVG animata
├── esp32/
│   ├── station_1/station_1.ino  # Panou Intrare  – IP 192.168.1.101
│   ├── station_2/station_2.ino  # Feeder Sector A – IP 192.168.1.102
│   └── station_3/station_3.ino  # Feeder Sector B – IP 192.168.1.103
├── install.sh / install.bat
├── start.sh   / start.bat
└── README.md
```

---

## Instalare si pornire (Laptop)

### Linux / macOS
```bash
cd scada
chmod +x install.sh start.sh
./install.sh
./start.sh
```

### Windows
```
scada\install.bat
scada\start.bat
```

Deschideti browser: **http://localhost:8080**

---

## Hardware ESP32

### Componente necesare (per ESP32)
- ESP32 Development Board (30-pin sau 38-pin)
- Modul Ethernet W5500 (SPI)
- Cablu Ethernet Cat5e/Cat6
- Sursa 5V / 1A

### Conectare W5500 la ESP32

| W5500 Pin | ESP32 GPIO | Descriere       |
|-----------|-----------|-----------------|
| VCC       | 3.3V      | Alimentare      |
| GND       | GND       | Masa            |
| SCK       | GPIO 18   | SPI Clock       |
| MOSI      | GPIO 23   | SPI Data OUT    |
| MISO      | GPIO 19   | SPI Data IN     |
| CS / SS   | GPIO 5    | Chip Select     |
| RST       | GPIO 26   | Reset (optional)|

### Programare Arduino IDE

1. Adaugati **ESP32** in Board Manager:
   `https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json`
2. Instalati biblioteci (Tools → Manage Libraries):
   - `Ethernet` by Various
   - `ArduinoModbus` by Arduino
   - `ArduinoRS485` by Arduino
3. Selectati board: **ESP32 Dev Module**
4. Deschideti sketch-ul corespunzator din `esp32/station_X/`
5. Upload

---

## Registri Modbus (Holding Registers, FC=03)

| Adresa | Marime           | Scalaре  | Exemplu              |
|--------|------------------|----------|----------------------|
| 0      | Tensiune L1      | ÷ 10     | 2301 = 230.1 V       |
| 1      | Tensiune L2      | ÷ 10     |                      |
| 2      | Tensiune L3      | ÷ 10     |                      |
| 3      | Curent L1        | ÷ 100    | 4550 = 45.50 A       |
| 4      | Curent L2        | ÷ 100    |                      |
| 5      | Curent L3        | ÷ 100    |                      |
| 6      | Putere activa P  | W (int)  | 32000 = 32000 W      |
| 7      | Putere reactiva Q| VAr int16| semnat               |
| 8      | Putere aparenta S| VA (int) |                      |
| 9      | Factor putere    | ÷ 1000   | 987 = 0.987          |
| 10     | Frecventa        | ÷ 100    | 5003 = 50.03 Hz      |
| 11     | Temperatura      | ÷ 10     | 356 = 35.6 °C        |
| 12     | Energie MSW      | Wh/1000  | 32-bit split         |
| 13     | Energie LSW      |          |                      |
| 14     | Status           | bitmask  | bit0=CB, bit1=Alarm  |

**Coils (FC=01/05):**
| Adresa | Descriere                    |
|--------|------------------------------|
| 0      | Comanda intreruptor (1=inchis)|

---

## Funcționalitati dashboard

| Functie                    | Descriere                                        |
|----------------------------|--------------------------------------------------|
| Schema monofilara animata  | SVG cu starea in timp real a intreruptoarelor   |
| Masuratori live            | Tensiuni, curenti, puteri, frecventa, temperatura|
| Control intreruptor        | Inchide/Deschide CB de la browser               |
| Alarme automate            | Depasire praguri cu notificare si ACK           |
| Grafice tendinte           | Date istorice 24h pe 5 metrici                  |
| Stocare SQLite             | 30 zile retentie masuratori                     |
| WebSocket real-time        | Actualizare la fiecare 2 secunde                |

---

## Modificare configuratie

Editati `backend/config.py` pentru a schimba:
- IP-urile ESP32 (`DEVICES`)
- Intervalul de interogare (`POLLING_INTERVAL`)
- Pragurile de alarma (`THRESHOLDS`)
- Retentia istoricului (`HISTORY_RETENTION_DAYS`)

---

## API REST

| Endpoint                              | Metoda | Descriere               |
|---------------------------------------|--------|-------------------------|
| `/api/devices`                        | GET    | Lista dispozitive + date|
| `/api/devices/{id}/history?hours=24`  | GET    | Istoricul masuratorilor |
| `/api/alarms`                         | GET    | Alarme active           |
| `/api/alarms/{id}/ack`                | POST   | Confirmare alarma       |
| `/api/devices/{id}/control`           | POST   | Comanda intreruptor     |
| `/ws`                                 | WS     | Stream date real-time   |
