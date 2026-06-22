import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
import os

class ViralPredictor:
    def __init__(self):
        self.model = RandomForestRegressor(n_estimators=100, random_state=42)
        self._train_model()

    def _train_model(self):
        # Generate high-quality synthetic training data for trend scoring
        np.random.seed(42)
        n_samples = 500
        
        # Features: search_growth (%), engagement_rate (%), sentiment_score (-1 to 1), discussion_volume (counts)
        search_growth = np.random.uniform(10, 500, n_samples)
        engagement_rate = np.random.uniform(0.5, 20.0, n_samples)
        sentiment_score = np.random.uniform(-1.0, 1.0, n_samples)
        discussion_volume = np.random.uniform(50, 10000, n_samples)
        
        X = pd.DataFrame({
            'search_growth': search_growth,
            'engagement_rate': engagement_rate,
            'sentiment_score': sentiment_score,
            'discussion_volume': discussion_volume
        })
        
        # Define a logical target formula for viral_score (0-100) with some random noise
        # weights: search_growth (35%), engagement (30%), sentiment (15%), discussion (20%)
        norm_growth = search_growth / 500.0
        norm_engagement = engagement_rate / 20.0
        norm_sentiment = (sentiment_score + 1.0) / 2.0  # scale from [-1, 1] to [0, 1]
        norm_volume = np.log1p(discussion_volume) / np.log1p(10000)
        
        base_score = (
            0.35 * norm_growth + 
            0.30 * norm_engagement + 
            0.15 * norm_sentiment + 
            0.20 * norm_volume
        ) * 100.0
        
        # Add random noise
        noise = np.random.normal(0, 3, n_samples)
        y = np.clip(base_score + noise, 0, 100)
        
        self.model.fit(X, y)

    def predict(self, search_growth, engagement_rate, sentiment_score, discussion_volume):
        """
        Predicts viral score, probability, and risk level.
        - search_growth: Float (e.g. 245.0 for +245%)
        - engagement_rate: Float (e.g. 5.5 for 5.5%)
        - sentiment_score: Float (range -1.0 to 1.0)
        - discussion_volume: Float/Int (e.g. 1500)
        """
        # Ensure inputs are shaped correctly
        input_data = pd.DataFrame([{
            'search_growth': float(search_growth),
            'engagement_rate': float(engagement_rate),
            'sentiment_score': float(sentiment_score),
            'discussion_volume': float(discussion_volume)
        }])
        
        pred_score = float(self.model.predict(input_data)[0])
        viral_score = round(pred_score, 1)
        viral_probability = round(viral_score, 1)  # Probability out of 100
        
        # Determine risk level
        if viral_score >= 90:
            risk = "🔥 Highly Viral"
        elif viral_score >= 75:
            risk = "⚡ High Potential"
        elif viral_score >= 50:
            risk = "📈 Steady Growth"
        else:
            risk = "❄️ Low Activity"
            
        return {
            "viral_score": viral_score,
            "viral_probability": f"{viral_probability}%",
            "risk": risk
        }

# Singleton instance for easy reuse
predictor_instance = ViralPredictor()

def predict_viral_potential(search_growth, engagement_rate, sentiment_score, discussion_volume):
    return predictor_instance.predict(search_growth, engagement_rate, sentiment_score, discussion_volume)
