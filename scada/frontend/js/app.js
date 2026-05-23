/* SCADA main application – WebSocket client & UI */
"use strict";

// ── State ─────────────────────────────────────────────────────────────────────
const state = {
  devices: {},   // id → { name, ip, description, online, data }
  alarms:  [],   // active alarms from server
};

// ── WebSocket ─────────────────────────────────────────────────────────────────
let ws;
let wsRetryDelay = 2000;

function connectWS() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${proto}://${location.host}/ws`);

  ws.onopen = () => {
    setWSDot(true);
    wsRetryDelay = 2000;
    startPing();
  };

  ws.onclose = () => {
    setWSDot(false);
    setTimeout(connectWS, wsRetryDelay);
    wsRetryDelay = Math.min(wsRetryDelay * 1.5, 30000);
  };

  ws.onerror = () => ws.close();

  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    handleMessage(msg);
  };
}

function startPing() {
  setInterval(() => {
    if (ws.readyState === WebSocket.OPEN)
      ws.send(JSON.stringify({type:"ping"}));
  }, 15000);
}

function setWSDot(ok) {
  const dot   = document.getElementById("ws-dot");
  const label = document.getElementById("ws-label");
  dot.classList.toggle("ok", ok);
  if (label) label.textContent = ok ? "Conectat" : "Deconectat";
}

// ── Message handler ───────────────────────────────────────────────────────────
function handleMessage(msg) {
  switch (msg.type) {
    case "init":
      for (const dev of msg.devices) {
        state.devices[dev.id] = dev;
        ensureDeviceCard(dev);
        updateDeviceCard(dev.id, dev.online, dev.data);
        updateSLD(dev.id, dev.data, dev.online, dev.data?.cb_status ?? true);
      }
      state.alarms = msg.alarms || [];
      renderAlarms();
      updateSLDTotals(Object.fromEntries(
        Object.entries(state.devices).map(([id, d]) => [id, d.data])
      ));
      break;

    case "data":
      if (!state.devices[msg.device_id]) return;
      state.devices[msg.device_id].data   = msg.data;
      state.devices[msg.device_id].online = true;
      updateDeviceCard(msg.device_id, true, msg.data);
      updateSLD(msg.device_id, msg.data, true, msg.data.cb_status);
      updateSLDTotals(Object.fromEntries(
        Object.entries(state.devices).map(([id, d]) => [id, d.data])
      ));
      if (msg.new_alarms && msg.new_alarms.length) {
        for (const a of msg.new_alarms) state.alarms.unshift(a);
        renderAlarms();
        flashAlarmBanner();
      }
      break;

    case "status": {
      const dev = state.devices[msg.device_id];
      if (!dev) return;
      dev.online = msg.online;
      updateDeviceCard(msg.device_id, msg.online, dev.data);
      updateSLD(msg.device_id, dev.data, msg.online, dev.data?.cb_status ?? true);
      break;
    }

    case "alarm_ack":
      state.alarms = state.alarms.filter(a => a.id !== msg.alarm_id);
      renderAlarms();
      break;
  }
}

// ── Device cards ──────────────────────────────────────────────────────────────
function ensureDeviceCard(dev) {
  if (document.getElementById(`card-${dev.id}`)) return;
  const panel = document.getElementById("devices-panel");
  const card  = document.createElement("div");
  card.className = "device-card offline";
  card.id        = `card-${dev.id}`;
  card.innerHTML = `
    <div class="card-header">
      <span class="status-dot" id="sdot-${dev.id}"></span>
      <h3>${dev.name.toUpperCase()}</h3>
      <span class="device-ip">${dev.ip}</span>
    </div>
    <div class="card-body" id="cbody-${dev.id}">
      <div style="color:var(--text-muted);font-size:11px">Așteptare date...</div>
    </div>`;
  panel.appendChild(card);
}

function phaseClass(val, low, high) {
  if (val === undefined || val === null) return "";
  if (val > high || val < low) return "alarm";
  const margin = (high - low) * 0.1;
  if (val > high - margin || val < low + margin) return "warn";
  return "";
}

