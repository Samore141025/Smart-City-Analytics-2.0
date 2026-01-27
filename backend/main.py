from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import csv
import os

# Try to import ML modules, handle failure gracefully
try:
    import pandas as pd
    import numpy as np
    from ml.anomaly_detection import detect_anomalies
    from ml.forecasting import predict_future
    ML_AVAILABLE = True
except ImportError:
    ML_AVAILABLE = False
    print("Warning: ML libraries (pandas/numpy/sklearn) not found. Using fallback logic.")

app = FastAPI(title="Smart City Analytics API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_PATH = 'data/synthetic_city_data.csv'

def load_data_csv():
    records = []
    if not os.path.exists(DATA_PATH):
        return records
    with open(DATA_PATH, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            # Convert numeric fields
            for col in ['traffic_density', 'power_consumption_mw', 'water_usage_mld', 
                        'air_quality_index', 'complaints_count', 'rainfall_mm']:
                try:
                    row[col] = float(row[col]) if '.' in row[col] else int(row[col])
                except:
                    pass
            records.append(row)
    return records

@app.get("/api/summary")
def get_summary(city: str = None, zone: str = None):
    data = load_data_csv()
    if not data:
        return {"error": "No data available"}
    
    filtered = [r for r in data if (not city or r['city'] == city) and (not zone or r['zone'] == zone)]
    if not filtered:
        return {"error": "No data for selected filters"}
    
    avg_traffic = sum(r['traffic_density'] for r in filtered) / len(filtered)
    avg_power = sum(r['power_consumption_mw'] for r in filtered) / len(filtered)
    avg_water = sum(r['water_usage_mld'] for r in filtered) / len(filtered)
    avg_aqi = sum(r['air_quality_index'] for r in filtered) / len(filtered)
    total_complaints = sum(r['complaints_count'] for r in filtered)
        
    return {
        "avg_traffic": round(avg_traffic, 2),
        "avg_power": round(avg_power, 2),
        "avg_water": round(avg_water, 2),
        "avg_aqi": round(avg_aqi, 2),
        "total_complaints": int(total_complaints),
        "recent_trend": "stable"
    }

@app.get("/api/trends")
def get_trends(city: str = None, zone: str = None):
    data = load_data_csv()
    filtered = [r for r in data if (not city or r['city'] == city) and (not zone or r['zone'] == zone)]
    
    # Group by month_year
    trends_map = {}
    for r in filtered:
        my = r['date'][:7] # YYYY-MM
        if my not in trends_map:
            trends_map[my] = {'traffic': [], 'power': [], 'water': [], 'aqi': []}
        trends_map[my]['traffic'].append(r['traffic_density'])
        trends_map[my]['power'].append(r['power_consumption_mw'])
        trends_map[my]['water'].append(r['water_usage_mld'])
        trends_map[my]['aqi'].append(r['air_quality_index'])
        
    result = []
    for my in sorted(trends_map.keys()):
        m_data = trends_map[my]
        result.append({
            'month_year': my,
            'traffic_density': round(sum(m_data['traffic'])/len(m_data['traffic']), 2),
            'power_consumption_mw': round(sum(m_data['power'])/len(m_data['power']), 2),
            'water_usage_mld': round(sum(m_data['water'])/len(m_data['water']), 2),
            'air_quality_index': round(sum(m_data['aqi'])/len(m_data['aqi']), 2)
        })
    return result

@app.get("/api/anomalies")
def get_anomalies(city: str = None):
    if ML_AVAILABLE:
        try:
            df = pd.read_csv(DATA_PATH)
            if city: df = df[df['city'] == city]
            df_anomalies = detect_anomalies(df)
            if df_anomalies is not None:
                return df_anomalies[df_anomalies['anomaly_flag'] == 1].tail(20).to_dict(orient='records')
        except Exception as e:
            print(f"ML Anomaly detection failed: {e}")

    # Fallback Anomaly Detection (Statistical - Z-Score based)
    data = load_data_csv()
    if city: data = [r for r in data if r['city'] == city]
    
    if not data: return []

    metrics = ['traffic_density', 'power_consumption_mw', 'air_quality_index', 'complaints_count']
    stats = {}
    for m in metrics:
        vals = [r[m] for r in data]
        avg = sum(vals) / len(vals)
        variance = sum((x - avg) ** 2 for x in vals) / len(vals)
        stats[m] = {'avg': avg, 'std': variance ** 0.5}

    anomalies = []
    for r in data:
        anomaly_score = 0
        reasons = []
        for m in metrics:
            if stats[m]['std'] > 0:
                z = abs(r[m] - stats[m]['avg']) / stats[m]['std']
                if z > 2.5: # 2.5 standard deviations is a common threshold
                    anomaly_score = max(anomaly_score, min(z/5, 1.0))
                    reasons.append(m)
        
        if reasons:
            r['anomaly_flag'] = 1
            r['anomaly_score'] = round(anomaly_score, 2)
            r['anomaly_reason'] = ", ".join(reasons)
            anomalies.append(r)
            
    return anomalies[-20:]

@app.get("/api/forecast")
def get_forecast(city: str, zone: str):
    if ML_AVAILABLE:
        try:
            return predict_future(city, zone)
        except Exception as e:
            print(f"ML Forecast failed: {e}")
            
    # Simple Fallback Forecast (Seasonal + Trend)
    data = load_data_csv()
    filtered = [r for r in data if r['city'] == city and r['zone'] == zone]
    
    # Calculate base trend from last 3 months
    base_traffic = 60
    base_power = 400
    if filtered:
        recent = filtered[-30:]
        base_traffic = sum(r['traffic_density'] for r in recent) / len(recent)
        base_power = sum(r['power_consumption_mw'] for r in recent) / len(recent)

    now = datetime.now()
    results = []
    for i in range(1, 7):
        future_date = (now.replace(day=1) + (i * timedelta(days=32))).replace(day=1)
        # Add slight artificial growth + seasonality (simulated)
        month = future_date.month
        seasonal_mult = 1.2 if month in [6, 7, 8, 12] else 1.0
        
        results.append({
            'date': future_date.strftime('%Y-%m-%d'),
            'traffic_density': round(base_traffic * (1 + 0.02 * i) * (0.9 + random.random() * 0.2), 2),
            'power_consumption_mw': round(base_power * seasonal_mult * (1 + 0.01 * i), 2),
            'water_usage_mld': round(150 + i * 2, 2)
        })
    return results

@app.get("/api/cities")
def get_cities_zones():
    data = load_data_csv()
    cities = sorted(list(set(r['city'] for r in data)))
    zones = sorted(list(set(r['zone'] for r in data)))
    return {"cities": cities, "zones": zones}

# Serve Frontend
# Ensure the path is absolute
FRONTEND_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'frontend')

@app.get("/")
async def read_index():
    return FileResponse(os.path.join(FRONTEND_PATH, 'index.html'))

# Mount the entire frontend directory for assets (css, js)
app.mount("/", StaticFiles(directory=FRONTEND_PATH), name="frontend")

if __name__ == "__main__":
    import uvicorn
    import random
    from datetime import datetime, timedelta
    uvicorn.run(app, host="0.0.0.0", port=8000)
