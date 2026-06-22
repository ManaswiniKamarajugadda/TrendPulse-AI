import sys
import os
import random
from datetime import datetime

# Allow importing from root directory
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models.prediction import predict_viral_potential
from models.sentiment import analyze_sentiment
from models.forecasting import forecast_trend
from database.database import get_db_connection

from groq_client import generate_groq_content

class AIAgent:
    def __init__(self, name, role, goal, tools=None):
        self.name = name
        self.role = role
        self.goal = goal
        self.tools = tools or []

    def log(self, message):
        print(f"[{self.name} - {self.role}]: {message}")

class TrendScoutAgent(AIAgent):
    def __init__(self):
        super().__init__(
            name="ScoutAgent-X1",
            role="Trend Scouting Specialist",
            goal="Scan platforms for sudden spikes in mentions, discussions, and search queries."
        )

    def scout(self, topic, category, platform):
        self.log(f"Initiating scan for topic '{topic}' in category '{category}' on {platform}...")
        
        api_key = os.getenv("GROQ_API_KEY", "")
        result = None
        
        if api_key:
            try:
                import json
                prompt = f"""
                You are a Trend Intelligence Telemetry API.
                Generate realistic estimation metrics for the topic: '{topic}' under category '{category}' on the platform '{platform}'.
                
                Provide the output as a JSON object with EXACTLY the following keys (do not add any markdown block wrapper like ```json or prefix/suffix text, just output the raw JSON string):
                {{
                    "growth_rate": <Float representing 12-month percentage search growth, e.g. 150.0>,
                    "discussion_volume": <Integer representing estimated monthly keyword mentions, e.g. 2500>,
                    "engagement_rate": <Float representing average post/video engagement percentage, e.g. 4.5>
                }}
                """
                response_text = generate_groq_content(prompt, json_mode=True)
                res_json = json.loads(response_text)
                
                growth_rate = round(float(res_json.get("growth_rate", 120.0)), 1)
                discussion_volume = int(res_json.get("discussion_volume", 1500))
                engagement_rate = round(float(res_json.get("engagement_rate", 3.5)), 2)
                
                result = {
                    "topic": topic,
                    "category": category,
                    "platform": platform,
                    "growth_rate": growth_rate,
                    "discussion_volume": discussion_volume,
                    "engagement_rate": engagement_rate
                }
            except Exception as e:
                print(f"[TrendScoutAgent] Groq telemetry estimation failed: {e}. Falling back to standard simulations.")
        
        if not result:
            # Simulate scanning logic to get search growth and discussion volume (fallback)
            random.seed(len(topic) + len(platform))
            
            # Let's generate growth rate (e.g. 80% to 450%) and discussion volume (100 to 8000)
            base_growth = random.uniform(50.0, 400.0)
            if category == "AI":
                base_growth += random.uniform(50.0, 150.0)
            elif category == "Finance":
                base_growth += random.uniform(-20.0, 50.0)
                
            growth_rate = round(base_growth, 1)
            discussion_volume = int(random.uniform(200, 8500))
            engagement_rate = round(random.uniform(1.2, 18.5), 2)
            
            result = {
                "topic": topic,
                "category": category,
                "platform": platform,
                "growth_rate": growth_rate,
                "discussion_volume": discussion_volume,
                "engagement_rate": engagement_rate
            }
        
        self.log(f"Successfully gathered telemetry: Growth = +{result['growth_rate']}%, Mentions = {result['discussion_volume']}, Engagement = {result['engagement_rate']}%.")
        
        return result

class SentimentAgent(AIAgent):
    def __init__(self):
        super().__init__(
            name="SentiAgent-X2",
            role="Public Sentiment Analyst",
            goal="Analyze discussions using NLTK and Gemini to calculate public opinion and context."
        )

    def analyze(self, state):
        self.log(f"Analyzing user feedback and posts for '{state['topic']}'...")
        sentiment_results = analyze_sentiment(state['topic'])
        self.log(f"Completed sentiment breakdown: Pos={sentiment_results['positive']}%, Neu={sentiment_results['neutral']}%, Neg={sentiment_results['negative']}%")
        
        state["sentiment_pos"] = sentiment_results["positive"]
        state["sentiment_neu"] = sentiment_results["neutral"]
        state["sentiment_neg"] = sentiment_results["negative"]
        state["sentiment_explanation"] = sentiment_results["explanation"]
        
        # Calculate a single numeric score for predictions (-1.0 to 1.0)
        state["sentiment_compound"] = (sentiment_results["positive"] - sentiment_results["negative"]) / 100.0
        return state

