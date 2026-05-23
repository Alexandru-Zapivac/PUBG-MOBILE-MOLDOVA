/* Single-Line Diagram (SLD) – rendered as inline SVG */
"use strict";

const SLD_W = 330, SLD_H = 480;

const DEVICE_NAMES = {1: "Panou Intrare", 2: "Feeder A", 3: "Feeder B"};

function buildSLD() {
  const svg = document.getElementById("sld-svg");
  svg.setAttribute("viewBox", `0 0 ${SLD_W} ${SLD_H}`);
  svg.setAttribute("width", "100%");
  svg.innerHTML = `
  <!-- Source transformer -->
  <text x="165" y="18" class="sld-label" text-anchor="middle" font-size="10">110kV Rețea</text>
  <circle cx="165" cy="34" r="12" class="sld-source"/>
  <circle cx="165" cy="50" r="12" class="sld-source"/>
  <!-- Wire from source to CB1 -->
  <line x1="165" y1="62" x2="165" y2="90" class="sld-wire"/>

  <!-- CB1 (Station 1) -->
  <g id="cb-1">
    <rect x="148" y="90" width="34" height="34" rx="3" class="sld-cb" id="cb-rect-1"/>
    <line x1="154" y1="96" x2="176" y2="118" class="sld-cb-x" id="cb-x1-1"/>
    <line x1="176" y1="96" x2="154" y2="118" class="sld-cb-x" id="cb-x2-1"/>
  </g>
  <text x="186" y="108" class="sld-label">ÎNT.1</text>
  <circle cx="198" cy="106" r="4" id="dot-1" class="sld-offline"/>

  <!-- Device 1 measurements -->
  <text x="10" y="103" class="sld-label">Panou Intrare</text>
  <text x="10" y="114" class="sld-value" id="sld-v1">---V</text>
  <text x="10" y="124" class="sld-value" id="sld-p1">---W</text>

  <!-- Wire from CB1 to busbar -->
  <line x1="165" y1="124" x2="165" y2="155" class="sld-wire"/>

  <!-- Main Busbar -->
  <line x1="60" y1="155" x2="270" y2="155" class="sld-bus"/>
  <text x="165" y="168" class="sld-label" text-anchor="middle">BARA COLECTOARE 0.4kV</text>

  <!-- Wire busbar → CB2 -->
  <line x1="100" y1="155" x2="100" y2="195" class="sld-wire"/>

  <!-- CB2 (Station 2) -->
  <g id="cb-2">
    <rect x="83" y="195" width="34" height="34" rx="3" class="sld-cb" id="cb-rect-2"/>
    <line x1="89"  y1="201" x2="111" y2="223" class="sld-cb-x" id="cb-x1-2"/>
    <line x1="111" y1="201" x2="89"  y2="223" class="sld-cb-x" id="cb-x2-2"/>
  </g>
  <text x="120" y="213" class="sld-label">ÎNT.2</text>
  <circle cx="132" cy="211" r="4" id="dot-2" class="sld-offline"/>

  <!-- Device 2 measurements -->
  <text x="10" y="258" class="sld-label">Feeder Sector A</text>
  <text x="10" y="269" class="sld-value" id="sld-v2">---V</text>
  <text x="10" y="279" class="sld-value" id="sld-p2">---W</text>

  <!-- Wire CB2 → load A -->
  <line x1="100" y1="229" x2="100" y2="320" class="sld-wire"/>
  <!-- Load A symbol -->
  <circle cx="100" cy="328" r="10" fill="none" stroke="#555" stroke-width="1.5"/>
  <line x1="100" y1="338" x2="100" y2="355" class="sld-wire"/>
  <!-- Ground -->
  <line x1="88"  y1="355" x2="112" y2="355" class="sld-gnd"/>
  <line x1="91"  y1="360" x2="109" y2="360" class="sld-gnd"/>
  <line x1="94"  y1="365" x2="106" y2="365" class="sld-gnd"/>
  <text x="100" y="378" class="sld-label" text-anchor="middle">Sector A</text>

  <!-- Wire busbar → CB3 -->
  <line x1="230" y1="155" x2="230" y2="195" class="sld-wire"/>

  <!-- CB3 (Station 3) -->
  <g id="cb-3">
    <rect x="213" y="195" width="34" height="34" rx="3" class="sld-cb" id="cb-rect-3"/>
    <line x1="219" y1="201" x2="241" y2="223" class="sld-cb-x" id="cb-x1-3"/>
    <line x1="241" y1="201" x2="219" y2="223" class="sld-cb-x" id="cb-x2-3"/>
  </g>
  <text x="248" y="213" class="sld-label">ÎNT.3</text>
  <circle cx="260" cy="211" r="4" id="dot-3" class="sld-offline"/>

  <!-- Device 3 measurements -->
  <text x="250" y="258" class="sld-label">Feeder Sector B</text>
  <text x="250" y="269" class="sld-value" id="sld-v3">---V</text>
  <text x="250" y="279" class="sld-value" id="sld-p3">---W</text>

  <!-- Wire CB3 → load B -->
  <line x1="230" y1="229" x2="230" y2="320" class="sld-wire"/>
  <!-- Load B symbol -->
  <circle cx="230" cy="328" r="10" fill="none" stroke="#555" stroke-width="1.5"/>
  <line x1="230" y1="338" x2="230" y2="355" class="sld-wire"/>
  <!-- Ground -->
  <line x1="218" y1="355" x2="242" y2="355" class="sld-gnd"/>
  <line x1="221" y1="360" x2="239" y2="360" class="sld-gnd"/>
  <line x1="224" y1="365" x2="236" y2="365" class="sld-gnd"/>
  <text x="230" y="378" class="sld-label" text-anchor="middle">Sector B</text>

  <!-- Frequency & total power -->
  <text x="165" y="410" class="sld-label" text-anchor="middle">FRECVENȚĂ REȚEA</text>
  <text x="165" y="424" class="sld-value" text-anchor="middle" id="sld-freq">-- Hz</text>
  <text x="165" y="440" class="sld-label" text-anchor="middle">PUTERE TOTALĂ</text>
  <text x="165" y="454" class="sld-value" text-anchor="middle" id="sld-ptot">-- kW</text>
  `;
}

