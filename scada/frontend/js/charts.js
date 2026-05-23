/* Historical charts using Chart.js */
"use strict";

let activeChart = null;
let currentDeviceId = null;
let currentMetric   = "voltage";

const CHART_COLORS = {
  l1: "#39c5cf",
  l2: "#2ea043",
  l3: "#d29922",
  p:  "#388bfd",
  q:  "#8957e5",
  pf: "#f0883e",
};

const METRICS = {
  voltage:  { label: "Tensiune (V)",   fields: ["voltage_l1","voltage_l2","voltage_l3"], labels: ["L1","L2","L3"], colors: [CHART_COLORS.l1, CHART_COLORS.l2, CHART_COLORS.l3] },
  current:  { label: "Curent (A)",     fields: ["current_l1","current_l2","current_l3"], labels: ["L1","L2","L3"], colors: [CHART_COLORS.l1, CHART_COLORS.l2, CHART_COLORS.l3] },
  power:    { label: "Putere (W/VAr)", fields: ["active_power","reactive_power"],        labels: ["P (W)","Q (VAr)"], colors: [CHART_COLORS.p, CHART_COLORS.q] },
  pf_freq:  { label: "cosφ / Hz",      fields: ["power_factor","frequency"],             labels: ["cos φ","Hz"],    colors: [CHART_COLORS.pf, CHART_COLORS.l2] },
  temperature: { label: "Temperatură (°C)", fields: ["temperature"],                    labels: ["T (°C)"],        colors: [CHART_COLORS.l1] },
};

async function openChartModal(deviceId, deviceName) {
  currentDeviceId = deviceId;
  document.getElementById("modal-title").textContent = `Tendințe – ${deviceName}`;
  document.getElementById("modal-overlay").classList.add("open");
  await loadChart(currentMetric);
}

function closeChartModal() {
  document.getElementById("modal-overlay").classList.remove("open");
  if (activeChart) { activeChart.destroy(); activeChart = null; }
}

async function loadChart(metric) {
  currentMetric = metric;

  // Update tab highlight
  document.querySelectorAll(".chart-tab").forEach(t => {
    t.classList.toggle("active", t.dataset.metric === metric);
  });

  const resp = await fetch(`/api/devices/${currentDeviceId}/history?hours=24`);
  const rows = await resp.json();

  const cfg = METRICS[metric];
  const labels = rows.map(r => {
    const d = new Date(r.timestamp);
    return d.toLocaleTimeString("ro-RO", {hour:"2-digit", minute:"2-digit"});
  });

  const datasets = cfg.fields.map((field, i) => ({
    label: cfg.labels[i],
    data:  rows.map(r => r[field]),
    borderColor: cfg.colors[i],
    backgroundColor: cfg.colors[i] + "22",
    borderWidth: 1.5,
    pointRadius: rows.length > 200 ? 0 : 2,
    tension: 0.3,
    fill: false,
  }));

  const canvas = document.getElementById("history-chart");
  if (activeChart) activeChart.destroy();

  activeChart = new Chart(canvas, {
    type: "line",
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          labels: { color: "#c9d1d9", font: { family: "Courier New", size: 11 } }
        },
        tooltip: {
          backgroundColor: "#21262d",
          borderColor: "#30363d",
          borderWidth: 1,
          titleColor: "#c9d1d9",
          bodyColor: "#8b949e",
          titleFont: { family: "Courier New" },
          bodyFont:  { family: "Courier New" },
        },
      },
      scales: {
        x: {
          ticks: {
            color: "#8b949e",
            maxTicksLimit: 12,
            font: { family: "Courier New", size: 10 },
          },
          grid: { color: "#21262d" },
        },
        y: {
          ticks: { color: "#8b949e", font: { family: "Courier New", size: 10 } },
          grid: { color: "#30363d" },
          title: {
            display: true,
            text: cfg.label,
            color: "#8b949e",
            font: { family: "Courier New", size: 11 },
          },
        },
      },
    },
  });
}
