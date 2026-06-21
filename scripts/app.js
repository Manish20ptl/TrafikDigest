// Constants for score mapping
const COLOR_HIGH = '#FB5B4C', COLOR_MED = '#FFB020', COLOR_LOW = '#34D399';

// Utility to grab the right color bracket based on our 0-100 score
function scoreColor(s) { 
  return s >= 70 ? COLOR_HIGH : s >= 45 ? COLOR_MED : COLOR_LOW; 
}

// ---------------- KPI STRIP INJECTION ----------------
// We use the global KPIS object loaded from data/kpis.js
const kpiStrip = document.getElementById('kpiStrip');
const kpiData = [
  {val: KPIS.total_violations.toLocaleString('en-IN'), lbl:'Violations Logged', accent:false},
  {val: KPIS.n_hotspots, lbl:'Hotspots Detected', accent:true},
  {val: KPIS.pct_clustered+'%', lbl:'Are Spatially Clustered', accent:false},
  {val: KPIS.n_junctions_affected, lbl:'Junctions Affected', accent:false},
  {val: KPIS.total_days, lbl:'Days of Data', accent:false},
];

kpiStrip.innerHTML = kpiData.map(k => 
  `<div class="kpi ${k.accent ? 'accent' : ''}"><div class="val">${k.val}</div><div class="lbl">${k.lbl}</div></div>`
).join('');

// ---------------- MAP INITIALIZATION ----------------
// Center on Bengaluru 
const map = L.map('map', { zoomControl: true }).setView([12.978, 77.600], 12);
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  attribution:'&copy; OpenStreetMap &copy; CARTO', 
  subdomains:'abcd', 
  maxZoom:19
}).addTo(map);

// Build Heatmap Layer
const heatLayer = L.heatLayer(HEATPOINTS.map(p => [p[0], p[1], Math.min(p[2], 40)]), {
  radius: 16, 
  blur: 20, 
  maxZoom: 17, 
  max: 18,
  gradient: { 0.2:'#1B3A52', 0.4:'#2E6F8E', 0.6:'#4DD0E1', 0.8:'#FFB020', 1.0:'#FB5B4C' }
}).addTo(map);

// Build Hotspot Markers Layer
const markerLayer = L.layerGroup().addTo(map);
const markersById = {};

function renderMarkers(filterStation) {
  markerLayer.clearLayers();
  
  HOTSPOTS.forEach(h => {
    // Skip if it doesn't match the dropdown
    if (filterStation && h.police_station !== filterStation) return;
    
    // Scale radius by raw volume (count)
    const r = 4 + Math.sqrt(h.count) / 9;
    const m = L.circleMarker([h.lat, h.lon], {
      radius: Math.min(r, 22), 
      color: scoreColor(h.score), 
      weight: 1.5,
      fillColor: scoreColor(h.score), 
      fillOpacity: 0.45
    });
    
    m.bindPopup(`<b>#${h.rank} · Score ${h.score}</b><br>${h.junction_name ? h.junction_name+'<br>' : ''}${h.police_station} Station<br>${h.count.toLocaleString('en-IN')} violations · ${h.peak_share}% in peak hours`);
    m.on('click', () => selectHotspot(h.id));
    m.addTo(markerLayer);
    
    markersById[h.id] = m;
  });
}

// Initial render
renderMarkers(null);

// Toggles for map layers
document.getElementById('toggleHeat').onclick = function() {
  this.classList.toggle('active');
  if (map.hasLayer(heatLayer)) map.removeLayer(heatLayer); else heatLayer.addTo(map);
};

document.getElementById('toggleMarkers').onclick = function() {
  this.classList.toggle('active');
  if (map.hasLayer(markerLayer)) map.removeLayer(markerLayer); else markerLayer.addTo(map);
};

// ---------------- STATION FILTER DROPDOWN ----------------
const stations = [...new Set(HOTSPOTS.map(h => h.police_station))].sort();
const stationFilter = document.getElementById('stationFilter');

stations.forEach(s => {
  const o = document.createElement('option'); 
  o.value = s; 
  o.textContent = s; 
  stationFilter.appendChild(o);
});

stationFilter.onchange = () => {
  renderMarkers(stationFilter.value || null);
  renderLeaderboard(stationFilter.value || null);
};

// ---------------- LEADERBOARD ----------------
const leaderboard = document.getElementById('leaderboard');
let selectedId = null;

