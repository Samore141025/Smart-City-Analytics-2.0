const API_BASE = '/api';
let trendChart, forecastChart;
let map, markers = [];
let liveInterval;

const CITY_COORDS = {
    'Metropolis': [40.7128, -74.0060],
    'Gotham': [42.3601, -71.0589],
    'Star City': [34.0522, -118.2437],
    'Central City': [39.7392, -104.9903]
};

const ZONE_OFFSETS = {
    'North': [0.015, 0], 'South': [-0.015, 0], 'East': [0, 0.015],
    'West': [0, -0.015], 'Central': [0, 0], 'Industrial': [0.02, 0.02]
};

async function init() {
    initTheme();
    initMap();
    await fetchFilters();
    await updateDashboard();

    document.getElementById('liveToggle').addEventListener('change', (e) => {
        if (e.target.checked) {
            liveInterval = setInterval(updateDashboard, 5000);
            addLog("Live connection established. Monitoring telemetry.");
        } else {
            clearInterval(liveInterval);
            addLog("Monitoring suspended.");
        }
    });

    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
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
    map = L.map('map').setView([37.0902, -95.7129], 4);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CARTO'
    }).addTo(map);
}

function addLog(message) {
    const log = document.getElementById('liveLog');
    if (!log) return;
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.innerHTML = `<p class="text-[10px] font-bold">${message}</p><p class="text-[8px] opacity-60">${new Date().toLocaleTimeString()}</p>`;
    log.prepend(entry);
    if (log.children.length > 6) log.lastChild.remove();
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
    if (city && zone) {
        await fetchForecast(city, zone);
    }

    if (city && CITY_COORDS[city]) {
        map.flyTo(CITY_COORDS[city], 13);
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
        document.getElementById('statTraffic').innerText = data.avg_traffic || '--';
        document.getElementById('statPower').innerText = data.avg_power ? data.avg_power + ' MW' : '--';
        document.getElementById('statAQI').innerText = data.avg_aqi || '--';
        document.getElementById('statComplaints').innerText = data.total_complaints || '--';

        // Enhanced Dynamic Health Calculation
        // Stability is affected by AQI > 100, Traffic spikes, and high complaint volume relative to zone
        const trafficPen = Math.max(0, (data.avg_traffic - 40) / 2);
        const aqiPen = Math.max(0, (data.avg_aqi - 50) / 5);
        const health = Math.max(45, 100 - trafficPen - aqiPen - (data.total_complaints / 2000));

        document.getElementById('healthPct').innerText = Math.round(health) + '%';
        document.getElementById('healthBar').style.width = health + '%';

        const barColor = health > 90 ? 'bg-emerald-500' : health > 75 ? 'bg-indigo-500' : 'bg-rose-500';
        document.getElementById('healthBar').className = `progress-fill ${barColor}`;

        if (map) map.invalidateSize(); // Fix for potential grey box issue

    } catch (e) { console.error(e); }
}

async function fetchAnomalies(city) {
    let url = `${API_BASE}/anomalies`;
    if (city) url += `?city=${city}`;
    try {
        const response = await fetch(url);
        const data = await response.json();

        // Update alert count in sidebar widget
        const recentAlerts = data.filter(a => new Date(a.date) > new Date(Date.now() - 3600000)).length;
        document.getElementById('alertCount').innerText = recentAlerts;

        if (data.length > 0) {
            const latest = data[data.length - 1];
            if (new Date(latest.date) > new Date(Date.now() - 30000)) {
                addLog(`CRITICAL: Anomaly in ${latest.city}!`);
            }
        }

        renderAnomalyTable(data);
        updateMapMarkers(data);
    } catch (e) { console.error(e); }
}

function updateMapMarkers(anomalies) {
    markers.forEach(m => map.removeLayer(m));
    markers = [];
    anomalies.slice(-20).forEach(item => {
        if (CITY_COORDS[item.city]) {
            const base = CITY_COORDS[item.city];
            const offset = ZONE_OFFSETS[item.zone] || [0, 0];
            const pos = [base[0] + offset[0], base[1] + offset[1]];
            const marker = L.circleMarker(pos, {
                radius: 10, fillColor: "#ef4444", color: "#fff", weight: 2, opacity: 1, fillOpacity: 0.8
            }).addTo(map);
            marker.bindPopup(`<b>${item.city} - ${item.zone}</b><br>${item.anomaly_reason}`);
            markers.push(marker);
        }
    });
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
                <span class="px-2 py-1 bg-rose-50 text-rose-600 rounded-lg text-[10px] font-black">${(item.anomaly_score * 100).toFixed(0)}%</span>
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
    content.innerHTML = `
        <div class="p-6 bg-rose-50 dark:bg-rose-900/20 rounded-2xl border border-rose-100 dark:border-rose-900/30 mb-4">
            <p class="text-sm">Abnormal variance detected in <b>${item.city}</b>. Deviation: <b>${(item.anomaly_score * 5).toFixed(1)}σ</b></p>
        </div>
        <div class="grid grid-cols-2 gap-4 text-[var(--text-primary)]">
            <div class="p-4 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                <p class="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Telemetry</p>
                <p class="text-xl font-black">${item.traffic_density || item.power_consumption_mw}</p>
            </div>
            <div class="p-4 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                <p class="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Threat Risk</p>
                <p class="text-xl font-black text-rose-500">${(item.anomaly_score * 100).toFixed(0)}%</p>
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
    const color = isDark ? '#818cf8' : '#6366f1';

    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(d => d.month_year),
            datasets: [
                { label: 'Traffic', data: data.map(d => d.traffic_density), borderColor: color, fill: true, backgroundColor: isDark ? 'rgba(129, 140, 248, 0.1)' : 'rgba(99, 102, 241, 0.1)', tension: 0.4 },
                { label: 'Power', data: data.map(d => d.power_consumption_mw), borderColor: '#f59e0b', fill: true, backgroundColor: 'rgba(245, 158, 11, 0.1)', tension: 0.4 }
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

document.addEventListener('DOMContentLoaded', init);
