import pandas as pd
from sklearn.preprocessing import LabelEncoder
import joblib
import os

def preprocess_data(df):
    """
    Standard preprocessing for both training and inference.
    """
    df = df.copy()
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date'])
        df['month'] = df['date'].dt.month
        df['year'] = df['date'].dt.year
        df['day_of_week'] = df['date'].dt.dayofweek
    
    # Handle event flag
    df['event_flag'] = df['event_flag'].apply(lambda x: 1 if x == 'festival' else 0)
    
    return df

def encode_categorical(df, save_path='models/encoders.pkl'):
    """
    Encode city and zone. Save encoders for future use.
    """
    df = df.copy()
    encoders = {}
    
    for col in ['city', 'zone']:
        le = LabelEncoder()
        df[col] = le.fit_transform(df[col])
        encoders[col] = le
        
    os.makedirs(os.path.dirname(save_path), exist_ok=True)
    joblib.dump(encoders, save_path)
    return df, encoders

def load_and_transform_categorical(df, load_path='models/encoders.pkl'):
    """
    Load encoders and transform categorical columns.
    """
    df = df.copy()
    if not os.path.exists(load_path):
        raise FileNotFoundError(f"Encoders not found at {load_path}")
        
    encoders = joblib.load(load_path)
    for col, le in encoders.items():
        # Handle unseen labels by mapping them to the first known label (simplification)
        df[col] = df[col].apply(lambda x: x if x in le.classes_ else le.classes_[0])
        df[col] = le.transform(df[col])
        
    return df