function renderLeaderboard(filterStation) {
  const list = HOTSPOTS.filter(h => !filterStation || h.police_station === filterStation).slice(0, 40);
  document.getElementById('lbCount').textContent = `Top ${list.length}`;
  
  leaderboard.innerHTML = list.map(h => `
    <div class="lb-item ${h.id === selectedId ? 'selected' : ''}" data-id="${h.id}">
      <div class="lb-rank">#${h.rank}</div>
      <div class="lb-score" style="border-color:${scoreColor(h.score)};color:${scoreColor(h.score)};">${Math.round(h.score)}</div>
      <div class="lb-main">
        <div class="lb-title">${h.junction_name || h.police_station}</div>
        <div class="lb-sub">${h.police_station} Station</div>
      </div>
      <div class="lb-count">${h.count.toLocaleString('en-IN')}</div>
    </div>`
  ).join('');
  
  // Attach click events
  leaderboard.querySelectorAll('.lb-item').forEach(el => {
    el.onclick = () => selectHotspot(parseInt(el.dataset.id));
  });
}
renderLeaderboard(null);

// ---------------- DETAIL DRAWER CONTROLLER ----------------
const drawer = document.getElementById('detailDrawer');

// SVG arc helper for the fingerprint chart
function fpArc(cx, cy, r, startAngle, endAngle, color, width) {
  const toXY = a => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x1,y1] = toXY(startAngle), [x2,y2] = toXY(endAngle);
  const large = (endAngle - startAngle) > Math.PI ? 1 : 0;
  return `<path d="M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
}

function selectHotspot(id) {
  const h = HOTSPOTS.find(x => x.id === id);
  if (!h) return;
  
  selectedId = id;
  renderLeaderboard(stationFilter.value || null);
  
  // Fly map to location
  map.flyTo([h.lat, h.lon], 16, {duration: 0.6});
  if (markersById[id]) markersById[id].openPopup();

  // Populate header details
  document.getElementById('dId').textContent = `HOTSPOT #${h.rank} · CLUSTER ${h.id} · ${h.lat.toFixed(5)}, ${h.lon.toFixed(5)}`;
  document.getElementById('dTitle').textContent = h.junction_name || `${h.police_station} — unmarked junction`;
  document.getElementById('dLoc').textContent = `${h.police_station} Police Station jurisdiction`;

  // Draw Algorithm Fingerprint SVG 
  // 4 weighted arcs (density 40, severity 20, peak 25, persistence 15) 
  const comps = [
    {label:'Density', frac: Math.min(h.count/2000, 1), weight:40, color:'#FB5B4C'},
    {label:'Severity', frac: (h.avg_severity-1)/2, weight:20, color:'#FFB020'},
    {label:'Peak-hour share', frac: h.peak_share/100, weight:25, color:'#4DD0E1'},
    {label:'Persistence', frac: h.persistence_pct/100, weight:15, color:'#34D399'},
  ];
  
  let angle = -Math.PI/2;
  let svg = `<circle cx="80" cy="80" r="62" fill="none" stroke="#1B222D" stroke-width="14"/>`;
  
  comps.forEach(c => {
    const sweep = (c.weight/100) * 2 * Math.PI * Math.max(c.frac, 0.04);
    svg += fpArc(80, 80, 62, angle, angle + sweep, c.color, 14);
    angle += (c.weight/100) * 2 * Math.PI;
  });
  
  svg += `<text x="80" y="74" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="30" fill="${scoreColor(h.score)}">${Math.round(h.score)}</text>`;
  svg += `<text x="80" y="92" text-anchor="middle" font-family="JetBrains Mono" font-size="9" fill="#8C97AA">SCORE / 100</text>`;
  
  document.getElementById('fpSvg').innerHTML = svg;
  document.getElementById('fpLegend').innerHTML = comps.map(c => 
    `<div class="fp-legend-row"><span class="sw" style="background:${c.color};"></span>${c.label} (${c.weight}% wt)</div>`
  ).join('');

  // Stat grid
  document.getElementById('dStats').innerHTML = `
    <div class="stat-row"><span class="k">Total violations</span><span class="v">${h.count.toLocaleString('en-IN')}</span></div>
    <div class="stat-row"><span class="k">Avg. severity (1–3)</span><span class="v">${h.avg_severity}</span></div>
    <div class="stat-row"><span class="k">Peak-hour share</span><span class="v">${h.peak_share}%</span></div>
    <div class="stat-row"><span class="k">Active days</span><span class="v">${h.persistence_days} (${h.persistence_pct}%)</span></div>
    <div class="stat-row"><span class="k">Most-flagged vehicle</span><span class="v">${h.top_vehicle}</span></div>
  `;

  // Mini hourly chart
  const maxH = Math.max(...h.hourly);
  document.getElementById('dHourly').innerHTML = h.hourly.map((v, i) =>
    `<div class="bar" title="${i}:00 — ${v}" style="height:${maxH ? (v/maxH*100) : 0}%; background:${i>=8 && i<=11 || i>=17 && i<=20 ? '#FFB020' : '#4DD0E1'};"></div>`
  ).join('');

  // Top violations bar tracks
  const maxV = Math.max(...h.top_violations.map(v => v.count));
  document.getElementById('dViolations').innerHTML = h.top_violations.map(v => `
    <div class="vio-bar-row">
      <div class="vio-bar-label"><span>${v.type}</span><span>${v.count.toLocaleString('en-IN')}</span></div>
      <div class="vio-bar-track"><div class="vio-bar-fill" style="width:${v.count/maxV*100}%;"></div></div>
    </div>`).join('');

  // Open the drawer
  drawer.classList.add('open');
  drawer.scrollIntoView({behavior:'smooth', block:'nearest'});
}

