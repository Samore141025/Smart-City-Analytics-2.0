const API_BASE = '/api';
let trendChart, forecastChart;
let map, markers = [];
let fullMap, fullMarkers = [];
let heatmapLayer, zoneLayers = {};
let trafficSparkline, powerSparkline;
let liveInterval;
let sparklineData = { traffic: [], power: [] };
let globalStatus = { health: 100, anomalyRisk: 0 };

const CITY_COORDS = {
    'Metropolis': [40.7128, -74.0060],
    'Gotham': [42.3601, -71.0589],
    'Star City': [34.0522, -118.2437],
    'Central City': [39.7392, -104.9903]
};

const INCIDENT_ICONS = {
    'TRAFFIC SPIKE': '<i class="fas fa-car-side"></i>',
    'POWER SURGE': '<i class="fas fa-bolt"></i>',
    'AQI ALERT': '<i class="fas fa-wind"></i>',
    'CITIZEN ALERT': '<i class="fas fa-users"></i>',
    'General': '<i class="fas fa-exclamation-triangle"></i>'
};

const ZONE_OFFSETS = {
    'North': [0.015, 0], 'South': [-0.015, 0], 'East': [0, 0.015],
    'West': [0, -0.015], 'Central': [0, 0], 'Industrial': [0.02, 0.02]
};

async function init() {
    console.log("Initializing Dashboard...");

    // Attach Listeners FIRST before any async work
    const dashboardNav = document.getElementById('nav-dashboard');
    const mapNav = document.getElementById('nav-map');

    if (dashboardNav) {
        dashboardNav.addEventListener('click', (e) => {
            e.preventDefault();
            console.log("Dashboard Clicked");
            switchView('dashboard');
        });
    }

    if (mapNav) {
        mapNav.addEventListener('click', (e) => {
            e.preventDefault();
            console.log("Map View Clicked");
            switchView('map');
        });
    }

    document.getElementById('themeToggle').addEventListener('click', toggleTheme);

    document.getElementById('liveToggle').addEventListener('change', (e) => {
        if (e.target.checked) {
            liveInterval = setInterval(updateDashboard, 5000);
            addLog("Live connection established. Monitoring telemetry.");
        } else {
            clearInterval(liveInterval);
            addLog("Monitoring suspended.");
        }
    });

    // Handle Theme and Maps
    initTheme();

    try {
        initMap();
    } catch (err) {
        console.error("Map initialization failed:", err);
    }

    // Load Data
    try {
        await fetchFilters();
        await updateDashboard();
    } catch (err) {
        console.error("Data fetch failed:", err);
    }

    initMapLayers();
    initSparklines();
}

function initMapLayers() {
    const layers = {
        standard: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { attribution: '&copy; CARTO' }),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Esri' }),
        heatmap: L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png', { attribution: '&copy; CARTO' })
    };

    ['standard', 'satellite', 'heatmap'].forEach(id => {
        const btn = document.getElementById(`layer-${id}`);
        if (btn) {
            btn.addEventListener('click', () => {
                // Update buttons
                document.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Update map tiles
                Object.values(layers).forEach(l => fullMap.removeLayer(l));
                layers[id].addTo(fullMap);

                // Apply special effects for "Heat" mode
                const mapContainer = document.getElementById('fullMap');
                if (id === 'heatmap') {
                    mapContainer.style.filter = 'hue-rotate(160deg) saturate(1.5) brightness(0.9) contrast(1.1)';
                    mapContainer.style.transition = 'filter 0.5s ease-in-out';
                } else if (id === 'satellite') {
                    mapContainer.style.filter = 'saturate(1.2) contrast(1.1)';
                    mapContainer.style.transition = 'filter 0.5s ease-in-out';
                } else {
                    mapContainer.style.filter = 'none';
                    mapContainer.style.transition = 'filter 0.5s ease-in-out';
                }
            });
        }
    });

    // Default layer
    layers.standard.addTo(fullMap);
}

