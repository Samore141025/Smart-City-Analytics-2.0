# Smart City Analytics Platform

A sophisticated prototype for analyzing urban operational data, detecting anomalies, and forecasting resource demands.

## Architecture

```
smart-city-analytics/
│
├── data/                       # Dataset storage
│   └── synthetic_city_data.csv
│
├── ml/                         # Machine Learning Modules
│   ├── anomaly_detection.py    # Isolation Forest implementation
│   ├── forecasting.py          # Random Forest Multi-output forecasting
│   ├── model_manager.py        # Orchestration script
│   └── feature_engineering.py  # Data preprocessing
│
├── models/                     # Saved model binaries (.pkl)
│
├── backend/                    # FastAPI REST API
│   └── main.py
│
├── frontend/                   # Dashboard Web Interface
│   ├── index.html              # Main dashboard
│   └── assets/
│       ├── dashboard.js        # Logic & Visualization
│       └── styles.css          # Custom styling
│
└── utils/                      # Utility scripts
    ├── data_generator.py       # Synthetic data creation
    └── data_validator.py       # Data integrity checks
```

## Features

- **Real-time Anomaly Detection**: Uses Isolation Forest to identify unusual spikes in traffic, power, or AQI.
- **Predictive Analytics**: Forecasts the next 6 months of urban metrics using Random Forest.
- **Interactive Dashboard**: Modern, government-style interface with KPI cards, charts, and anomaly tracking.
- **Modular Pipeline**: Easy to replace synthetic data with real IoT or government datasets.

## Setup Instructions

1. **Install Dependencies**:
   ```bash
   pip install pandas numpy scikit-learn fastapi uvicorn joblib
   ```

2. **Generate Data & Train Models**:
   ```bash
   python utils/data_generator.py
   python ml/model_manager.py
   ```

3. **Start the Backend**:
   ```bash
   python backend/main.py
   ```

4. **View the Frontend**:
   Open `frontend/index.html` in any modern web browser.

## Future Scalability & Integration

- **Real Data**: To integrate real data, update `backend/main.py` to point to a SQL database or IoT stream instead of the CSV.
- **Big Data**: The ML logic can be ported to PySpark for processing millions of records.
- **Cloud**: Models can be served via AWS SageMaker or Google Vertex AI for high availability.