// Close drawer logic
document.getElementById('closeDrawer').onclick = () => { 
  drawer.classList.remove('open'); 
  selectedId = null; 
  renderLeaderboard(stationFilter.value || null); 
};

// Open the #1 hotspot by default on load
if (HOTSPOTS && HOTSPOTS.length > 0) {
  selectHotspot(HOTSPOTS[0].id);
}

// ---------------- METHODOLOGY TOGGLE ----------------
document.getElementById('methodToggle').onclick = () => {
  document.getElementById('methodBody').classList.toggle('open');
  document.getElementById('methodChev').classList.toggle('rot');
};

// ---------------- CHART.JS ANALYTICS INJECTIONS ----------------
Chart.defaults.color = '#8C97AA';
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.borderColor = '#262F3D';

// 1. Hourly Chart
const hourLabels = Array.from({length:24}, (_,i) => (i%3 === 0 ? i+':00' : ''));
new Chart(document.getElementById('hourlyChart'), {
  type: 'bar',
  data: { 
    labels: hourLabels, 
    datasets: [{
      data: KPIS.hourly_city,
      // Highlight rush hour windows (8-11am, 5-8pm)
      backgroundColor: KPIS.hourly_city.map((_, i) => (i >= 8 && i <= 11 || i >= 17 && i <= 20) ? '#FFB020' : '#2E6F8E'),
      borderRadius: 2, 
      barPercentage: 0.85
    }]
  },
  options: { 
    plugins: {
      legend: { display: false }, 
      tooltip: { callbacks: { title: (c) => c[0].dataIndex + ':00 IST' }}
    },
    scales: {
      x: { grid: { display: false }}, 
      y: { grid: { color: '#1B222D' }}
    } 
  }
});

// 2. Violations Donut Chart
const vioColors = ['#FB5B4C','#FFB020','#4DD0E1','#34D399','#9F7AEA','#F472B6','#60A5FA','#FBBF24'];
new Chart(document.getElementById('violationChart'), {
  type: 'doughnut',
  data: { 
    labels: KPIS.violation_city.map(v => v.type), 
    datasets: [{
      data: KPIS.violation_city.map(v => v.count), 
      backgroundColor: vioColors, 
      borderColor: '#141922', 
      borderWidth: 2
    }]
  },
  options: { 
    plugins: {
      legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10.5 }, padding: 8 }}
    }, 
    cutout: '55%' 
  }
});

// 3. Day of Week Chart
const dowLabels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
new Chart(document.getElementById('dowChart'), {
  type: 'bar',
  data: { 
    labels: dowLabels, 
    datasets: [{ 
      data: KPIS.dow_city, 
      backgroundColor: '#4DD0E1', 
      borderRadius: 3, 
      barPercentage: 0.6 
    }]
  },
  options: { 
    plugins: { legend: { display: false }}, 
    scales: {
      x: { grid: { display: false }}, 
      y: { grid: { color: '#1B222D' }}
    } 
  }
});

// 4. Station Rollup Table
const tbody = document.querySelector('#stationTable tbody');
tbody.innerHTML = KPIS.station_rollup.map(s => `
  <tr>
    <td>${s.station}</td>
    <td style="font-family:var(--mono);">${s.violations.toLocaleString('en-IN')}</td>
    <td style="font-family:var(--mono);">${s.hotspots}</td>
    <td><span class="score-pill" style="background:${scoreColor(s.avg_score)}22;color:${scoreColor(s.avg_score)};">${s.avg_score}</span></td>
  </tr>`
).join('');