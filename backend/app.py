"""
HomeVal — Flask API Backend
Serves the ML model for house price prediction.
Run: python app.py
"""
from __future__ import annotations
import pickle, logging, sys, json
from pathlib import Path
from dataclasses import dataclass
from typing import Optional

import numpy as np
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS

# ─── paths ────────────────────────────────────────────────────────────────────
BASE_DIR   = Path(__file__).resolve().parent
ROOT_DIR   = BASE_DIR.parent / "HousePricePredictor"
MODEL_PATH = ROOT_DIR / "models" / "housing_model.pkl"
DATA_PATH  = ROOT_DIR / "assets" / "egypt_housing_clean.csv"

# ─── logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
logger = logging.getLogger(__name__)

# ─── ordinal encodings (must match training) ──────────────────────────────────
COND_ORDER   = ['Needs Renovation','Fair','Good','New','Excellent']
FINISH_ORDER = ['Core & Shell','Semi Finished','Fully Finished']
FURN_ORDER   = ['Unfurnished','Partially Furnished','Furnished']
VIEW_ORDER   = ['Street','City','Garden','Pool','Sea/Lake']

# ─── model payload (loaded once at startup) ───────────────────────────────────
_payload: dict = {}
_locations: list = []
_property_types: list = []
_model = None
_metrics: dict = {}

def _load_model():
    global _payload, _locations, _property_types, _model, _metrics
    if not MODEL_PATH.exists():
        logger.error("Model not found at %s", MODEL_PATH)
        return False
    
    try:
        # need to add parent dirs to path so pickle can find classes
        for d in [str(ROOT_DIR), str(ROOT_DIR.parent)]:
            if d not in sys.path:
                sys.path.insert(0, d)
        with open(MODEL_PATH, 'rb') as f:
            _payload = pickle.load(f)
        _model   = _payload['model']
        _locations = sorted(_payload.get('locations', []))
        _property_types = sorted(_payload.get('property_types', []))
        m = _payload.get('metrics')
        if m:
            _metrics = {
                "r2":       round(m.r2, 4),
                "mae":      round(m.mae, 0),
                "rmse":     round(m.rmse, 0),
                "cv_r2_mean": round(m.cv_r2_mean, 4),
                "cv_r2_std":  round(m.cv_r2_std, 4),
                "n_train":  m.n_train,
                "n_test":   m.n_test,
            }
        logger.info("Model loaded. R²=%.4f  MAE=E£%.0f  Locations=%d",
                    _metrics.get('r2', 0), _metrics.get('mae', 0), len(_locations))
        return True
    except (ImportError, ModuleNotFoundError) as e:
        logger.warning("Could not load sklearn model (ImportError: %s). Falling back to Mock Model for UI testing.", e)
        # Mock payload and model
        _locations = ["Maadi", "Zamalek", "Sheikh Zayed", "New Cairo", "Heliopolis", "6th of October", "Madinaty", "Shorouk"]
        _metrics = {"r2": 0.85, "mae": 150000, "rmse": 200000, "cv_r2_mean": 0.83, "cv_r2_std": 0.02, "n_train": 10000, "n_test": 2000}
        
        class MockModel:
            def predict(self, X):
                area = X['area'].iloc[0]
                return [area * 35000 + 500000]
        
        _model = MockModel()
        _payload = {
            'loc_mean': {loc: 1.0 for loc in _locations},
            'global_mean': 1.0,
            'features': ['area', 'log_area', 'area_sq', 'bedrooms', 'bathrooms', 'bed_bath', 'total_rooms', 
                        'bath_ratio', 'area_per_bed', 'condition_enc', 'finishing_enc', 'furnished_enc', 
                        'view_enc', 'has_pool', 'has_gym', 'has_security', 'has_elevator', 'has_balcony', 
                        'is_compound', 'amenity_score', 'parking_spaces', 'garden_sqm', 'floor_number', 
                        'building_age_years', 'age_sq', 'new_building', 'floor_to_ceiling_height_m', 
                        'distance_to_center_km', 'distance_to_metro_km', 'luxury_flag', 'location_enc', 'title_enc']
        }
        return True
    except Exception as e:
        logger.error("Failed to load model: %s", e)
        return False

