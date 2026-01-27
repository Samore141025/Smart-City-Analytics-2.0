import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
import joblib
import os
from ml.feature_engineering import preprocess_data, encode_categorical

def train_anomaly_detector(df_path='data/synthetic_city_data.csv', model_path='models/anomaly_model.pkl'):
    df = pd.read_csv(df_path)
    processed_df = preprocess_data(df)
    encoded_df, _ = encode_categorical(processed_df)
    
    # Features for anomaly detection
    features = [
        'traffic_density', 'power_consumption_mw', 'water_usage_mld', 
        'air_quality_index', 'complaints_count', 'rainfall_mm'
    ]
    
    X = encoded_df[features]
    
    # Isolation Forest
    # contamination is the expected proportion of outliers
    model = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
    model.fit(X)
    
    os.makedirs(os.path.dirname(model_path), exist_ok=True)
    joblib.dump(model, model_path)
    print(f"Anomaly detection model saved to {model_path}")
    return model

def detect_anomalies(df, model_path='models/anomaly_model.pkl', encoders_path='models/encoders.pkl'):
    if not os.path.exists(model_path):
        return None
    
    model = joblib.load(model_path)
    processed_df = preprocess_data(df)
    
    # We need encoders to match the training space, although Isolation Forest 
    # here is only using numeric features we defined.
    # Let's adjust features to match train_anomaly_detector
    features = [
        'traffic_density', 'power_consumption_mw', 'water_usage_mld', 
        'air_quality_index', 'complaints_count', 'rainfall_mm'
    ]
    
    X = processed_df[features]
    
    # -1 for anomaly, 1 for normal
    predictions = model.predict(X)
    scores = model.decision_function(X)
    
    df['anomaly_flag'] = [1 if p == -1 else 0 for p in predictions]
    df['anomaly_score'] = scores
    
    return df

if __name__ == "__main__":
    train_anomaly_detector()
