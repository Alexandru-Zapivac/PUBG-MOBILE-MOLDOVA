import aiosqlite
from datetime import datetime, timedelta
from config import DATABASE_PATH, HISTORY_RETENTION_DAYS

_DDL = """
CREATE TABLE IF NOT EXISTS readings (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp     DATETIME DEFAULT CURRENT_TIMESTAMP,
    device_id     INTEGER NOT NULL,
    voltage_l1    REAL, voltage_l2 REAL, voltage_l3 REAL,
    current_l1    REAL, current_l2 REAL, current_l3 REAL,
    active_power  REAL, reactive_power REAL, apparent_power REAL,
    power_factor  REAL, frequency REAL, temperature REAL,
    energy_kwh    REAL, cb_status INTEGER, alarm_status INTEGER
);
CREATE INDEX IF NOT EXISTS idx_dev_ts ON readings(device_id, timestamp);

CREATE TABLE IF NOT EXISTS alarms (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp     DATETIME DEFAULT CURRENT_TIMESTAMP,
    device_id     INTEGER NOT NULL,
    alarm_type    TEXT NOT NULL,
    message       TEXT,
    value         REAL,
    threshold     REAL,
    acknowledged  INTEGER DEFAULT 0,
    ack_at        DATETIME
);
"""

async def init_db():
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.executescript(_DDL)
        await db.commit()

async def insert_reading(device_id: int, d: dict):
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute(
            """INSERT INTO readings
               (device_id,voltage_l1,voltage_l2,voltage_l3,
                current_l1,current_l2,current_l3,
                active_power,reactive_power,apparent_power,
                power_factor,frequency,temperature,energy_kwh,
                cb_status,alarm_status)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (device_id,
             d.get("voltage_l1"), d.get("voltage_l2"), d.get("voltage_l3"),
             d.get("current_l1"), d.get("current_l2"), d.get("current_l3"),
             d.get("active_power"), d.get("reactive_power"), d.get("apparent_power"),
             d.get("power_factor"), d.get("frequency"), d.get("temperature"),
             d.get("energy_kwh"), d.get("cb_status"), d.get("alarm_status")),
        )
        await db.commit()

async def get_history(device_id: int, hours: int = 24) -> list:
    cutoff = (datetime.now() - timedelta(hours=hours)).isoformat()
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM readings WHERE device_id=? AND timestamp>=? ORDER BY timestamp ASC",
            (device_id, cutoff),
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

async def get_active_alarms() -> list:
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM alarms WHERE acknowledged=0 ORDER BY timestamp DESC"
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

async def insert_alarm(device_id: int, alarm_type: str, message: str, value: float, threshold: float) -> bool:
    async with aiosqlite.connect(DATABASE_PATH) as db:
        async with db.execute(
            "SELECT id FROM alarms WHERE device_id=? AND alarm_type=? AND acknowledged=0",
            (device_id, alarm_type),
        ) as cur:
            if await cur.fetchone():
                return False
        await db.execute(
            "INSERT INTO alarms(device_id,alarm_type,message,value,threshold) VALUES(?,?,?,?,?)",
            (device_id, alarm_type, message, value, threshold),
        )
        await db.commit()
        return True

async def acknowledge_alarm(alarm_id: int):
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute(
            "UPDATE alarms SET acknowledged=1, ack_at=CURRENT_TIMESTAMP WHERE id=?",
            (alarm_id,),
        )
        await db.commit()

async def cleanup_old_data():
    cutoff = (datetime.now() - timedelta(days=HISTORY_RETENTION_DAYS)).isoformat()
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute("DELETE FROM readings WHERE timestamp<?", (cutoff,))
        await db.commit()
