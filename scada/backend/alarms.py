import logging
from database import insert_alarm
from config import THRESHOLDS

log = logging.getLogger(__name__)

_CHECKS = [
    ("voltage_l1_high",  "voltage_l1",    "high", "voltage_high",   "Tensiune L1 ridicată: {v:.1f}V > {t:.1f}V"),
    ("voltage_l1_low",   "voltage_l1",    "low",  "voltage_low",    "Tensiune L1 scăzută: {v:.1f}V < {t:.1f}V"),
    ("voltage_l2_high",  "voltage_l2",    "high", "voltage_high",   "Tensiune L2 ridicată: {v:.1f}V > {t:.1f}V"),
    ("voltage_l2_low",   "voltage_l2",    "low",  "voltage_low",    "Tensiune L2 scăzută: {v:.1f}V < {t:.1f}V"),
    ("voltage_l3_high",  "voltage_l3",    "high", "voltage_high",   "Tensiune L3 ridicată: {v:.1f}V > {t:.1f}V"),
    ("voltage_l3_low",   "voltage_l3",    "low",  "voltage_low",    "Tensiune L3 scăzută: {v:.1f}V < {t:.1f}V"),
    ("current_l1_high",  "current_l1",    "high", "current_high",   "Curent L1 ridicat: {v:.2f}A > {t:.1f}A"),
    ("current_l2_high",  "current_l2",    "high", "current_high",   "Curent L2 ridicat: {v:.2f}A > {t:.1f}A"),
    ("current_l3_high",  "current_l3",    "high", "current_high",   "Curent L3 ridicat: {v:.2f}A > {t:.1f}A"),
    ("temperature_high", "temperature",   "high", "temperature_high","Temperatură ridicată: {v:.1f}°C > {t:.1f}°C"),
    ("pf_low",           "power_factor",  "low",  "pf_low",         "Factor de putere scăzut: {v:.3f} < {t:.3f}"),
    ("frequency_high",   "frequency",     "high", "frequency_high", "Frecvență ridicată: {v:.2f}Hz > {t:.2f}Hz"),
    ("frequency_low",    "frequency",     "low",  "frequency_low",  "Frecvență scăzută: {v:.2f}Hz < {t:.2f}Hz"),
]


async def check_alarms(device_id: int, data: dict) -> list:
    new_alarms = []
    for alarm_type, field, cond, tkey, tpl in _CHECKS:
        val = data.get(field)
        if val is None:
            continue
        thr = THRESHOLDS[tkey]
        triggered = (cond == "high" and val > thr) or (cond == "low" and val < thr)
        if triggered:
            msg = tpl.format(v=val, t=thr)
            is_new = await insert_alarm(device_id, alarm_type, msg, val, thr)
            if is_new:
                log.warning("Device %d: %s", device_id, msg)
                new_alarms.append({"device_id": device_id, "type": alarm_type,
                                   "message": msg, "value": val, "threshold": thr})
    return new_alarms
