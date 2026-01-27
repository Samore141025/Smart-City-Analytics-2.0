# Smart City Analytics Platform - Project Documentation

## 1. Project Overview
The Smart City Analytics Platform is a real-time monitoring dashboard designed to visualize urban metrics like traffic flow, air quality, power consumption, and citizen complaints. It features an interactive "Operations Control Center" with live telemetry simulation, anomaly detection alerts, and a dynamic urban mapping system.

## 2. Technology Stack
The application is built using a modern, lightweight, and high-performance stack:

### **Frontend (UI/UX)**
- **HTML5 & CSS3**: Semantic structure and custom layouts.
- **Tailwind CSS**: Utility-first framework for premium, responsive design.
- **Vanilla JavaScript (ES6+)**: Core logic, API fetching, and state management.
- **Chart.js**: Interactive data visualization (Trends, KPIs, Forecasts).
- **Leaflet.js**: Integrated mapping system for zone-based spatial analysis.
- **Font Awesome**: Dynamic iconography and themed UI elements.

### **Backend (Data & API)**
- **Python 3.11**: Primary language for processing and simulation.
- **FastAPI**: High-performance asynchronous web framework.
- **Uvicorn**: ASGI web server running the application on **Port 8000**.
- **Simulator Engine**: A custom Python script (`live_simulator.py`) that generates real-time telemetry every 5 seconds.

### **Data Layer**
- **CSV Storage**: Uses `data/urban_metrics.csv` as a flat-file database for easy auditing and portability.

---

## 3. Implementation Details: ML vs. Fallback Logic
The system is designed to be **"ML-Ready."** 

- **Current State**: Due to environment-specific compilation constraints (MSYS2/GCC compatibility), core ML libraries (`pandas`, `numpy`, `scikit-learn`) are bypassed in favor of **Heuristic Statistical Analysis**.
- **Mechanism**: The backend calculates stability and detects anomalies using native Python algorithms based on statistical thresholds. This ensures 100% uptime and portability without complex system dependencies.
- **Future-Proofing**: The codebase includes an automated toggle; if ML libraries are installed, the backend will automatically upgrade from statistical fallbacks to advanced predictive models.

---

## 4. Key UI Features
- **Midnight Dark Mode**: A professional theme toggle with persistent storage.
- **Strategic Operations Hub**: 
    - **Strategic Radar**: Animated scanning visualization for urban monitoring.
    - **Stability Metric**: Real-time city health percentage calculated from active telemetry.
    - **Live Incident Feed**: A rotating log of system events and detected alerts.
- **Unified Architecture**: Both the dashboard (frontend) and the API (backend) serve from a single address (`localhost:8000`), eliminating CORS issues.

---

## 5. Migration & Execution Guide
To run this project on another system, follow these steps:

### **System Requirements**
- **Python 3.9+** (Standard Python from [Python.org](https://www.python.org/) is recommended for full ML support).
- **Web Browser** (Chrome, Edge, or Firefox).

### **Steps to Execute**
1. **Prepare Environment**:
   ```powershell
   # Create a virtual environment
   python -m venv venv
   # Activate it (Windows)
   .\venv\Scripts\activate
   ```

2. **Install Dependencies**:
   ```powershell
   pip install fastapi uvicorn joblib
   ```
   *(Optional: `pip install pandas numpy scikit-learn` if using standard Python for full ML features).*

3. **Start the Backend**:
   ```powershell
   python backend/main.py
   ```

4. **Start the Live Simulator** (Optional - for data updates):
   ```powershell
   python utils/live_simulator.py
   ```

5. **Access the Dashboard**:
   Open your browser and navigate to: `http://localhost:8000`

---
**Project Report Summary**: This platform demonstrates a scalable, modular approach to smart city management, prioritizing real-time responsiveness and visual excellence.
