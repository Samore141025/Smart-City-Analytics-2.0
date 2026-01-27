import os
import pandas as pd
from ml.anomaly_detection import train_anomaly_detector
from ml.forecasting import train_forecaster

def train_all_models(data_path='data/synthetic_city_data.csv'):
    if not os.path.exists(data_path):
        print(f"Data file {data_path} not found. Please generate it first.")
        return
    
    print("Starting model training...")
    train_anomaly_detector(df_path=data_path)
    train_forecaster(df_path=data_path)
    print("All models trained and saved.")

if __name__ == "__main__":
    train_all_models()