function updateDeviceCard(id, online, data) {
  const card = document.getElementById(`card-${id}`);
  const dot  = document.getElementById(`sdot-${id}`);
  const body = document.getElementById(`cbody-${id}`);
  if (!card) return;

  card.classList.toggle("offline", !online);
  dot?.classList.toggle("online", online);

  if (!data) return;

  const vc = (v) => phaseClass(v, 210, 250);
  const ic = (v) => v > 100 ? "alarm" : v > 85 ? "warn" : "";

  card.classList.toggle("alarm",
    vc(data.voltage_l1) === "alarm" || ic(data.current_l1) === "alarm");

  const cbBadge = data.cb_status
    ? `<span class="cb-status-badge closed">INCHIS</span>`
    : `<span class="cb-status-badge open">DESCHIS</span>`;

  body.innerHTML = `
    <!-- Voltages -->
    <div class="phase-row">
      <span class="phase-label">U(V)</span>
      <span class="phase-val ${vc(data.voltage_l1)}">L1 ${data.voltage_l1?.toFixed(1)}</span>
      <span class="phase-val ${vc(data.voltage_l2)}">L2 ${data.voltage_l2?.toFixed(1)}</span>
      <span class="phase-val ${vc(data.voltage_l3)}">L3 ${data.voltage_l3?.toFixed(1)}</span>
    </div>
    <!-- Currents -->
    <div class="phase-row">
      <span class="phase-label">I(A)</span>
      <span class="phase-val ${ic(data.current_l1)}">L1 ${data.current_l1?.toFixed(2)}</span>
      <span class="phase-val ${ic(data.current_l2)}">L2 ${data.current_l2?.toFixed(2)}</span>
      <span class="phase-val ${ic(data.current_l3)}">L3 ${data.current_l3?.toFixed(2)}</span>
    </div>
    <!-- Metrics -->
    <div class="metrics-grid">
      <div class="metric"><span class="metric-label">P activ</span>   <span class="metric-value">${(data.active_power/1000).toFixed(2)} kW</span></div>
      <div class="metric"><span class="metric-label">Q reactiv</span> <span class="metric-value">${(data.reactive_power/1000).toFixed(2)} kVAr</span></div>
      <div class="metric"><span class="metric-label">cos φ</span>     <span class="metric-value">${data.power_factor?.toFixed(3)}</span></div>
      <div class="metric"><span class="metric-label">Frecv.</span>    <span class="metric-value">${data.frequency?.toFixed(2)} Hz</span></div>
      <div class="metric"><span class="metric-label">Temper.</span>   <span class="metric-value">${data.temperature?.toFixed(1)} °C</span></div>
      <div class="metric"><span class="metric-label">Energie</span>   <span class="metric-value">${data.energy_kwh?.toFixed(1)} kWh</span></div>
    </div>
    <!-- Circuit breaker -->
    <div class="cb-row">
      <span class="cb-label">Întreruptor</span>
      ${cbBadge}
      <button class="btn btn-close" onclick="sendCBCmd(${id},'cb_close')">INCHIDE</button>
      <button class="btn btn-open"  onclick="sendCBCmd(${id},'cb_open')">DESCHIDE</button>
      <button class="btn btn-chart" onclick="openChartModal(${id},'${state.devices[id]?.name}')">&#9200;</button>
    </div>`;
}

async function sendCBCmd(deviceId, command) {
  try {
    const r = await fetch(`/api/devices/${deviceId}/control`, {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({command}),
    });
    const j = await r.json();
    if (!j.ok) alert(`Comanda eșuată: ${command}`);
  } catch (e) {
    alert("Eroare comunicare cu serverul SCADA.");
  }
}

// ── Alarms ────────────────────────────────────────────────────────────────────
function renderAlarms() {
  const list  = document.getElementById("alarm-list");
  const count = document.getElementById("alarm-count");
  const n     = state.alarms.length;

  count.textContent = n;
  count.classList.toggle("visible", n > 0);

  if (!n) {
    list.innerHTML = `<div class="no-alarms">Nu există alarme active.</div>`;
    return;
  }

  list.innerHTML = state.alarms.map(a => {
    const dev  = state.devices[a.device_id];
    const name = dev?.name || `D${a.device_id}`;
    const ts   = a.timestamp ? new Date(a.timestamp).toLocaleString("ro-RO") : "";
    return `<div class="alarm-item" id="alarm-${a.id}">
      <span class="alarm-ts">${ts}</span>
      <span class="alarm-dev">${name}</span>
      <span class="alarm-msg">${a.message || a.alarm_message}</span>
      <button class="btn-ack" onclick="ackAlarm(${a.id})">ACK</button>
    </div>`;
  }).join("");
}

async function ackAlarm(id) {
  await fetch(`/api/alarms/${id}/ack`, {method:"POST"});
  state.alarms = state.alarms.filter(a => a.id !== id);
  renderAlarms();
}

function flashAlarmBanner() {
  const panel = document.getElementById("alarm-panel");
  panel.style.borderTopColor = "var(--red)";
  setTimeout(() => { panel.style.borderTopColor = ""; }, 2000);
}

// ── Clock ─────────────────────────────────────────────────────────────────────
function updateClock() {
  const el = document.getElementById("clock");
  if (el) el.textContent = new Date().toLocaleString("ro-RO");
}

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  buildSLD();
  connectWS();
  updateClock();
  setInterval(updateClock, 1000);

  // Chart modal close button
  document.getElementById("modal-close").addEventListener("click", closeChartModal);
  document.getElementById("modal-overlay").addEventListener("click", (e) => {
    if (e.target === document.getElementById("modal-overlay")) closeChartModal();
  });
});
