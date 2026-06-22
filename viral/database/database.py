import sqlite3
import os
from datetime import datetime

DATABASE_PATH = os.path.join(os.path.dirname(__file__), 'trendpulse.db')

def get_db_connection():
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    # Ensure database folder exists
    os.makedirs(os.path.dirname(DATABASE_PATH), exist_ok=True)
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Users Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT
        )
    ''')
    
    # Safe migration: Add password_hash column if it doesn't exist in older databases
    try:
        cursor.execute("ALTER TABLE users ADD COLUMN password_hash TEXT")
    except sqlite3.OperationalError:
        pass # Column already exists
    
    # 2. Trends Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS trends (
            trend_id INTEGER PRIMARY KEY AUTOINCREMENT,
            topic TEXT NOT NULL,
            category TEXT NOT NULL,
            platform TEXT NOT NULL,
            growth_rate REAL NOT NULL,
            viral_score REAL NOT NULL,
            sentiment_pos REAL NOT NULL,
            sentiment_neu REAL NOT NULL,
            sentiment_neg REAL NOT NULL,
            prediction_peak TEXT NOT NULL,
            prediction_score REAL NOT NULL,
            timestamp TEXT NOT NULL
        )
    ''')
    
    # 3. Competitors Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS competitors (
            competitor_id INTEGER PRIMARY KEY AUTOINCREMENT,
            company TEXT NOT NULL UNIQUE,
            engagement_rate REAL NOT NULL,
            top_topics TEXT NOT NULL,
            content_strategy TEXT NOT NULL
        )
    ''')
    
    # 4. Content Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS content (
            content_id INTEGER PRIMARY KEY AUTOINCREMENT,
            topic TEXT NOT NULL,
            blog_ideas TEXT NOT NULL,
            youtube_titles TEXT NOT NULL,
            linkedin_posts TEXT NOT NULL,
            instagram_captions TEXT NOT NULL,
            marketing_campaigns TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    ''')
    
    # Check if we need to seed the tables
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        # Seed users
        from werkzeug.security import generate_password_hash
        h1 = generate_password_hash("password123")
        h2 = generate_password_hash("password123")
        cursor.execute("INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)", ("GrowthHacker", "growth@trendpulse.ai", h1))
        cursor.execute("INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)", ("MarketerAI", "marketer@trendpulse.ai", h2))
    else:
        # Secure existing seeded users if their password_hash is null
        from werkzeug.security import generate_password_hash
        default_hash = generate_password_hash("password123")
        cursor.execute("UPDATE users SET password_hash = ? WHERE password_hash IS NULL", (default_hash,))
        
    cursor.execute("SELECT COUNT(*) FROM trends")
    if cursor.fetchone()[0] == 0:
        # Seed initial trends
        mock_trends = [
            ("AI Agents", "AI", "Reddit", 350.0, 94.0, 82.0, 12.0, 6.0, "July 2026", 96.0, datetime.now().isoformat()),
            ("Generative AI", "AI", "Blogs", 150.0, 87.0, 75.0, 18.0, 7.0, "November 2026", 92.0, datetime.now().isoformat()),
            ("Virtual Try-On", "Fashion", "YouTube", 210.0, 89.0, 80.0, 15.0, 5.0, "August 2026", 93.0, datetime.now().isoformat()),
            ("DeFi 3.0", "Finance", "Blogs", 120.0, 78.0, 60.0, 30.0, 10.0, "September 2026", 85.0, datetime.now().isoformat()),
            ("AI Coding Agents", "AI", "Reddit", 410.0, 92.0, 85.0, 10.0, 5.0, "June 2026", 95.0, datetime.now().isoformat()),
            ("Sustainable Apparel", "Fashion", "News", 85.0, 65.0, 70.0, 20.0, 10.0, "January 2027", 72.0, datetime.now().isoformat()),
            ("Prompt Engineering", "AI", "YouTube", 180.0, 82.0, 68.0, 24.0, 8.0, "October 2026", 88.0, datetime.now().isoformat()),
            ("Digital Identity", "Technology", "News", 95.0, 70.0, 55.0, 35.0, 10.0, "December 2026", 76.0, datetime.now().isoformat()),
            ("Autonomous Driving", "Technology", "Blogs", 130.0, 75.0, 64.0, 26.0, 10.0, "March 2027", 80.0, datetime.now().isoformat()),
            ("Quantum Computing", "Technology", "Blogs", 115.0, 72.0, 78.0, 18.0, 4.0, "May 2027", 79.0, datetime.now().isoformat())
        ]
        
        cursor.executemany('''
            INSERT INTO trends (topic, category, platform, growth_rate, viral_score, sentiment_pos, sentiment_neu, sentiment_neg, prediction_peak, prediction_score, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', mock_trends)
        
    cursor.execute("SELECT COUNT(*) FROM competitors")
    if cursor.fetchone()[0] == 0:
        # Seed competitors
        mock_competitors = [
            ("SaaSify", 4.2, "AI Tools, Automation, SaaS Growth", "Focuses heavily on technical blog posts, LinkedIn thought leadership, and product demo videos on YouTube. Posting frequency is 3-4 times a week, highlighting developer productivity."),
            ("AdGrowth Media", 6.8, "Marketing Automation, AI Copywriting", "Mainly active on Instagram and YouTube with highly visual interactive content, user case-studies, and video guides on scaling marketing operations."),
            ("TrendSeeker Inc", 3.5, "Trend Analysis, Retail Tech", "Relies on bi-weekly email newsletters, deep-dive industry white papers, and Twitter threads explaining e-commerce and retail trends.")
        ]
        
        cursor.executemany('''
            INSERT INTO competitors (company, engagement_rate, top_topics, content_strategy)
            VALUES (?, ?, ?, ?)
        ''', mock_competitors)
        
    conn.commit()
    conn.close()

if __name__ == '__main__':
    init_db()
    print("Database initialized successfully at:", DATABASE_PATH)
