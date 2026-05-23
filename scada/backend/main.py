"""SCADA backend – FastAPI + WebSocket + Modbus TCP polling."""
import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Dict, List

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from alarms import check_alarms
from config import DEVICES, POLLING_INTERVAL, DeviceConfig
from database import (
    acknowledge_alarm, cleanup_old_data, get_active_alarms,
    get_history, init_db, insert_reading,
)
from modbus_client import ModbusDeviceClient

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger(__name__)

FRONTEND_DIR = Path(__file__).parent.parent / "frontend"

# ── runtime state ─────────────────────────────────────────────────────────────
clients:   Dict[int, ModbusDeviceClient] = {}
live_data: Dict[int, dict]               = {}
online:    Dict[int, bool]               = {}
sockets:   List[WebSocket]               = []


async def broadcast(msg: dict):
    dead = []
    for ws in sockets:
        try:
            await ws.send_json(msg)
        except Exception:
            dead.append(ws)
    for ws in dead:
        sockets.remove(ws)


async def poll_loop():
    while True:
        for dev in DEVICES:
            c   = clients[dev.id]
            was = online.get(dev.id, False)
            d   = await c.read_data()

            if d is not None:
                online[dev.id]    = True
                live_data[dev.id] = d
                await insert_reading(dev.id, d)
                new_alarms = await check_alarms(dev.id, d)
                await broadcast({
                    "type":       "data",
                    "device_id":  dev.id,
                    "ts":         datetime.now().isoformat(),
                    "data":       d,
                    "new_alarms": new_alarms,
                })
                if not was:
                    await broadcast({"type": "status", "device_id": dev.id, "online": True})
            else:
                online[dev.id] = False
                if was:
                    log.warning("Device %d (%s) went offline", dev.id, dev.ip)
                    await broadcast({"type": "status", "device_id": dev.id, "online": False})

        await asyncio.sleep(POLLING_INTERVAL)


async def cleanup_loop():
    while True:
        await asyncio.sleep(3600)
        await cleanup_old_data()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    for dev in DEVICES:
        c = ModbusDeviceClient(dev.ip, dev.port, dev.unit_id)
        clients[dev.id] = c
        online[dev.id]  = False
        await c.connect()

    t1 = asyncio.create_task(poll_loop())
    t2 = asyncio.create_task(cleanup_loop())
    log.info("SCADA server started – polling %d devices every %ds", len(DEVICES), POLLING_INTERVAL)
    yield
    t1.cancel(); t2.cancel()
    for c in clients.values():
        await c.disconnect()
    log.info("SCADA server stopped")


app = FastAPI(title="SCADA Statie Electrica", version="1.0.0", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


# ── HTTP endpoints ─────────────────────────────────────────────────────────────

@app.get("/")
async def root():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/api/devices")
async def api_devices():
    return [
        {
            "id":          dev.id,
            "name":        dev.name,
            "ip":          dev.ip,
            "description": dev.description,
            "online":      online.get(dev.id, False),
            "data":        live_data.get(dev.id),
        }
        for dev in DEVICES
    ]


@app.get("/api/devices/{device_id}/history")
async def api_history(device_id: int, hours: int = 24):
    return await get_history(device_id, hours)


@app.get("/api/alarms")
async def api_alarms():
    return await get_active_alarms()


@app.post("/api/alarms/{alarm_id}/ack")
async def api_ack_alarm(alarm_id: int):
    await acknowledge_alarm(alarm_id)
    await broadcast({"type": "alarm_ack", "alarm_id": alarm_id})
    return {"ok": True}


@app.post("/api/devices/{device_id}/control")
async def api_control(device_id: int, body: dict):
    c = clients.get(device_id)
    if not c:
        raise HTTPException(404, "Device not found")
    cmd = body.get("command", "")
    if cmd == "cb_close":
        ok = await c.write_cb(True)
    elif cmd == "cb_open":
        ok = await c.write_cb(False)
    else:
        raise HTTPException(400, f"Unknown command: {cmd}")
    return {"ok": ok, "command": cmd}


# ── WebSocket ──────────────────────────────────────────────────────────────────

@app.websocket("/ws")
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    sockets.append(websocket)
    # Send full initial state
    await websocket.send_json({
        "type": "init",
        "devices": [
            {
                "id":          dev.id,
                "name":        dev.name,
                "ip":          dev.ip,
                "description": dev.description,
                "online":      online.get(dev.id, False),
                "data":        live_data.get(dev.id),
            }
            for dev in DEVICES
        ],
        "alarms": await get_active_alarms(),
    })
    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)
            if msg.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        if websocket in sockets:
            sockets.remove(websocket)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8080, reload=False)