function initSparklines() {
    const config = (color) => ({
        type: 'line',
        data: { labels: Array(15).fill(''), datasets: [{ data: Array(15).fill(null), borderColor: color, borderWidth: 2, pointRadius: 0, fill: false, tension: 0.4 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { x: { display: false }, y: { display: false } }
        }
    });

    trafficSparkline = new Chart(document.getElementById('trafficSparkline'), config('#818cf8'));
    powerSparkline = new Chart(document.getElementById('powerSparkline'), config('#fbbf24'));
}

function switchView(view) {
    const dashboardView = document.getElementById('dashboard-view');
    const mapView = document.getElementById('map-view');
    const navDashboard = document.getElementById('nav-dashboard');
    const navMap = document.getElementById('nav-map');

    if (!dashboardView || !mapView || !navDashboard || !navMap) {
        console.error("Critical View Elements not found!");
        return;
    }

    if (view === 'dashboard') {
        dashboardView.classList.remove('hidden');
        mapView.classList.add('hidden');

        // Update Sidebar Styles
        navDashboard.classList.add('bg-indigo-600', 'text-white', 'shadow-lg', 'shadow-indigo-900/20');
        navDashboard.classList.remove('text-slate-400', 'hover:bg-slate-800');

        navMap.classList.remove('bg-indigo-600', 'text-white', 'shadow-lg', 'shadow-indigo-900/20');
        navMap.classList.add('text-slate-400', 'hover:bg-slate-800');
    } else {
        dashboardView.classList.add('hidden');
        mapView.classList.remove('hidden');

        // Update Sidebar Styles
        navMap.classList.add('bg-indigo-600', 'text-white', 'shadow-lg', 'shadow-indigo-900/20');
        navMap.classList.remove('text-slate-400', 'hover:bg-slate-800');

        navDashboard.classList.remove('bg-indigo-600', 'text-white', 'shadow-lg', 'shadow-indigo-900/20');
        navDashboard.classList.add('text-slate-400', 'hover:bg-slate-800');

        if (fullMap) {
            console.log("Refreshing fullMap size");
            setTimeout(() => {
                fullMap.invalidateSize();
            }, 100);
        }
    }
}

function initTheme() {
    const isDark = localStorage.getItem('darkMode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
        document.getElementById('themeToggle').innerHTML = '<i class="fas fa-sun"></i>';
    }
}

function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', isDark);
    document.getElementById('themeToggle').innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    updateDashboard(); // Refresh charts for theme consistency
}

function initMap() {
    if (map) return;
    // Mini Map (Strategic Radar)
    map = L.map('map', { zoomControl: false }).setView([37.0902, -95.7129], 4);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CARTO'
    }).addTo(map);

    // Full Screen Map
    fullMap = L.map('fullMap').setView([37.0902, -95.7129], 4);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CARTO'
    }).addTo(fullMap);

    // Initialize Heatmap Layer
    heatmapLayer = L.heatLayer([], {
        radius: 25,
        blur: 15,
        maxZoom: 17,
        gradient: { 0.4: 'rgba(129, 140, 248, 0.5)', 0.6: 'rgba(245, 158, 11, 0.7)', 0.9: 'rgba(239, 68, 68, 0.8)' }
    }).addTo(fullMap);
}

function getZonePolygon(cityName, zoneName) {
    const base = CITY_COORDS[cityName];
    const offset = ZONE_OFFSETS[zoneName] || [0, 0];
    const transform = getCityTransform(cityName);

    // Create a bounding box for the zone relative to the city center
    const size = 0.01;
    const rawCoords = [
        [offset[0] - size, offset[1] - size],
        [offset[0] + size, offset[1] - size],
        [offset[0] + size, offset[1] + size],
        [offset[0] - size, offset[1] + size]
    ];

    return rawCoords.map(coord => {
        const rotated = [
            (coord[0] * Math.cos(transform.angle) - coord[1] * Math.sin(transform.angle)) * transform.scale,
            (coord[0] * Math.sin(transform.angle) + coord[1] * Math.cos(transform.angle)) * transform.scale
        ];
        return [base[0] + rotated[0], base[1] + rotated[1]];
    });
}

function addLog(message, isAnomaly = false) {
    const log = document.getElementById('liveLog');
    if (!log) return;
    const entry = document.createElement('div');
    entry.className = `log-entry p-2 rounded-lg border-l-2 mb-2 transition-all ${isAnomaly ? 'bg-rose-500/10 border-rose-500 animate-pulse' : 'bg-slate-500/5 border-slate-500/20'}`;
    entry.innerHTML = `<p class="text-[10px] font-bold ${isAnomaly ? 'text-rose-500' : 'text-[var(--text-primary)]'}">${message}</p><p class="text-[8px] opacity-60">${new Date().toLocaleTimeString()}</p>`;
    log.prepend(entry);
    if (log.children.length > 8) log.lastChild.remove();
}

