import logging
from pymodbus.client import AsyncModbusTcpClient
from config import (
    NUM_REGISTERS,
    VOLTAGE_SCALE, CURRENT_SCALE, PF_SCALE, FREQUENCY_SCALE, TEMPERATURE_SCALE,
)

log = logging.getLogger(__name__)


class ModbusDeviceClient:
    def __init__(self, ip: str, port: int = 502, unit_id: int = 1):
        self.ip = ip
        self.port = port
        self.unit_id = unit_id
        self._client: AsyncModbusTcpClient | None = None
        self.online = False

    async def connect(self) -> bool:
        try:
            self._client = AsyncModbusTcpClient(host=self.ip, port=self.port, timeout=3)
            self.online = await self._client.connect()
            if self.online:
                log.info("Connected to %s:%d", self.ip, self.port)
        except Exception as exc:
            log.warning("Cannot connect to %s: %s", self.ip, exc)
            self.online = False
        return self.online

    async def disconnect(self):
        if self._client:
            self._client.close()
        self.online = False

    async def read_data(self) -> dict | None:
        if not self.online:
            await self.connect()
        if not self.online:
            return None

        try:
            result = await self._client.read_holding_registers(
                address=0, count=NUM_REGISTERS, slave=self.unit_id
            )
            if result.isError():
                log.error("Modbus error from %s: %s", self.ip, result)
                self.online = False
                return None

            r = result.registers
            raw_rp = r[7]
            reactive_power = raw_rp - 65536 if raw_rp > 32767 else raw_rp

            energy_wh = (r[12] << 16) | r[13]
            status = r[14]

            return {
                "voltage_l1":     round(r[0]  * VOLTAGE_SCALE,     1),
                "voltage_l2":     round(r[1]  * VOLTAGE_SCALE,     1),
                "voltage_l3":     round(r[2]  * VOLTAGE_SCALE,     1),
                "current_l1":     round(r[3]  * CURRENT_SCALE,     2),
                "current_l2":     round(r[4]  * CURRENT_SCALE,     2),
                "current_l3":     round(r[5]  * CURRENT_SCALE,     2),
                "active_power":   r[6],
                "reactive_power": reactive_power,
                "apparent_power": r[8],
                "power_factor":   round(r[9]  * PF_SCALE,          3),
                "frequency":      round(r[10] * FREQUENCY_SCALE,   2),
                "temperature":    round(r[11] * TEMPERATURE_SCALE, 1),
                "energy_kwh":     round(energy_wh / 1000.0,        3),
                "cb_status":      bool(status & 0x01),
                "alarm_status":   bool(status & 0x02),
            }
        except Exception as exc:
            log.error("Read error from %s: %s", self.ip, exc)
            self.online = False
            return None

    async def write_cb(self, closed: bool) -> bool:
        if not self.online:
            await self.connect()
        if not self.online:
            return False
        try:
            result = await self._client.write_coil(address=0, value=closed, slave=self.unit_id)
            return not result.isError()
        except Exception as exc:
            log.error("Write coil error on %s: %s", self.ip, exc)
            return False
