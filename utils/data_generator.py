import csv
import random
from datetime import datetime, timedelta
import math

def generate_synthetic_data(num_records=1000):
    cities = ['Metropolis', 'Gotham', 'Star City', 'Central City']
    zones = ['North', 'South', 'East', 'West', 'Central', 'Industrial']
    
    start_date = datetime(2023, 1, 1)
    fieldnames = [
        'city', 'zone', 'date', 'traffic_density', 
        'power_consumption_mw', 'water_usage_mld', 
        'air_quality_index', 'complaints_count', 
        'rainfall_mm', 'event_flag'
    ]
    
    records = []
    
    for _ in range(num_records):
        city = random.choice(cities)
        zone = random.choice(zones)
        days_offset = random.randint(0, 730)
        current_date = start_date + timedelta(days=days_offset)
        
        # Base values with some noise (approximate normal using random.gauss)
        traffic_density = random.gauss(60, 15)
        power_consumption = random.gauss(400, 50)
        water_usage = random.gauss(150, 20)
        aqi = random.gauss(100, 40)
        complaints = random.randint(5, 20)
        rainfall = random.expovariate(1/5) if random.random() > 0.7 else 0
        event_flag = 'festival' if random.random() > 0.9 else 'none'
        
        # Seasonality
        month = current_date.month
        if month in [6, 7, 8]:
            power_consumption += 50
            rainfall += 10
        if event_flag == 'festival':
            traffic_density += 20
            power_consumption += 30
            complaints += 5

        records.append({
            'city': city,
            'zone': zone,
            'date': current_date.strftime('%Y-%m-%d'),
            'traffic_density': round(max(0, traffic_density), 2),
            'power_consumption_mw': round(max(0, power_consumption), 2),
            'water_usage_mld': round(max(0, water_usage), 2),
            'air_quality_index': round(max(0, aqi), 2),
            'complaints_count': int(complaints),
            'rainfall_mm': round(rainfall, 2),
            'event_flag': event_flag
        })
        
    # Inject some anomalies
    num_anomalies = int(num_records * 0.05)
    for _ in range(num_anomalies):
        idx = random.randint(0, num_records - 1)
        anomaly_type = random.choice(['traffic', 'power', 'aqi', 'complaints'])
        if anomaly_type == 'traffic':
            records[idx]['traffic_density'] *= 3
        elif anomaly_type == 'power':
            records[idx]['power_consumption_mw'] *= 2.5
        elif anomaly_type == 'aqi':
            records[idx]['air_quality_index'] *= 4
        elif anomaly_type == 'complaints':
            records[idx]['complaints_count'] *= 5

    # Sort by date
    records.sort(key=lambda x: x['date'])

    with open('data/synthetic_city_data.csv', 'w', newline='') as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)
        
    print(f"Generated {num_records} records in data/synthetic_city_data.csv")

if __name__ == "__main__":
    generate_synthetic_data(2000)