async function fetchFilters() {
    try {
        const response = await fetch(`${API_BASE}/cities`);
        const data = await response.json();
        const cityFilter = document.getElementById('cityFilter');
        const zoneFilter = document.getElementById('zoneFilter');

        cityFilter.innerHTML = '<option value="">All Cities</option>';
        zoneFilter.innerHTML = '<option value="">All Zones</option>';

        data.cities.forEach(city => {
            const opt = document.createElement('option');
            opt.value = city; opt.innerText = city;
            cityFilter.appendChild(opt);
        });

        data.zones.forEach(zone => {
            const opt = document.createElement('option');
            opt.value = zone; opt.innerText = zone;
            zoneFilter.appendChild(opt);
        });
    } catch (e) {
        console.error("Failed to fetch filters", e);
    }
}

async function updateDashboard() {
    const city = document.getElementById('cityFilter').value;
    const zone = document.getElementById('zoneFilter').value;

    await fetchSummary(city, zone);
    await fetchTrends(city, zone);
    await fetchAnomalies(city);
    await fetchIntelligence(city);
    if (city && zone) {
        await fetchForecast(city, zone);
    }

    refreshSystemUI();

    if (city && CITY_COORDS[city]) {
        map.flyTo(CITY_COORDS[city], 13);
        if (fullMap) fullMap.flyTo(CITY_COORDS[city], 13);
    }
}

async function fetchSummary(city, zone) {
    let url = `${API_BASE}/summary`;
    const params = new URLSearchParams();
    if (city) params.append('city', city);
    if (zone) params.append('zone', zone);
    if (params.toString()) url += `?${params.toString()}`;

    try {
        const response = await fetch(url);
        const data = await response.json();
        if (map) map.invalidateSize();
        if (fullMap) fullMap.invalidateSize();

        // Count-up animations for KPI
        animateValue("statTraffic", parseInt(document.getElementById('statTraffic').innerText) || 0, data.avg_traffic || 0, 1000);
        animateValue("statPower", parseInt(document.getElementById('statPower').innerText) || 0, data.avg_power || 0, 1000, " MW");
        animateValue("statAQI", parseInt(document.getElementById('statAQI').innerText) || 0, data.avg_aqi || 0, 1000);
        animateValue("statComplaints", parseInt(document.getElementById('statComplaints').innerText) || 0, data.total_complaints || 0, 1000);

        // Update Full Map View Overlays
        const trafficVal = document.getElementById('map-traffic-val');
        const trafficBar = document.getElementById('map-traffic-bar');
        const powerVal = document.getElementById('map-power-val');
        const powerBar = document.getElementById('map-power-bar');

        if (trafficVal) trafficVal.innerText = data.avg_traffic || '--';
        if (powerVal) powerVal.innerText = data.avg_power ? data.avg_power + ' MW' : '--';

        updateSparkline(trafficSparkline, data.avg_traffic);
        updateSparkline(powerSparkline, data.avg_power);

        const trafficPen = Math.max(0, (data.avg_traffic - 40) / 2);
        const aqiPen = Math.max(0, (data.avg_aqi - 50) / 5);
        const health = Math.max(45, 100 - trafficPen - aqiPen - (data.total_complaints / 2000));

        document.getElementById('healthPct').innerText = Math.round(health) + '%';
        document.getElementById('healthBar').style.width = health + '%';
        const barColor = health > 90 ? 'bg-emerald-500' : health > 75 ? 'bg-amber-500' : 'bg-rose-500';
        document.getElementById('healthBar').className = `progress-fill ${barColor}`;

        // Store health for global status update
        globalStatus.health = health;

    } catch (e) { console.error(e); }
}

function updateSparkline(chart, val) {
    if (!chart || !val) return;
    const data = chart.data.datasets[0].data;
    data.push(val);
    if (data.length > 15) data.shift();
    chart.update('none');
}

