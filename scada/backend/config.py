from dataclasses import dataclass, field
from typing import List

@dataclass
class DeviceConfig:
    id: int
    name: str
    ip: str
    port: int = 502
    unit_id: int = 1
    description: str = ""

DEVICES: List[DeviceConfig] = [
    DeviceConfig(
        id=1,
        name="Panou Intrare",
        ip="192.168.1.101",
        description="Panou principal de intrare 0.4kV",
    ),
    DeviceConfig(
        id=2,
        name="Feeder Sector A",
        ip="192.168.1.102",
        description="Feeder distribuție Sector A",
    ),
    DeviceConfig(
        id=3,
        name="Feeder Sector B",
        ip="192.168.1.103",
        description="Feeder distribuție Sector B",
    ),
]

DATABASE_PATH = "scada.db"
POLLING_INTERVAL = 2       # seconds between polls
HISTORY_RETENTION_DAYS = 30

# Modbus holding-register addresses (0-based)
REG_VOLTAGE_L1      = 0
REG_VOLTAGE_L2      = 1
REG_VOLTAGE_L3      = 2
REG_CURRENT_L1      = 3
REG_CURRENT_L2      = 4
REG_CURRENT_L3      = 5
REG_ACTIVE_POWER    = 6
REG_REACTIVE_POWER  = 7
REG_APPARENT_POWER  = 8
REG_POWER_FACTOR    = 9
REG_FREQUENCY       = 10
REG_TEMPERATURE     = 11
REG_ENERGY_MSW      = 12
REG_ENERGY_LSW      = 13
REG_STATUS          = 14
NUM_REGISTERS       = 15

# Coil addresses
COIL_CB = 0

# Scaling factors applied when decoding raw registers
VOLTAGE_SCALE      = 0.1    # raw / 10  → Volts
CURRENT_SCALE      = 0.01   # raw / 100 → Amps
PF_SCALE           = 0.001  # raw / 1000 → cos φ
FREQUENCY_SCALE    = 0.01   # raw / 100 → Hz
TEMPERATURE_SCALE  = 0.1    # raw / 10  → °C

# Alarm thresholds
THRESHOLDS = {
    "voltage_high":    250.0,   # V
    "voltage_low":     210.0,   # V
    "current_high":    100.0,   # A
    "temperature_high": 70.0,   # °C
    "pf_low":           0.85,
    "frequency_high":  51.0,    # Hz
    "frequency_low":   49.0,    # Hz
}