class ForecastAgent(AIAgent):
    def __init__(self):
        super().__init__(
            name="ForecastAgent-X3",
            role="Predictive Growth Forecaster",
            goal="Leverage ML models to predict peak popularity dates and future trend trajectory."
        )

    def forecast(self, state):
        self.log(f"Running regression curves and forecasting trend lines for '{state['topic']}'...")
        
        # Run ML predictor to calculate current viral score
        viral_metrics = predict_viral_potential(
            state["growth_rate"], 
            state["engagement_rate"], 
            state["sentiment_compound"], 
            state["discussion_volume"]
        )
        
        # Run Forecasting models
        forecast_results = forecast_trend(
            state["topic"],
            viral_metrics["viral_score"],
            state["growth_rate"]
        )
        
        self.log(f"Forecast model results: Peak={forecast_results['peak_time']}, Peak Score={forecast_results['peak_score']}")
        
        state["viral_score"] = viral_metrics["viral_score"]
        state["viral_probability"] = viral_metrics["viral_probability"]
        state["risk_level"] = viral_metrics["risk"]
        state["prediction_peak"] = forecast_results["peak_time"]
        state["prediction_score"] = forecast_results["peak_score"]
        state["lifetime_months"] = forecast_results["lifetime_months"]
        state["trajectory"] = forecast_results["trajectory"]
        
        return state

class AlertAgent(AIAgent):
    def __init__(self):
        super().__init__(
            name="AlertAgent-X4",
            role="Viral Opportunity Broadcaster",
            goal="Publish hot alert channels for rapid viral growth marketing triggers."
        )

    def evaluate(self, state):
        # Determine if trend represents a high viral opportunity (>90)
        is_viral_opportunity = bool(state["viral_score"] >= 90.0)
        state["alert_triggered"] = is_viral_opportunity
        
        if is_viral_opportunity:
            self.log(f"⚠️ DANGER: HIGH VIRAL ACTIVITY DETECTED FOR '{state['topic']}'! Broadcasting notification...")
        else:
            self.log(f"Trend '{state['topic']}' does not meet immediate high-priority alert criteria (Score: {state['viral_score']}).")
            
        return state

# Orchestrate the workflow
def run_agentic_trend_pipeline(topic, category, platform):
    scout = TrendScoutAgent()
    senti = SentimentAgent()
    forecaster = ForecastAgent()
    alerter = AlertAgent()
    
    # 1. Scout Telemetry
    scout_data = scout.scout(topic, category, platform)
    
    # 2. Analyze Sentiment
    state = senti.analyze(scout_data)
    
    # 3. Forecast Growth
    state = forecaster.forecast(state)
    
    # 4. Trigger Alerts
    state = alerter.evaluate(state)
    
    # Save the pipeline results to Database
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Check if trend already exists
        cursor.execute("SELECT trend_id FROM trends WHERE topic = ?", (topic,))
        existing = cursor.fetchone()
        
        if existing:
            # Update
            cursor.execute('''
                UPDATE trends 
                SET category = ?, platform = ?, growth_rate = ?, viral_score = ?, 
                    sentiment_pos = ?, sentiment_neu = ?, sentiment_neg = ?, 
                    prediction_peak = ?, prediction_score = ?, timestamp = ?
                WHERE topic = ?
            ''', (category, platform, state["growth_rate"], state["viral_score"],
                  state["sentiment_pos"], state["sentiment_neu"], state["sentiment_neg"],
                  state["prediction_peak"], state["prediction_score"], datetime.now().isoformat(), topic))
        else:
            # Insert
            cursor.execute('''
                INSERT INTO trends (topic, category, platform, growth_rate, viral_score, 
                                    sentiment_pos, sentiment_neu, sentiment_neg, 
                                    prediction_peak, prediction_score, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (topic, category, platform, state["growth_rate"], state["viral_score"],
                  state["sentiment_pos"], state["sentiment_neu"], state["sentiment_neg"],
                  state["prediction_peak"], state["prediction_score"], datetime.now().isoformat()))
            
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Error saving trend pipeline run to DB: {e}")
        
    return state

if __name__ == '__main__':
    # Test agentic execution
    res = run_agentic_trend_pipeline("LLMs in Finance", "Finance", "Blogs")
    print("\nPipeline execution state:")
    for k, v in res.items():
        if k != "trajectory":
            print(f"  {k}: {v}")
