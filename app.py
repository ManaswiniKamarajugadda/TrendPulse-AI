from flask import Flask, render_template, request, jsonify, session, redirect, url_for, flash
import os
import sys
import json
import sqlite3
from datetime import datetime
from dotenv import load_dotenv
from functools import wraps
from werkzeug.security import generate_password_hash, check_password_hash

# Load environment variables
load_dotenv()

# Add workspace to path
sys.path.append(os.path.abspath(os.path.dirname(__file__)))

from database.database import init_db, get_db_connection
from agents.trend_agent import run_agentic_trend_pipeline
from agents.content_agent import generate_marketing_content
from models.prediction import predict_viral_potential
from models.forecasting import forecast_trend
from models.sentiment import analyze_sentiment
from groq_client import generate_groq_content

app = Flask(__name__)
# Secure session key
app.secret_key = os.getenv("FLASK_SECRET_KEY", "trendpulse_default_secret_key_12345")

# Ensure Database is initialized on startup
init_db()

# Configure Groq API key
GROQ_KEY = os.getenv("GROQ_API_KEY", "")

# Login Required Decorator
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated_function

# ========================
# HTML PAGE ROUTES
# ========================

@app.route('/')
def landing_page():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def login_page():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    if request.method == 'POST':
        email = request.form.get('email', '').strip()
        password = request.form.get('password', '').strip()

        if not email or not password:
            flash("All fields are required.", "danger")
            return render_template('login.html')

        try:
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM users WHERE email = ?", (email,))
            user = cursor.fetchone()
            conn.close()

            if user and check_password_hash(user['password_hash'], password):
                session['user_id'] = user['user_id']
                session['username'] = user['username']
                return redirect(url_for('dashboard'))
            else:
                flash("Invalid email or password.", "danger")
        except Exception as e:
            flash(f"Error checking credentials: {e}", "danger")

    return render_template('login.html')

