import pandas as pd

def validate_data(df):
    """
    Validate the smart city dataset for consistency and missing values.
    """
    required_columns = [
        'city', 'zone', 'date', 'traffic_density', 
        'power_consumption_mw', 'water_usage_mld', 
        'air_quality_index', 'complaints_count', 
        'rainfall_mm', 'event_flag'
    ]
    
    # Check for missing columns
    missing_cols = [col for col in required_columns if col not in df.columns]
    if missing_cols:
        return False, f"Missing columns: {missing_cols}"
    
    # Check for nulls
    if df.isnull().any().any():
        return False, "Dataset contains null values."
    
    # Check data types (basic)
    if not pd.api.types.is_datetime64_any_dtype(df['date']):
        try:
            pd.to_datetime(df['date'])
        except:
            return False, "Column 'date' has invalid format."
            
    return True, "Data is valid."
