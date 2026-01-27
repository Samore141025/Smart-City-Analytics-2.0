import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.multioutput import MultiOutputRegressor
import joblib
import os
from ml.feature_engineering import preprocess_data, encode_categorical

def train_forecaster(df_path='data/synthetic_city_data.csv', model_path='models/forecast_model.pkl'):
    df = pd.read_csv(df_path)
    processed_df = preprocess_data(df)
    encoded_df, _ = encode_categorical(processed_df)
    
    # Target variables
    targets = ['traffic_density', 'power_consumption_mw', 'water_usage_mld']
    # Features
    features = ['city', 'zone', 'month', 'year', 'day_of_week', 'event_flag']
    
    X = encoded_df[features]
    y = encoded_df[targets]
    
    model = MultiOutputRegressor(RandomForestRegressor(n_estimators=100, random_state=42))
    model.fit(X, y)
    
    os.makedirs(os.path.dirname(model_path), exist_ok=True)
    joblib.dump(model, model_path)
    print(f"Forecasting model saved to {model_path}")
    return model

def predict_future(city, zone, months_ahead=6, model_path='models/forecast_model.pkl', encoders_path='models/encoders.pkl'):
    if not os.path.exists(model_path) or not os.path.exists(encoders_path):
        return None
    
    model = joblib.load(model_path)
    encoders = joblib.load(encoders_path)
    
    # We need to encode the city and zone
    city_le = encoders['city']
    zone_le = encoders['zone']
    
    city_encoded = city_le.transform([city])[0] if city in city_le.classes_ else 0
    zone_encoded = zone_le.transform([zone])[0] if zone in zone_le.classes_ else 0
    
    # Current date
    now = pd.Timestamp.now()
    future_data = []
    
    for i in range(1, months_ahead + 1):
        future_date = now + pd.DateOffset(months=i)
        future_data.append({
            'city': city_encoded,
            'zone': zone_encoded,
            'month': future_date.month,
            'year': future_date.year,
            'day_of_week': future_date.dayofweek,
            'event_flag': 0, # Assume no festival for simplicity in future
            'date': future_date.strftime('%Y-%m-%d')
        })
        
    future_df = pd.DataFrame(future_data)
    features = ['city', 'zone', 'month', 'year', 'day_of_week', 'event_flag']
    
    predictions = model.predict(future_df[features])
    
    results = pd.DataFrame(predictions, columns=['traffic_density', 'power_consumption_mw', 'water_usage_mld'])
    results['date'] = future_df['date']
    
    return results.to_dict(orient='records')

if __name__ == "__main__":
    train_forecaster()