@app.route('/signup', methods=['GET', 'POST'])
def signup_page():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        email = request.form.get('email', '').strip()
        password = request.form.get('password', '').strip()

        if not username or not email or not password:
            flash("All fields are required.", "danger")
            return render_template('signup.html')

        try:
            conn = get_db_connection()
            cursor = conn.cursor()

            # Check if user already exists
            cursor.execute("SELECT * FROM users WHERE email = ?", (email,))
            if cursor.fetchone():
                flash("Email already registered.", "danger")
                conn.close()
                return render_template('signup.html')

            hashed = generate_password_hash(password)
            cursor.execute("INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)", (username, email, hashed))
            conn.commit()

            # Auto login after signup
            cursor.execute("SELECT user_id, username FROM users WHERE email = ?", (email,))
            new_user = cursor.fetchone()
            session['user_id'] = new_user['user_id']
            session['username'] = new_user['username']
            conn.close()

            return redirect(url_for('dashboard'))
        except Exception as e:
            flash(f"Sign up failed: {e}", "danger")

    return render_template('signup.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('landing_page'))

@app.route('/dashboard')
@login_required
def dashboard():
    return render_template('dashboard.html', username=session.get('username'))

@app.route('/monitor')
@login_required
def monitor():
    return render_template('monitor.html', username=session.get('username'))

@app.route('/predictor')
@login_required
def predictor():
    return render_template('predictor.html', username=session.get('username'))

@app.route('/competitors')
@login_required
def competitors():
    return render_template('competitors.html', username=session.get('username'))

@app.route('/content')
@login_required
def content_page():
    return render_template('content.html', username=session.get('username'))

@app.route('/alerts')
@login_required
def alerts_page():
    return render_template('alerts.html', username=session.get('username'))

@app.route('/history')
@login_required
def history():
    return render_template('history.html', username=session.get('username'))

@app.route('/chat')
@login_required
def chatbot_page():
    return render_template('chatbot.html', username=session.get('username'))


# ========================
# REST API ENDPOINTS
# ========================

@app.route('/api/dashboard_stats', methods=['GET'])
@login_required
def dashboard_stats():
    """Calculates active stats cards based on DB records."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("SELECT COUNT(*) FROM trends")
        total_trends = cursor.fetchone()[0]

        cursor.execute("SELECT AVG(viral_score) FROM trends")
        avg_score = cursor.fetchone()[0]
        avg_score = round(avg_score, 1) if avg_score else 87.0

        cursor.execute("SELECT AVG(growth_rate) FROM trends")
        avg_growth = cursor.fetchone()[0]
        avg_growth = round(avg_growth, 1) if avg_growth else 245.0

        conn.close()

        return jsonify({
            "total_trends": total_trends,
            "average_viral_score": f"{avg_score}%",
            "trending_growth": f"+{avg_growth}%",
            "active_agents": "5 Running"
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/analyze_trend', methods=['POST'])
@login_required
def analyze_trend():
    """Runs the multi-agent scouting pipeline for a topic, category, and platform."""
    data = request.get_json() or {}
    topic = data.get('topic', '').strip()
    category = data.get('category', 'Technology')
    platform = data.get('platform', 'Reddit')

    if not topic:
        return jsonify({"error": "Topic is required"}), 400

    try:
        # Run agentic workflow
        result_state = run_agentic_trend_pipeline(topic, category, platform)
        return jsonify(result_state)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/predict_viral', methods=['POST'])
@login_required
def predict_viral():
    """Calculates viral score and risk for custom inputs using RandomForest."""
    data = request.get_json() or {}
    try:
        search_growth = float(data.get('search_growth', 0.0))
        engagement_rate = float(data.get('engagement_rate', 0.0))
        sentiment_score = float(data.get('sentiment_score', 0.0))
        discussion_volume = float(data.get('discussion_volume', 0.0))
    except ValueError:
        return jsonify({"error": "Invalid inputs. Must be numerical values."}), 400

    try:
        res = predict_viral_potential(search_growth, engagement_rate, sentiment_score, discussion_volume)
        return jsonify(res)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/forecast', methods=['POST'])
@login_required
def forecast():
    """Calculates future growth trajectory and peak estimates."""
    data = request.get_json() or {}
    topic = data.get('topic', 'Trend')
    try:
        current_score = float(data.get('current_score', 75.0))
        growth_rate = float(data.get('growth_rate', 100.0))
    except ValueError:
        return jsonify({"error": "Invalid inputs. Must be numerical values."}), 400

    try:
        res = forecast_trend(topic, current_score, growth_rate)
        return jsonify(res)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/generate_content', methods=['POST'])
@login_required
def generate_content():
    """Generates AI social/blog recommendations for a trending topic."""
    data = request.get_json() or {}
    topic = data.get('topic', '').strip()

    if not topic:
        return jsonify({"error": "Topic is required"}), 400

    try:
        res = generate_marketing_content(topic)
        return jsonify(res)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/competitor', methods=['POST'])
@login_required
def competitor_analysis():
    """Analyzes a competitor's performance and generates an AI Growth Report."""
    data = request.get_json() or {}
    company = data.get('competitor_name', '').strip()

    if not company:
        return jsonify({"error": "Competitor name is required"}), 400

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM competitors WHERE company LIKE ?", (f"%{company}%",))
        row = cursor.fetchone()
        conn.close()

        # If not found in DB, dynamically generate unique mock metrics based on company name
        if row:
            engagement = row['engagement_rate']
            top_topics = row['top_topics']
            strategy = row['content_strategy']
        else:
            name_lower = company.lower()
            if "google" in name_lower or "alphabet" in name_lower:
                engagement = 4.15
                top_topics = "Search Ads Optimization, SEO Algorithms, Cloud Infrastructures"
                strategy = "Announces updates via technical developer blogs, documentation guides, and YouTube tutorials."
            elif any(x in name_lower for x in ["meta", "facebook", "instagram", "threads"]):
                engagement = 5.62
                top_topics = "Ad Retargeting, Social Graph Algorithms, Creator Economy Tools"
                strategy = "Maintains a high-frequency posting cadence on LinkedIn and launches creator partnership programs."
            elif "apple" in name_lower:
                engagement = 6.88
                top_topics = "App Store Optimization, iOS Privacy SDKs, Swift Frameworks"
                strategy = "Leverages high-impact seasonal keynote presentations and premium documentation launches."
            elif "microsoft" in name_lower:
                engagement = 3.95
                top_topics = "Enterprise B2B Cloud, Azure Cognitive Services, Teams Integrations"
                strategy = "Focuses heavily on B2B whitepapers, LinkedIn thought leadership, and developer community forums."
            elif "amazon" in name_lower or "aws" in name_lower:
                engagement = 4.75
                top_topics = "Cloud Serverless Arch, E-commerce SEO, Ad Targeting API"
                strategy = "Utilizes annual developer conventions (re:Invent) and publishes complex engineering documentation."
            elif "netflix" in name_lower:
                engagement = 5.20
                top_topics = "Content Recommendation, User Retention UX, Video Engineering"
                strategy = "Publishes engineering diaries on Medium and active entertainment clips across YouTube."
            else:
                h = sum(ord(c) for c in name_lower)
                sectors = [
                    {"topics": "B2B SaaS Automation, API Integrations, CRM Workflows", "strategy": "Relies on weekly webinars, product-led growth (PLG) updates, and LinkedIn slides."},
                    {"topics": "Consumer E-Commerce, Retail Logistics, DTC Growth Loops", "strategy": "Focuses on visual influencer reels on Instagram, TikTok, and customer review threads."},
                    {"topics": "Fintech Solutions, Open Banking API, DeFi Security Protocols", "strategy": "Publishes regulatory compliance whitepapers, email newsletters, and Twitter Spaces discussions."},
                    {"topics": "Developer Tooling, CI/CD Pipeline APIs, GitOps Workflows", "strategy": "Engages on Discord communities, GitHub release logs, and hacker news forums."}
                ]
                chosen = sectors[h % len(sectors)]
                engagement = round(2.8 + (h % 5) * 0.95, 2)
                top_topics = f"{company} Telemetry, {chosen['topics']}"
                strategy = chosen['strategy']

            # Save the newly analyzed competitor to the database dynamically
            try:
                conn_write = get_db_connection()
                cursor_write = conn_write.cursor()
                cursor_write.execute(
                    "INSERT INTO competitors (company, engagement_rate, top_topics, content_strategy) VALUES (?, ?, ?, ?)",
                    (company, engagement, top_topics, strategy)
                )
                conn_write.commit()
                conn_write.close()
            except sqlite3.IntegrityError:
                pass

        # Use Groq to generate a premium competitor report
        report_text = ""
        if GROQ_KEY:
            try:
                prompt = f"""
                You are a Competitive Intelligence Analyst.
                Write a concise, premium 3-paragraph Growth Strategy Report for the competitor company: '{company}'.
                Details:
                - Engagement Rate: {engagement}%
                - Top Content Topics: {top_topics}
                - Content Strategy: {strategy}
                
                Keep the tone professional, analytical, and growth-oriented. Avoid markdown headers, but bullet points are allowed. Write directly.
                """
                system_prompt = "You are a senior Competitive Intelligence Analyst."
                report_text = generate_groq_content(prompt, system_prompt=system_prompt)
            except Exception as e:
                print(f"AI competitor report error: {e}")

        if not report_text:
            # Generate tailored, rich, sector-specific reports locally when Groq is offline
            name_lower = company.lower()
            if "google" in name_lower or "alphabet" in name_lower:
                report_text = (
                    f"### {company} Market Positioning Analysis\n\n"
                    f"**Brand Dominance**: {company} operates as an industry titan with a commanding {engagement}% engagement metric. "
                    f"Their content network spans: *{top_topics}*.\n\n"
                    f"**Posting Patterns**: {strategy} Their publication frequency is characterized by daily API announcements and weekly engineering deep-dives.\n\n"
                    f"**Strategic Recommendation**: To compete effectively, bypass high-authority keywords. Focus on long-tail technical queries, highlight integrations {company} lacks, and build B2B LinkedIn presence where Google organic search has lower sway."
                )
            elif any(x in name_lower for x in ["meta", "facebook", "instagram", "threads"]):
                report_text = (
                    f"### {company} Social Network Audit\n\n"
                    f"**Brand Dominance**: {company} represents a leading social media giant, demonstrating an engagement level of {engagement}%. "
                    f"They capitalize heavily on: *{top_topics}*.\n\n"
                    f"**Posting Patterns**: {strategy} They maintain an active, multi-post daily cadence to capture short attention windows inside algorithmic feeds.\n\n"
                    f"**Strategic Recommendation**: Focus on high-value, long-form educational guides (like webinars and deep-dives) that social algorithms struggle to synthesize. Build direct-to-consumer email databases to bypass platform-dependent advertising algorithms."
                )
            elif "apple" in name_lower:
                report_text = (
                    f"### {company} Ecosystem Analysis\n\n"
                    f"**Brand Dominance**: {company} retains premium hardware and software ecosystem lock-in, command-scoring a {engagement}% engagement rate. "
                    f"Key loyalty segments are built around: *{top_topics}*.\n\n"
                    f"**Posting Patterns**: {strategy} They follow a low-frequency, high-impact branding model focused on premium aesthetics.\n\n"
                    f"**Strategic Recommendation**: Build cross-platform alternatives and target developers looking for open-source frameworks. Use cost-effectiveness benchmarks to attract budget-conscious enterprise customers."
                )
            elif "microsoft" in name_lower:
                report_text = (
                    f"### {company} Enterprise Cloud Report\n\n"
                    f"**Brand Dominance**: {company} dominates corporate computing, showing a B2B engagement rating of {engagement}%. "
                    f"Their primary focus areas are: *{top_topics}*.\n\n"
                    f"**Posting Patterns**: {strategy} They write in-depth documentation and business leadership columns multiple times a week.\n\n"
                    f"**Strategic Recommendation**: Design lightweight, fast-onboarding developer experiences. Build specialized tooling that works out-of-the-box, saving customers the setup overhead of larger enterprise platforms."
                )
            else:
                report_text = (
                    f"### {company} Growth Strategy Analysis\n\n"
                    f"**Overall Strategy**: {company} exhibits a specialized product marketing model, claiming a B2B engagement rate of {engagement}%. "
                    f"Their primary focus areas are: *{top_topics}*.\n\n"
                    f"**Posting Patterns**: {strategy} They maintain a focused cadence targeting inbound marketing cycles and product feature demos.\n\n"
                    f"**Recommendation**: To compete effectively, target adjacent niches within their top topics with higher-quality long-form video content and capitalize on channels they currently neglect."
                )

        return jsonify({
            "company": company,
            "engagement_rate": f"{engagement}%",
            "top_topics": top_topics,
            "report": report_text
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/competitors/match_context', methods=['POST'])
@login_required
def match_competitors_context():
    """Uses AI to identify and automatically add relevant competitors for the active trend context."""
    data = request.get_json() or {}
    topic = data.get('topic', '').strip()
    category = data.get('category', '').strip()

    if not topic:
        return jsonify({"error": "Topic context is required"}), 400

    competitors_list = []
    # Try using Groq if GROQ_KEY is present
    if GROQ_KEY:
        try:
            prompt = f"""
            Identify exactly 3 real-world competitor companies or brands that are highly relevant to the trend/topic: '{topic}' (Category: '{category}').
            For each competitor, provide:
            1. Company/Brand Name (keep it concise, e.g. "Zara" or "Nike")
            2. Simulated Engagement Rate (a float percentage between 1.5 and 9.5, e.g. 5.4)
            3. Top Content Topics (a comma-separated string of 3-4 topics, e.g. "Virtual Try-On, Fast Fashion, Social Lookbooks")
            4. Content Strategy Summary (a brief one-sentence description, e.g. "Leverages visual catalogs on Instagram, creator styling Reels, and lookbooks.")

            Return your response strictly in JSON format as a JSON object with a single key "competitors" containing a list of objects with the keys:
            "company", "engagement_rate", "top_topics", "content_strategy".
            Do not include any other text, comments or markdown wrapper.
            """
            system_prompt = "You are a competitive intelligence system that outputs strictly raw JSON."
            response_json = generate_groq_content(prompt, system_prompt=system_prompt, json_mode=True)
            if response_json:
                parsed = json.loads(response_json)
                competitors_list = parsed.get("competitors", [])
        except Exception as e:
            print(f"AI match competitor error: {e}")

    # Fallback if Groq offline or failed
    if not competitors_list:
        cat_lower = category.lower()
        topic_lower = topic.lower()
        if "fashion" in cat_lower or "zara" in topic_lower or "retail" in cat_lower or "apparel" in cat_lower:
            competitors_list = [
                {
                    "company": "Zara",
                    "engagement_rate": 5.4,
                    "top_topics": "Virtual Try-Ons, Fast Fashion, Apparel Catalog",
                    "content_strategy": "Leverages visual catalogs on Instagram, creator styling Reels, and lookbooks."
                },
                {
                    "company": "ASOS",
                    "engagement_rate": 6.2,
                    "top_topics": "DTC E-Commerce, Trend Forecasting, Visual Lookbooks",
                    "content_strategy": "Runs high-volume influencer try-on campaigns on TikTok and email newsletter recommendations."
                },
                {
                    "company": "Shopify Fashion",
                    "engagement_rate": 4.8,
                    "top_topics": "Virtual Dressing Rooms, AR Retail Integrations, Storefront Analytics",
                    "content_strategy": "Focuses on tech-driven merchant case studies and Twitter/X updates showing retail innovation."
                }
            ]
        elif "finance" in cat_lower or "banking" in cat_lower or "fintech" in cat_lower:
            competitors_list = [
                {
                    "company": "Stripe",
                    "engagement_rate": 4.15,
                    "top_topics": "Payment API, Global Billing, Developer Documentation",
                    "content_strategy": "Focuses heavily on clean API docs, developer community support, and tech newsletters."
                },
                {
                    "company": "Robinhood",
                    "engagement_rate": 5.3,
                    "top_topics": "Retail Investing, Crypto Trading, Social Finance",
                    "content_strategy": "Maintains interactive mobile-app alerts, social reels, and educational finance articles."
                },
                {
                    "company": "FinSecure",
                    "engagement_rate": 3.8,
                    "top_topics": "Cybersecurity, Open Banking API, DeFi Regulations",
                    "content_strategy": "Publishes banking compliance whitepapers and hosts regular webinar discussions."
                }
            ]
        elif "technology" in cat_lower or "saas" in cat_lower or "software" in cat_lower:
            competitors_list = [
                {
                    "company": "SaaSify",
                    "engagement_rate": 3.9,
                    "top_topics": "B2B SaaS Automation, CRM Workflows, Product Led Growth",
                    "content_strategy": "Relies on weekly webinars, PLG feature updates, and LinkedIn slider decks."
                },
                {
                    "company": "AdGrowth Media",
                    "engagement_rate": 5.85,
                    "top_topics": "Ad Retargeting, Social Graph Algorithms, Creator Tools",
                    "content_strategy": "Maintains high-frequency posting cadence on LinkedIn and runs creator partner programs."
                },
                {
                    "company": "DevFlow Tools",
                    "engagement_rate": 4.75,
                    "top_topics": "CI/CD Pipeline APIs, GitOps Workflows, Developer Tooling",
                    "content_strategy": "Engages on developer Discord servers, GitHub release logs, and hacker news threads."
                }
            ]
        else:
            competitors_list = [
                {
                    "company": f"{topic} Rival A",
                    "engagement_rate": 3.50,
                    "top_topics": f"{topic} Solutions, Digital Marketing, Growth Hacking",
                    "content_strategy": "Runs weekly inbound marketing blogs and coordinates B2B LinkedIn updates."
                },
                {
                    "company": f"{topic} Rival B",
                    "engagement_rate": 4.80,
                    "top_topics": f"{topic} Automation, Custom Workflow APIs, Systems Integrations",
                    "content_strategy": "Focuses on tech feature walkthrough videos and dev community outreach."
                },
                {
                    "company": f"{topic} Rival C",
                    "engagement_rate": 6.10,
                    "top_topics": f"{topic} DTC Growth, Brand Engagement, Viral Campaigns",
                    "content_strategy": "Publishes active consumer feedback loops and targets visual Instagram/TikTok reels."
                }
            ]

    # Save to database if not present
    saved_competitors = []
    try:
        conn = get_db_connection()
        for comp in competitors_list:
            company_name = comp.get("company", "").strip()
            if not company_name:
                continue
            
            try:
                engagement_rate = float(comp.get("engagement_rate", 4.5))
            except Exception:
                engagement_rate = 4.5
                
            top_topics = comp.get("top_topics", "General, Competitor")
            content_strategy = comp.get("content_strategy", "Digital inbound marketing")
            
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM competitors WHERE LOWER(company) = LOWER(?)", (company_name,))
            row = cursor.fetchone()
            
            if not row:
                cursor.execute(
                    "INSERT INTO competitors (company, engagement_rate, top_topics, content_strategy) VALUES (?, ?, ?, ?)",
                    (company_name, engagement_rate, top_topics, content_strategy)
                )
                conn.commit()
                cursor.execute("SELECT * FROM competitors WHERE LOWER(company) = LOWER(?)", (company_name,))
                row = cursor.fetchone()
            
            saved_competitors.append({
                "competitor_id": row["competitor_id"],
                "company": row["company"],
                "engagement_rate": row["engagement_rate"],
                "top_topics": row["top_topics"],
                "content_strategy": row["content_strategy"]
            })
            
        conn.close()
        return jsonify(saved_competitors)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/competitors', methods=['GET'])
@login_required
def list_competitors():
    """Retrieves all competitors from the database."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM competitors ORDER BY engagement_rate DESC")
        rows = cursor.fetchall()
        conn.close()
        
        competitors = []
        for r in rows:
            competitors.append({
                "competitor_id": r["competitor_id"],
                "company": r["company"],
                "engagement_rate": r["engagement_rate"],
                "top_topics": r["top_topics"],
                "content_strategy": r["content_strategy"]
            })
        return jsonify(competitors)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/competitor/add', methods=['POST'])
@login_required
def add_competitor():
    """Allows manual creation of a custom competitor."""
    data = request.get_json() or {}
    company = data.get('company', '').strip()
    try:
        engagement = float(data.get('engagement_rate', 0.0))
    except (ValueError, TypeError):
        return jsonify({"error": "Engagement rate must be a valid number."}), 400
    top_topics = data.get('top_topics', '').strip()
    strategy = data.get('content_strategy', '').strip()

    if not company or not top_topics or not strategy:
        return jsonify({"error": "All fields (Company, Engagement Rate, Top Topics, Strategy) are required."}), 400

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO competitors (company, engagement_rate, top_topics, content_strategy) VALUES (?, ?, ?, ?)",
            (company, engagement, top_topics, strategy)
        )
        conn.commit()
        conn.close()
        return jsonify({"message": f"Competitor '{company}' added successfully!"})
    except sqlite3.IntegrityError:
        return jsonify({"error": f"Competitor '{company}' already exists."}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/competitor/<int:competitor_id>', methods=['DELETE'])
@login_required
def delete_competitor(competitor_id):
    """Allows deleting a competitor from the database."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM competitors WHERE competitor_id = ?", (competitor_id,))
        conn.commit()
        conn.close()
        return jsonify({"message": "Competitor deleted successfully!"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/alerts', methods=['GET'])
@login_required
def get_alerts():
    """Returns top viral trends for the alert dashboard feed."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT topic, growth_rate, viral_score FROM trends WHERE viral_score >= 85 ORDER BY viral_score DESC LIMIT 5")
        rows = cursor.fetchall()
        conn.close()

        alerts = []
        for r in rows:
            alerts.append({
                "topic": r["topic"],
                "growth": f"+{r['growth_rate']}%",
                "viral_score": r["viral_score"],
                "action": "Create campaign immediately"
            })

        # Fallback alerts
        if not alerts:
            alerts = [
                {"topic": "AI Coding Agents", "growth": "+410%", "viral_score": 92.0, "action": "Launch target campaign"},
                {"topic": "Virtual Try-On", "growth": "+210%", "viral_score": 89.0, "action": "Draft blog posts"},
                {"topic": "DeFi 3.0", "growth": "+120%", "viral_score": 78.0, "action": "Research case study"}
            ]

        return jsonify(alerts)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/trends_history', methods=['GET'])
@login_required
def trends_history():
    """Returns all historically analyzed trends from the DB."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM trends ORDER BY timestamp DESC")
        rows = cursor.fetchall()
        conn.close()

        trends = []
        for r in rows:
            trends.append({
                "trend_id": r["trend_id"],
                "topic": r["topic"],
                "category": r["category"],
                "platform": r["platform"],
                "growth_rate": r["growth_rate"],
                "viral_score": r["viral_score"],
                "sentiment_pos": r["sentiment_pos"],
                "sentiment_neu": r["sentiment_neu"],
                "sentiment_neg": r["sentiment_neg"],
                "prediction_peak": r["prediction_peak"],
                "prediction_score": r["prediction_score"],
                "timestamp": r["timestamp"]
            })
        return jsonify(trends)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/chat', methods=['POST'])
@login_required
def chat():
    """RAG-enhanced TrendGPT chatbot assistant using Groq."""
    data = request.get_json() or {}
    user_msg = data.get('message', '').strip()
    history = data.get('history', [])

    if not user_msg:
        return jsonify({"error": "Message is required"}), 400

    try:
        # 1. RAG Step: Search DB for matching trends
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT topic, category, platform, growth_rate, viral_score, prediction_peak, prediction_score FROM trends")
        all_trends = cursor.fetchall()
        conn.close()

        context_list = []
        for t in all_trends:
            if t['topic'].lower() in user_msg.lower() or any(w in user_msg.lower() for w in t['topic'].lower().split()):
                context_list.append(
                    f"Topic: {t['topic']} (Category: {t['category']}, Platform: {t['platform']}). "
                    f"Growth: +{t['growth_rate']}%, Viral Score: {t['viral_score']}/100. "
                    f"Forecasted Peak: {t['prediction_peak']} with a peak score of {t['prediction_score']}/100."
                )

        context_str = "\n".join(context_list[:3])
        if not context_str:
            context_str = "\n".join([
                f"Topic: {t['topic']} (Category: {t['category']}), Viral Score: {t['viral_score']}/100"
                for t in all_trends[:3]
            ])

        system_prompt = f"""
        You are TrendGPT, the official Conversational AI Trend Intelligence Assistant for the TrendPulse AI platform.
        You help growth marketers, founders, and content creators identify future viral opportunities, select targeting, and brainstorm campaigns.
        
        Use the following database context to ground your answer when relevant:
        {context_str}
        
        Current date/time context: June 2026.
        
        Keep your response friendly, concise, highly professional, actionable, and formatted in clean markdown. 
        If asked to generate content ideas, present them in neat bullet points.
        """

        reply = ""
        if GROQ_KEY:
            try:
                # Format full prompt with history
                full_prompt = ""
                for h in history:
                    role = "User" if h.get("sender") == "user" else "Assistant"
                    full_prompt += f"{role}: {h.get('text')}\n"
                full_prompt += f"User: {user_msg}\nAssistant:"

                reply = generate_groq_content(full_prompt, system_prompt=system_prompt)
            except Exception as e:
                print(f"AI chat error: {e}")

        if not reply:
            # Fallback responses
            reply = generate_chatbot_fallback(user_msg, context_str)

        return jsonify({"reply": reply})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

def generate_chatbot_fallback(message, context):
    msg_lower = message.lower()

    if "trends will dominate" in msg_lower or "next month" in msg_lower or "future" in msg_lower:
        return (
            "Based on our predictive models, **AI Agents** and **AI Coding Agents** are leading growth metrics (+350% and +410% search growth respectively).\n\n"
            "Here is what will dominate next month (July 2026):\n"
            "- 🚀 **Autonomous Workflows**: AI agents executing end-to-end coding and administrative tasks.\n"
            "- 🕶️ **Virtual Fashion Try-Ons**: YouTube & Instagram discussions show +210% growth rate.\n"
            "- 🔐 **Web3 Digital Identities**: High growth on Blogs and tech news forums.\n\n"
            "I recommend starting campaigns around *AI Agent Workflows* as they have a **94/100 viral probability**."
        )
    elif "which topic" in msg_lower or "brand target" in msg_lower:
        return (
            "To maximize ROI, your brand should target **AI Agents** or **Virtual Try-On** technologies.\n\n"
            "**Key Statistics**:\n"
            "- *AI Agents*: Viral score of **94/100** with positive public sentiment (82%). Highly engaging on Reddit.\n"
            "- *Virtual Try-On*: Perfect for lifestyle/fashion brands. Engagement rate is at 5.5% on YouTube.\n\n"
            "Let me know if you would like me to generate specific content templates for either of these!"
        )
    elif "content" in msg_lower or "generate" in msg_lower or "ideas" in msg_lower:
        return (
            "Here are some rapid-fire content campaigns I generated based on current trend telemetry:\n\n"
            "### 📝 Blog Post Ideas\n"
            "- *'How AI Agents are Silently Replacing Standard SaaS Tools'* (Viral Probability: 92%)\n"
            "- *'The Developer's Guide to AI-Augmented Programming in 2026'* (High CTR potential)\n\n"
            "### 🎬 YouTube Title Concept\n"
            "- *'I Let AI Agents Run My SaaS Business for 48 Hours (Insane Results!)'*\n\n"
            "### 💼 LinkedIn Post Draft\n"
            "> The rise of AI Agents is no longer speculative. Organizations implementing agentic systems are reporting a **40% increase in operational velocity**. Is your company building workflow agents, or are you still relying on manual trigger hooks? Let's discuss! #AIAgents #Productivity"
        )
    else:
        return (
            "Hello! I am **TrendGPT**, your Trend Intelligence Assistant. I am plugged into TrendPulse AI's database. "
            "I can tell you about emerging trends, viral forecasting, sentiment analyses, and generate marketing copy.\n\n"
            "Try asking me:\n"
            "- *'What trends will dominate next month?'*\n"
            "- *'Which topic should my brand target?'*\n"
            "- *'Generate content ideas for AI Agents'* "
        )

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