async function fetchAnomalies(city) {
    let url = `${API_BASE}/anomalies`;
    if (city) url += `?city=${city}`;
    try {
        const response = await fetch(url);
        const data = await response.json();
        const anomalies = Array.isArray(data) ? data : [];

        // Helper to parse dates robustly
        const parseDate = (d) => {
            if (!d) return new Date(0);
            const date = new Date(d);
            return isNaN(date.getTime()) ? new Date(d.replace('T', ' ').replace(/-/g, '/')) : date;
        };

        // Update alert count in sidebar widget
        const now = Date.now();
        const recentAlerts = anomalies.filter(a => parseDate(a.date).getTime() > (now - 3600000)).length;
        const alertEl = document.getElementById('alertCount');
        if (alertEl) alertEl.innerText = recentAlerts;

        if (anomalies.length > 0) {
            const latest = anomalies[anomalies.length - 1];
            if (parseDate(latest.date).getTime() > (now - 60000)) {
                addLog(`CRITICAL: Anomaly in ${latest.city}!`, true);
            }
        }

        // Updated Dynamic System Status: Track highest risk for global UI
        const recentStream = anomalies.filter(a => parseDate(a.date).getTime() > (now - 900000));
        globalStatus.anomalyRisk = recentStream.length > 0 ? Math.max(...recentStream.map(a => a.anomaly_score)) : 0;

        renderAnomalyTable(anomalies);
        updateMapMarkers(anomalies);
    } catch (e) {
        console.error("fetchAnomalies failed:", e);
        const alertEl = document.getElementById('alertCount');
        if (alertEl) alertEl.innerText = '0';
    }
}

// Helper to create a unique spatial "signature" per city (Rotation + Scale)
function getCityTransform(cityName) {
    let hash = 0;
    for (let i = 0; i < cityName.length; i++) {
        hash = cityName.charCodeAt(i) + ((hash << 5) - hash);
    }
    const angle = (Math.abs(hash) % 360) * (Math.PI / 180);
    const scale = 0.8 + (Math.abs(hash % 10) / 25); // Scale factor between 0.8 and 1.2
    return { angle, scale };
}

// Helper to get color based on anomaly severity
function getSeverityColor(score) {
    if (score >= 0.75) return "#ef4444"; // Red (Critical)
    if (score >= 0.45) return "#f59e0b"; // Amber (Elevated)
    return "#10b981"; // Emerald (Nominal/Low)
}

function getSeverityClasses(score) {
    if (score >= 0.75) return "bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400";
    if (score >= 0.45) return "bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400";
    return "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400";
}

function updateMapMarkers(anomalies) {
    markers.forEach(m => map.removeLayer(m));
    markers = [];
    fullMarkers.forEach(m => fullMap.removeLayer(m));
    fullMarkers = [];

    // Reset Heatmap
    if (heatmapLayer) heatmapLayer.setLatLngs([]);
    const heatPoints = [];

    const cityFilter = document.getElementById('cityFilter').value;

    // Draw Markers
    anomalies.slice(-25).forEach(item => {
        if (cityFilter && item.city !== cityFilter) return;

        if (CITY_COORDS[item.city]) {
            const base = CITY_COORDS[item.city];
            const transform = getCityTransform(item.city);
            const offset = ZONE_OFFSETS[item.zone] || [0, 0];

            const rotatedOffset = [
                (offset[0] * Math.cos(transform.angle) - offset[1] * Math.sin(transform.angle)) * transform.scale,
                (offset[0] * Math.sin(transform.angle) + offset[1] * Math.cos(transform.angle)) * transform.scale
            ];

            const pos = [base[0] + rotatedOffset[0], base[1] + rotatedOffset[1]];
            const color = getSeverityColor(item.anomaly_score || 0.5);

            // Pulse radius based on severity
            const pulseRadius = item.anomaly_score >= 0.75 ? 12 : 8;

            // Add to Heatmap
            heatPoints.push([...pos, item.anomaly_score * 0.8]);

            // Marker for Mini Map
            const marker = L.circleMarker(pos, {
                radius: pulseRadius, fillColor: color, color: "#fff", weight: 2, opacity: 1, fillOpacity: 0.9
            }).addTo(map);
            marker.bindPopup(`<b>${item.city} - ${item.zone}</b><br>Alert: ${item.anomaly_reason}`);
            markers.push(marker);

            // Marker for Full Map (High Tech Icon)
            const iconHtml = INCIDENT_ICONS[item.anomaly_reason] || INCIDENT_ICONS['General'];
            const fMarker = L.divIcon({
                className: 'custom-div-icon',
                html: `<div class='marker-pulse' style='width: 40px; height: 40px; border: 2px solid ${color}; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.4); backdrop-filter: blur(4px);'>
                        <div style='font-size: 16px; color: ${color}; filter: drop-shadow(0 0 5px ${color});'>${iconHtml}</div>
                       </div>`,
                iconSize: [40, 40],
                iconAnchor: [20, 20]
            });

            const markerFull = L.marker(pos, { icon: fMarker }).addTo(fullMap);
            markerFull.bindPopup(`<b>${item.city} - ${item.zone}</b><br>Type: ${item.anomaly_reason}<br>Risk: ${Math.round(item.anomaly_score * 100)}%`);
            fullMarkers.push(markerFull);
        }
    });

    if (heatmapLayer) heatmapLayer.setLatLngs(heatPoints);
}

