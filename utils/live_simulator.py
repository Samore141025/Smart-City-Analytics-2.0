import csv
import random
import time
from datetime import datetime, timedelta
import os

DATA_PATH = 'data/synthetic_city_data.csv'

def simulate_live_data(interval_seconds=5):
    print(f"🚀 Starting Live City Simulator (Interval: {interval_seconds}s)...")
    print("Press Ctrl+C to stop.")
    
    cities = ['Metropolis', 'Gotham', 'Star City', 'Central City']
    zones = ['North', 'South', 'East', 'West', 'Central', 'Industrial']
    
    fieldnames = [
        'city', 'zone', 'date', 'traffic_density', 
        'power_consumption_mw', 'water_usage_mld', 
        'air_quality_index', 'complaints_count', 
        'rainfall_mm', 'event_flag'
    ]

    while True:
        try:
            now = datetime.now()
            city = random.choice(cities)
            zone = random.choice(zones)
            
            # Base logic similar to generator but more "live"
            traffic_density = random.gauss(60, 15)
            power_consumption = random.gauss(400, 50)
            aqi = random.gauss(100, 40)
            complaints = random.randint(0, 5) # Lower per 5 seconds
            
            # Inject random spikes (anomalies) with varying intensity
            is_anomaly = random.random() > 0.85
            if is_anomaly:
                spike_type = random.choice(['traffic', 'power', 'aqi'])
                intensity = random.uniform(1.6, 4.0) # Range from low to high severity
                if spike_type == 'traffic': traffic_density *= intensity
                elif spike_type == 'power': power_consumption *= intensity
                elif spike_type == 'aqi': aqi *= intensity
                
                severity = "CRITICAL" if intensity > 2.8 else "ELEVATED" if intensity > 2.0 else "NOMINAL"
                print(f"⚠️ {severity} ANOMALY in {city} ({zone}): {spike_type.upper()} SPIKE (x{intensity:.1f})")

            record = {
                'city': city,
                'zone': zone,
                'date': now.strftime('%Y-%m-%d %H:%M:%S'),
                'traffic_density': round(max(0, traffic_density), 2),
                'power_consumption_mw': round(max(0, power_consumption), 2),
                'water_usage_mld': round(max(0, random.gauss(150, 10)), 2),
                'air_quality_index': round(max(0, aqi), 2),
                'complaints_count': complaints,
                'rainfall_mm': round(random.expovariate(1/5) if random.random() > 0.9 else 0, 2),
                'event_flag': 'none'
            }

            # Append to CSV
            file_exists = os.path.isfile(DATA_PATH)
            with open(DATA_PATH, 'a', newline='') as csvfile:
                writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
                if not file_exists:
                    writer.writeheader()
                writer.writerow(record)
            
            print(f"✅ [{now.strftime('%H:%M:%S')}] New record added for {city}/{zone}")
            time.sleep(interval_seconds)
            
        except KeyboardInterrupt:
            print("\n🛑 Simulator stopped.")
            break
        except Exception as e:
            print(f"❌ Error: {e}")
            time.sleep(interval_seconds)

if __name__ == "__main__":
    simulate_live_data(5)