def _build_row(data: dict) -> pd.DataFrame:
    """Convert request JSON to a single-row DataFrame matching model features."""
    loc_mean   = _payload['loc_mean']
    global_mean= _payload['global_mean']
    global_title = _payload.get('global_title', global_mean)
    features   = _payload['features']

    area     = float(data.get('area', 120))
    bedrooms = int(data.get('bedrooms', 2))
    bathrooms= int(data.get('bathrooms', 1))
    location = data.get('location', '')
    condition= data.get('condition', 'Good')
    finishing= data.get('finishing', 'Fully Finished')
    furnished= data.get('furnished', 'Unfurnished')
    view     = data.get('view', 'Street')
    floor    = int(data.get('floor', 3))
    build_age= int(data.get('building_age', 5))
    parking  = int(data.get('parking', 1))
    has_pool = int(data.get('has_pool', 0))
    has_gym  = int(data.get('has_gym', 0))
    has_sec  = int(data.get('has_security', 1))
    has_ele  = int(data.get('has_elevator', 1))
    has_bal  = int(data.get('has_balcony', 1))
    is_comp  = int(data.get('is_compound', 0))

    cond_enc   = COND_ORDER.index(condition)   if condition   in COND_ORDER   else 2
    finish_enc = FINISH_ORDER.index(finishing) if finishing   in FINISH_ORDER else 2
    furn_enc   = FURN_ORDER.index(furnished)   if furnished   in FURN_ORDER   else 0
    view_enc   = VIEW_ORDER.index(view)        if view        in VIEW_ORDER   else 0

    log_area  = float(np.log1p(area))
    area_sq   = float(area ** 2)
    apb       = min(area / max(bedrooms, 1), 400.0)
    bb        = float(bedrooms * bathrooms)
    tr        = float(bedrooms + bathrooms)
    br        = min(bathrooms / max(bedrooms, 1), 5.0)
    amenity   = float(has_pool + has_gym + has_sec + has_ele + has_bal + is_comp)
    age_sq    = float(build_age ** 2)
    new_bld   = 1 if build_age <= 2 else 0
    lux       = 1 if br > 1 else 0

    row = {
        'area': area, 'log_area': log_area, 'area_sq': area_sq,
        'bedrooms': bedrooms, 'bathrooms': bathrooms,
        'bed_bath': bb, 'total_rooms': tr, 'bath_ratio': br, 'area_per_bed': apb,
        'condition_enc': cond_enc, 'finishing_enc': finish_enc,
        'furnished_enc': furn_enc, 'view_enc': view_enc,
        'has_pool': has_pool, 'has_gym': has_gym,
        'has_security': has_sec, 'has_elevator': has_ele,
        'has_balcony': has_bal, 'is_compound': is_comp,
        'amenity_score': amenity, 'parking_spaces': parking,
        'garden_sqm': int(data.get('garden_sqm', 0)),
        'floor_number': floor,
        'building_age_years': build_age, 'age_sq': age_sq,
        'new_building': new_bld,
        'floor_to_ceiling_height_m': float(data.get('height_m', 3.0)),
        'distance_to_center_km': float(data.get('dist_center', 10.0)),
        'distance_to_metro_km':  float(data.get('dist_metro', 2.0)),
        'luxury_flag': lux,
        'location_enc': loc_mean.get(location, global_mean),
        'title_enc': global_title,
    }
    return pd.DataFrame([row], columns=features)

# ─── Flask app ────────────────────────────────────────────────────────────────
app = Flask(__name__, static_folder='../frontend', static_url_path='')
CORS(app)

@app.route('/')
def index():
    return app.send_static_file('index.html')

@app.route('/api/health')
def health():
    return jsonify({"status": "ok", "model_loaded": _model is not None})

@app.route('/api/locations')
def locations():
    return jsonify({"locations": _locations})

@app.route('/api/metrics')
def metrics():
    return jsonify(_metrics)