function renderAnomalyTable(data) {
    const tbody = document.getElementById('anomalyTableBody');
    tbody.innerHTML = '';
    data.slice(-10).reverse().forEach(item => {
        const row = document.createElement('tr');
        row.className = 'anomaly-row group';
        row.innerHTML = `
            <td class="px-8 py-5 text-slate-500">
                ${new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </td>
            <td class="px-6 py-5 font-bold">${item.city}<span class="text-slate-300 font-normal mx-2">/</span>${item.zone}</td>
            <td class="px-6 py-5 uppercase text-[10px] font-black text-indigo-500 tracking-tighter">${item.anomaly_reason || 'General'}</td>
            <td class="px-6 py-5">
                <span class="px-2 py-1 rounded-lg text-[10px] font-black ${getSeverityClasses(item.anomaly_score)}">${(item.anomaly_score * 100).toFixed(0)}%</span>
            </td>
            <td class="px-8 py-5 text-right">
                <button onclick='investigate("${btoa(JSON.stringify(item))}")' class="opacity-0 group-hover:opacity-100 bg-slate-900 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all uppercase tracking-widest">View</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function investigate(base64) {
    const item = JSON.parse(atob(base64));
    const modal = document.getElementById('investigateModal');
    const content = document.getElementById('modalContent');
    const colorClasses = getSeverityClasses(item.anomaly_score);
    const textBase = item.anomaly_score >= 0.8 ? "rose" : item.anomaly_score >= 0.6 ? "amber" : "emerald";

    content.innerHTML = `
        <div class="p-6 rounded-2xl border ${colorClasses} mb-4">
            <p class="text-sm">Abnormal variance detected in <b>${item.city}</b>. Deviation: <b>${(item.anomaly_score * 8).toFixed(1)}σ</b></p>
        </div>
        <div class="grid grid-cols-2 gap-4 text-[var(--text-primary)]">
            <div class="p-4 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                <p class="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Telemetry</p>
                <p class="text-xl font-black">${item.traffic_density || item.power_consumption_mw || item.air_quality_index}</p>
            </div>
            <div class="p-4 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                <p class="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Threat Risk</p>
                <p class="text-xl font-black text-${textBase}-500">${(item.anomaly_score * 100).toFixed(0)}%</p>
            </div>
        </div>
    `;
    modal.style.display = 'flex';
}

function closeModal() { document.getElementById('investigateModal').style.display = 'none'; }

async function fetchTrends(city, zone) {
    let url = `${API_BASE}/trends`;
    const params = new URLSearchParams();
    if (city) params.append('city', city);
    if (zone) params.append('zone', zone);
    if (params.toString()) url += `?${params.toString()}`;
    try {
        const response = await fetch(url);
        const data = await response.json();
        renderTrendChart(data);
    } catch (e) { console.error(e); }
}

async function fetchForecast(city, zone) {
    try {
        const response = await fetch(`${API_BASE}/forecast?city=${city}&zone=${zone}`);
        const data = await response.json();
        renderForecastChart(data);
    } catch (e) { console.error(e); }
}

function renderTrendChart(data) {
    const ctx = document.getElementById('trendChart').getContext('2d');
    if (trendChart) trendChart.destroy();
    const isDark = document.body.classList.contains('dark-mode');
    const accentColor = isDark ? '#818cf8' : '#6366f1';

    // Create Gradients
    const grad1 = ctx.createLinearGradient(0, 0, 0, 400);
    grad1.addColorStop(0, isDark ? 'rgba(129, 140, 248, 0.4)' : 'rgba(99, 102, 241, 0.4)');
    grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');

    const grad2 = ctx.createLinearGradient(0, 0, 0, 400);
    grad2.addColorStop(0, 'rgba(245, 158, 11, 0.4)');
    grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');

    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(d => d.month_year),
            datasets: [
                {
                    label: 'Traffic',
                    data: data.map(d => d.traffic_density),
                    borderColor: accentColor,
                    backgroundColor: grad1,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    borderWidth: 3
                },
                {
                    label: 'Power',
                    data: data.map(d => d.power_consumption_mw),
                    borderColor: '#f59e0b',
                    backgroundColor: grad2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    borderWidth: 3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { intersect: false, mode: 'index' },
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { color: isDark ? '#94a3b8' : '#64748b' } },
                y: { grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }, ticks: { color: isDark ? '#94a3b8' : '#64748b' } }
            }
        }
    });
}

async function fetchIntelligence(city) {
    let url = `${API_BASE}/intelligence`;
    if (city) url += `?city=${city}`;
    try {
        const response = await fetch(url);
        const data = await response.json();

        const trendEl = document.getElementById('intelTrend');
        const insightsEl = document.getElementById('intelInsights');
        const riskEl = document.getElementById('riskIndex');

        if (trendEl) {
            trendEl.innerText = data.trend;
            trendEl.className = `text-xl font-black ${data.trend === 'Escalating' ? 'text-rose-500' : data.trend === 'Improving' ? 'text-emerald-500' : 'text-[var(--text-primary)]'}`;
        }

        if (riskEl) {
            animateValue("riskIndex", parseFloat(riskEl.innerText) || 0, data.risk_index, 1000);
        }

        if (insightsEl) {
            insightsEl.innerHTML = data.insights.map(insight => `
                <div class="flex items-start gap-2">
                    <span class="text-indigo-500 mt-1"><i class="fas fa-chevron-right text-[8px]"></i></span>
                    <p class="text-[11px] font-medium text-[var(--text-primary)]">${insight}</p>
                </div>
            `).join('');
        }
    } catch (e) { console.error(e); }
}

function renderForecastChart(data) {
    const ctx = document.getElementById('forecastChart').getContext('2d');
    if (forecastChart) forecastChart.destroy();
    const isDark = document.body.classList.contains('dark-mode');

    forecastChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(d => d.date),
            datasets: [
                { label: 'Traffic', data: data.map(d => d.traffic_density), backgroundColor: isDark ? '#818cf8' : '#6366f1', borderRadius: 8 },
                { label: 'Power', data: data.map(d => d.power_consumption_mw), backgroundColor: '#f59e0b', borderRadius: 8 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { color: isDark ? '#94a3b8' : '#64748b' } },
                y: { grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }, ticks: { color: isDark ? '#94a3b8' : '#64748b' } }
            }
        }
    });
}

function refreshSystemUI() {
    const statusText = document.getElementById('lastUpdated');
    const statusDot = document.getElementById('systemStatusDot');
    if (!statusText || !statusDot) return;

    // Peak Severity Logic: Choose the worst condition between health score and anomaly risk
    let level = 'Nominal';
    let colorClass = 'bg-emerald-500';

    const isCritical = globalStatus.health <= 75 || globalStatus.anomalyRisk >= 0.75;
    const isElevated = globalStatus.health <= 90 || globalStatus.anomalyRisk >= 0.45;

    if (isCritical) {
        level = 'Critical';
        colorClass = 'bg-rose-500';
    } else if (isElevated) {
        level = 'Elevated';
        colorClass = 'bg-amber-500';
    }

    statusText.innerText = `System ${level}`;
    statusDot.className = `h-2 w-2 rounded-full ${colorClass} animate-pulse`;
}

function animateValue(id, start, end, duration, suffix = "") {
    const obj = document.getElementById(id);
    if (!obj) return;

    // Fallback if data is missing or same
    if (isNaN(start) || isNaN(end)) {
        obj.innerText = (end || 0) + suffix;
        return;
    }
    if (start === end) {
        obj.innerText = end + suffix;
        return;
    }

    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const val = Math.floor(progress * (end - start) + start);
        obj.innerText = val + suffix;
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

document.addEventListener('DOMContentLoaded', init);