function updateSLD(deviceId, data, online, cbClosed) {
  const dot  = document.getElementById(`dot-${deviceId}`);
  const rect = document.getElementById(`cb-rect-${deviceId}`);
  const x1   = document.getElementById(`cb-x1-${deviceId}`);
  const x2   = document.getElementById(`cb-x2-${deviceId}`);

  if (dot) {
    dot.className.baseVal = online ? "sld-online" : "sld-offline";
  }
  if (rect) {
    rect.className.baseVal = `sld-cb ${cbClosed ? "closed" : "open"}`;
  }
  // Show/hide X inside CB symbol (X = open)
  const xStyle = cbClosed ? "display:none" : "";
  if (x1) x1.setAttribute("style", xStyle);
  if (x2) x2.setAttribute("style", xStyle);

  if (!data) return;

  const vEl = document.getElementById(`sld-v${deviceId}`);
  const pEl = document.getElementById(`sld-p${deviceId}`);
  if (vEl) vEl.textContent = `${data.voltage_l1?.toFixed(1)} V`;
  if (pEl) pEl.textContent = `${(data.active_power / 1000).toFixed(1)} kW`;
}

function updateSLDTotals(allData) {
  let totalP = 0;
  let freq   = null;
  for (const d of Object.values(allData)) {
    if (d) {
      totalP += d.active_power || 0;
      if (freq === null) freq = d.frequency;
    }
  }
  const fEl = document.getElementById("sld-freq");
  const pEl = document.getElementById("sld-ptot");
  if (fEl) fEl.textContent = freq !== null ? `${freq.toFixed(2)} Hz` : "-- Hz";
  if (pEl) pEl.textContent = `${(totalP / 1000).toFixed(2)} kW`;
}
