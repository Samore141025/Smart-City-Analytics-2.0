# 🏙️ SmartCity AI: Urban Operations Hub

A sophisticated, real-time analytics platform designed to monitor city-wide telemetry, detect anomalies, and provide AI-driven operational intelligence.

---

## 🚀 Performance Overview
The **SmartCity AI Hub** provides a "Single Pane of Glass" for urban administration. It aggregates data from Traffic, Power Grids, Air Quality Sensors, and Citizen Requests into a high-fidelity dashboard.

### Core Modules
*   **Operations KPI HUD:** Real-time metrics with smooth numerical interpolation.
*   **Spatial Intelligence Radar:** A Leaflet-powered map visualization with dynamic pulse-markers and heatmap overlays for regional risk analysis.
*   **AI Intelligence Hub:** A predictive engine that identifies risk trends (Escalating/Stable/Improving) and generates actionable prescriptions.
*   **Incident Tracking Feed:** A live, prioritized log of urban disruptions and telemetry spikes.

---

## 🛠️ Technology Stack
*   **Backend:** FastAPI (Python), Uvicorn, CSV Statistical Engine.
*   **Frontend:** Vanilla JS (ES6+), Tailwind CSS, Chart.js, Leaflet.js.
*   **Simulation:** Python Discrete Event Simulator for real-time telemetry streaming.

---

## 📂 Project Architecture
```
smart-city-analytics/
├── data/                       # CSV-based Telemetry Storage
├── backend/                    # FastAPI REST API implementation
│   └── main.py                 # Statistical Engine & API Endpoints
├── frontend/                   # Web Interface
│   ├── index.html              # Dashboard Structure
│   └── assets/
│       └── dashboard.js        # UI Logic & Visualization
├── ml/                         # Research & ML Baseline (Optional)
└── utils/                      # Simulation Tools
    └── live_simulator.py       # Live Data Streamer
```

---

## 🧪 Challenges & Engineering Solutions

### 1. The "Flickering Status" Fix
We resolved rapid fluctuates in system status by implementing a **Unified UI Refresh Cycle**. A global state object (`globalStatus`) now synchronizes health scores and anomaly risks before updating the display, ensuring a stable and reliable "System Nominal/Critical" indicator.

### 2. Temporal Synchronization (The "Invisible" Anomaly Bug)
We fixed an issue where live spikes weren't appearing on the map due to date-parsing mismatches between Python and JavaScript. The system now uses **ISO-8601 standardized temporal strings**, ensuring the frontend can accurately identify and render "recent" events within a 60-second window.

### 3. Global Statistical Context
To solve the problem of low-data variance in new cities, we shifted from "Local Window" scoring to a **Global Context Engine**. The system compares local spikes against the entire historical dataset, providing a robust statistical baseline (Z-Score) for critical alert generation.

---

## 🎨 Visual Polish & Tweaks
*   **Deep Glassmorphism:** Ultra-frosted blur effects (20px) with subtle borders for a premium futuristic feel.
*   **Telemetry Gradients:** Linear area gradients in resource charts for enhanced data layering.
*   **Spatial RadarHUD:** Pulse animations that scale in intensity based on the anomaly risk index.
*   **Prescriptive Engine:** Automated Operational Orders (e.g., *"Activate Air Filtration"*) appearing dynamically as telemetry drifts.

---

## 🚦 Getting Started

1. **Activate Environment:**
   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```

2. **Start Backend (Port 8000):**
   ```bash
   python -m uvicorn backend.main:app --reload
   ```

3. **Start Live Simulation:**
   ```bash
   python utils/live_simulator.py
   ```

4. **Access Dashboard:**
   Open `http://localhost:8000` or the local file `frontend/index.html`.

---
**Developed for Smart City Analytics & Urban Administration Planning.**
