from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import csv
import os
import random
from datetime import datetime, timedelta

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

def detect_anomalies_locally(data):
    if not data: return []
    metrics = {
        'traffic_density': 'TRAFFIC SPIKE',
        'power_consumption_mw': 'POWER SURGE',
        'air_quality_index': 'AQI ALERT',
        'complaints_count': 'CITIZEN ALERT'
    }
    stats = {}
    for m in metrics.keys():
        vals = [float(r[m]) for r in data if m in r and r[m] is not None]
        if not vals: continue
        avg = sum(vals) / len(vals)
        variance = sum((x - avg) ** 2 for x in vals) / len(vals)
        std = variance ** 0.5
        # Prevent std = 0 suppressing all anomalies (min std = 5% of mean)
        stats[m] = {'avg': avg, 'std': max(std, avg * 0.05)}

    results = []
    for r in data:
        score = 0
        reasons = []
        for m, label in metrics.items():
            if m in stats:
                val = float(r[m]) if m in r else stats[m]['avg']
                z = abs(val - stats[m]['avg']) / (stats[m]['std'] or 1)
                
                # Dynamic Thresholding: High spikes are always anomalies
                if z > 2.0 or (stats[m]['avg'] > 0 and val > stats[m]['avg'] * 3):
                    score = max(score, min(z/4.5, 1.0))
                    reasons.append(label)
        
        row_copy = r.copy()
        # Ensure date is JS friendly (ISO-ish)
        if 'date' in row_copy:
            row_copy['date'] = row_copy['date'].replace(' ', 'T')
            
        row_copy['anomaly_flag'] = 1 if reasons else 0
        row_copy['anomaly_score'] = round(score, 2)
        row_copy['anomaly_reason'] = reasons[0] if reasons else "General"
        results.append(row_copy)
    return results

@app.get("/api/anomalies")
def get_anomalies(city: str = None):
    # Try ML first if available
    if ML_AVAILABLE:
        try:
            import pandas as pd
            from ml.anomaly_detection import detect_anomalies
            df = pd.read_csv(DATA_PATH)
            if city: df = df[df['city'] == city]
            df_anomalies = detect_anomalies(df)
            if df_anomalies is not None:
                return df_anomalies[df_anomalies['anomaly_flag'] == 1].tail(20).to_dict(orient='records')
        except Exception as e:
            print(f"ML Anomaly detection failed: {e}")

    # Fallback Anomaly Detection
    data = load_data_csv()
    if not data: return []

    # Score against the entire dataset context for accuracy
    all_scored = detect_anomalies_locally(data)
    
    if city:
        all_scored = [r for r in all_scored if r['city'] == city]
    
    # Return only flagged anomalies
    return [r for r in all_scored if r['anomaly_flag'] == 1][-20:]

@app.get("/api/intelligence")
async def get_intelligence(city: str = Query(None)):
    data = load_data_csv()
    if not data:
        return {"trend": "Stable", "risk_index": 0, "insights": ["Insufficient data."]}

    # Score everything to get proper relative scores
    scored_data = detect_anomalies_locally(data)
    
    if city:
        scored_data = [r for r in scored_data if r['city'] == city]
    
    recent = scored_data[-40:] if len(scored_data) > 40 else scored_data
    
    # Calculate Risk Trend
    if len(recent) > 10:
        first_half = recent[:len(recent)//2]
        second_half = recent[len(recent)//2:]
        risk_now = sum(a['anomaly_score'] for a in second_half) / (len(second_half) or 1)
        risk_then = sum(a['anomaly_score'] for a in first_half) / (len(first_half) or 1)
    else:
        risk_now = sum(a['anomaly_score'] for a in recent) / (len(recent) or 1)
        risk_then = risk_now

    trend = "Escalating" if risk_now > risk_then + 0.05 else "Improving" if risk_now < risk_then - 0.05 else "Stable"
    
    insights = []
    if trend == "Escalating":
        insights.append("Upward risk volatility detected. Recommend resource standby.")
    
    # Contextual check on the absolute values of the most recent data
    if recent:
        latest_avg_aqi = sum(r['air_quality_index'] for r in recent[-10:]) / 10
        if latest_avg_aqi > 150:
            insights.append("Air quality levels exceeding safe thresholds. Activate filtration.")
        
        latest_avg_traffic = sum(r['traffic_density'] for r in recent[-10:]) / 10
        if latest_avg_traffic > 80:
            insights.append("Heavy congestion detected. Deploy traffic diversion.")

    if not insights:
        insights.append("Urban stability within nominal variance. No action required.")

    return {
        "trend": trend,
        "risk_index": round(risk_now * 50, 2), # Increased scale for visibility
        "insights": insights,
        "last_updated": datetime.now().strftime('%H:%M:%S')
    }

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

@app.get("/api/intelligence")
async def get_intelligence(city: str = Query(None)):
    data = load_data_csv()
    if city:
        data = [r for r in data if r['city'] == city]
    
    if not data:
        return {"status": "Nominal", "trend": "Stable", "insights": ["Insufficient data for analysis."]}

    recent = data[-50:]
    anomalies = detect_anomalies_locally(recent)
    
    # Calculate Risk Trend
    first_half = anomalies[:len(anomalies)//2]
    second_half = anomalies[len(anomalies)//2:]
    
    risk_now = sum(a['anomaly_score'] for a in second_half)
    risk_then = sum(a['anomaly_score'] for a in first_half)
    
    trend = "Escalating" if risk_now > risk_then else "Stable" if abs(risk_now - risk_then) < 0.2 else "Improving"
    
    # Generate Intelligence Insights
    insights = []
    if trend == "Escalating":
        insights.append("Unusual volatility detected in recent telemetry. Recommend standby for resource reallocation.")
    
    # Contextual Insights
    avg_aqi = sum(r['air_quality_index'] for r in recent) / len(recent)
    if avg_aqi > 150:
        insights.append("Persistent high AQI detected. Recommended: Activate air scrubbing filtration systems.")
    
    avg_traffic = sum(r['traffic_density'] for r in recent) / len(recent)
    if avg_traffic > 80:
        insights.append("Traffic peak approaching critical capacity. Recommended: Deploy automated traffic diversion.")

    if not insights:
        insights.append("System operating within optimal parameters. No intervention required.")

    return {
        "trend": trend,
        "risk_index": round(risk_now, 2),
        "insights": insights,
        "last_updated": datetime.now().strftime('%H:%M:%S')
    }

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