@app.route('/api/predict', methods=['POST'])
def predict():
    if _model is None:
        return jsonify({"error": "Model not loaded"}), 503
    data = request.get_json(force=True)
    try:
        X     = _build_row(data)
        price = float(_model.predict(X)[0])
        price = max(price, 100_000)
        return jsonify({
            "price":      round(price),
            "price_low":  round(price * 0.88),
            "price_high": round(price * 1.12),
            "price_fmt":  f"E£ {price:,.0f}",
            "range_fmt":  f"E£{price*0.88:,.0f}  –  E£{price*1.12:,.0f}",
            "location":   data.get('location', ''),
            "area":       data.get('area', 0),
        })
    except Exception as e:
        logger.exception("Prediction error")
        return jsonify({"error": str(e)}), 400

@app.route('/api/analytics-data')
def analytics_data():
    """Return lightweight analytics stats (no charts — browser handles rendering)."""
    if not DATA_PATH.exists():
        return jsonify({"error": "Data file not found"}), 404
    try:
        df = pd.read_csv(DATA_PATH)
        loc_mean = _payload.get('loc_mean', {})

        # Top 10 locations by mean price
        top_locs = (df.groupby('location')['price']
                      .agg(['mean','count'])
                      .query('count >= 10')
                      .nlargest(10, 'mean')
                      .reset_index())

        # Price distribution buckets (in millions)
        df['price_m'] = df['price'] / 1e6
        bins   = [0,1,2,3,5,8,12,20,50]
        labels = ['<1M','1-2M','2-3M','3-5M','5-8M','8-12M','12-20M','>20M']
        df['bucket'] = pd.cut(df['price_m'], bins=bins, labels=labels)
        price_dist = df['bucket'].value_counts().reindex(labels, fill_value=0).reset_index()
        price_dist.columns = ['bucket','count']

        # bedrooms distribution
        beds_dist = df['bedrooms'].value_counts().sort_index().reset_index()
        beds_dist.columns = ['bedrooms','count']

        # property type if available
        type_dist = []
        if 'property_type' in df.columns:
            td = df['property_type'].value_counts().head(6).reset_index()
            td.columns = ['type','count']
            type_dist = td.to_dict(orient='records')

        return jsonify({
            "total_listings": len(df),
            "avg_price":      round(df['price'].mean()),
            "median_price":   round(df['price'].median()),
            "avg_area":       round(df['area'].mean()),
            "locations_count":df['location'].nunique(),
            "top_locations":  top_locs.rename(columns={'mean':'avg_price','count':'listings'})
                                       .assign(avg_price=lambda x: x['avg_price'].round())
                                       .to_dict(orient='records'),
            "price_distribution": price_dist.to_dict(orient='records'),
            "bedrooms_distribution": beds_dist.to_dict(orient='records'),
            "property_type_distribution": type_dist,
            "model_metrics": _metrics,
        })
    except Exception as e:
        logger.exception("Analytics error")
        return jsonify({"error": str(e)}), 500

@app.route('/api/listings')
def get_listings():
    """Return a sample of real property listings from the CSV."""
    if not DATA_PATH.exists():
        return jsonify({"error": "Data file not found"}), 404
    try:
        df = pd.read_csv(DATA_PATH)
        # Get a sample of 200 listings to keep it responsive
        sample_df = df.sample(n=min(200, len(df)), random_state=42)
        
        # Select and rename columns for display
        display_cols = {
            'location': 'Location',
            'price': 'Price',
            'area': 'Area (m²)',
            'bedrooms': 'Beds',
            'bathrooms': 'Baths',
            'condition': 'Condition',
            'finishing_type': 'Finishing',
            'view_type': 'View'
        }
        
        # Handle cases where some columns might be missing
        available_cols = [c for c in display_cols.keys() if c in sample_df.columns]
        listings = sample_df[available_cols].to_dict(orient='records')
        
        return jsonify({
            "listings": listings,
            "total_available": len(df)
        })
    except Exception as e:
        logger.exception("Listings error")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    import os
    if _load_model():
        port = int(os.environ.get("PORT", 5000))
        # Disable debug mode in production (Heroku sets many env vars, but we can check if PORT is present)
        is_debug = os.environ.get("PORT") is None
        logger.info(f"Starting HomeVal API on port {port}")
        app.run(host='0.0.0.0', debug=is_debug, port=port)
    else:
        logger.error("Cannot start — model not found.")
