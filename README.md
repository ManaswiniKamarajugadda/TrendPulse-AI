# 📈 TrendPulse AI — Multi-Agent Growth & Trend Intelligence Platform

TrendPulse AI is a premium, AI-driven marketing intelligence and predictive trend forecasting platform. Built for growth marketers, founders, and content creators, it analyzes real-time topic telemetry, evaluates virality index using machine learning classifiers, generates cross-channel marketing campaigns, analyzes competitors, and provides a RAG-enhanced conversational agent (TrendGPT) powered by the Groq API.

---

## 🌟 Key Features

### 1. Multi-Agent Scouting Pipeline
An orchestrator that runs four specialized AI agents to process a trend:
*   **ScoutAgent-X1 (Scouting Specialist)**: Scans platforms (Reddit, YouTube, Blogs, News) for spikes in volume, engagement rate, and search growth.
*   **SentiAgent-X2 (Sentiment Analyst)**: Performs NLTK-based and LLM-driven public opinion classification, computing positive, neutral, and negative sentiment breakdowns.
*   **ForecastAgent-X3 (Predictive Growth Forecaster)**: Leverages a Scikit-Learn Random Forest model to calculate a virality score (0-100%) and runs regression modeling to predict peak interest timelines.
*   **AlertAgent-X4 (Viral Opportunity Broadcaster)**: Flags high-potential trends (scores $\ge 90\%$) and broadcasts instant notifications to the Alert Feed.

### 2. AI Content Generator Engine
Produces instant cross-channel content templates for any trending topic:
*   **Blogs**: 5 high-impact blog topics with target outlines.
*   **YouTube**: 5 high-CTR titles designed for search algorithms.
*   **LinkedIn**: 2 complete posts (Thought leadership & engaging question format).
*   **Instagram**: 2 captions with hashtags (lifestyle & action-oriented).
*   **Campaigns**: 2 structured marketing briefs outlining concepts and Call-to-Actions (CTAs).

### 3. Competitor Intelligence Hub
*   Automated context-based competitor mapping using LLMs to match relevant brands to search trends.
*   Generation of AI Competitor Strategy Reports analyzing engagement rate, top topics, and distribution tactics.
*   CRUD interface for manually adding or removing competitor records.

### 4. TrendGPT Chatbot (RAG-Enabled)
An interactive conversational assistant. Before generating responses, it queries the local SQLite database to pull historical context of analyzed trends, providing grounded growth marketing recommendations.

### 5. Premium UI/UX Dashboard
*   Stunning glassmorphism dark-theme dashboard.
*   Interactive telemetry charts powered by Chart.js.
*   Live-updating trend telemetry, content creation interfaces, alerts panel, and chat layout.

---

## 🧬 System Architecture

### 📂 Directory Structure

```
trendpulse-main/
├── README.md                 # Project documentation
├── .gitignore                # Git exclude list
└── viral/                    # Flask Application source directory
    ├── app.py                # Main server entrypoint & REST API handlers
    ├── groq_client.py        # Groq API client integration wrapper
    ├── requirements.txt      # Python dependencies
    ├── .env.example          # Environment variables template
    ├── agents/               # Multi-Agent orchestrators
    │   ├── content_agent.py  # AI Content Generation Agent
    │   └── trend_agent.py    # Trend Scouting Agentic Pipeline
    ├── database/             # Storage configuration & migrations
    │   ├── database.py       # SQLite database initialization & seeding
    │   └── trendpulse.db     # SQLite local database (Auto-generated, Git-ignored)
    ├── models/               # Machine Learning & Analytical pipelines
    │   ├── forecasting.py    # Regression models for trend peak estimation
    │   ├── prediction.py     # Random Forest Classifier for virality probability
    │   └── sentiment.py      # NLTK Sentiment Intensity Analyzer
    ├── templates/            # HTML structural pages
    │   ├── index.html        # Landing page
    │   ├── login.html        # User login
    │   ├── signup.html       # User registration
    │   ├── dashboard.html    # Core metrics screen
    │   ├── monitor.html      # Scouting pipeline control room
    │   ├── predictor.html    # Custom ML virality scoring calculator
    │   ├── competitors.html  # Competitor strategy analysis console
    │   ├── content.html      # Marketing assets workbench
    │   ├── alerts.html       # Hot-alerts feed
    │   ├── history.html      # Analysis timeline
    │   └── chatbot.html      # TrendGPT conversational UI
    └── static/               # Assets folder
        ├── css/
        │   └── style.css     # Premium dark-theme stylesheet
        └── js/
            └── script.js     # AJAX controller & Chart.js renderer
```

### 🔁 Workflow Diagrams

#### Multi-Agent Scouting Pipeline
```mermaid
graph TD
    A[User Inputs Topic] --> B[ScoutAgent-X1]
    B -->|Fetch Telemetry: Growth, Volume, Engagement| C[SentiAgent-X2]
    C -->|Calculate Public Opinion NLTK/LLM| D[ForecastAgent-X3]
    D -->|Evaluate Virality via RandomForest & Regressions| E[AlertAgent-X4]
    E -->|If Score >= 90, trigger notification| F[Save to SQLite Database]
    F --> G[Render telemetry charts on Frontend UI]
```

#### TrendGPT RAG-Enhanced Chatbot Workflow
```mermaid
graph LR
    User[User Message] --> Query[Parse query keywords]
    Query --> DB[(Search SQLite Trends Table)]
    DB -->|Retrieve Matching Trends Context| Prompt[Construct grounded System Prompt]
    Prompt --> API[Send payload to Groq API]
    API -->|LLaMA 3.3 Versatile Response| User
```

---

## 🛠️ Setup & Installation

### Prerequisites
*   Python 3.10 or higher installed.
*   A Groq API key from the [Groq Console](https://console.groq.com/).

### Installation Steps

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/yourusername/trendpulse.git
    cd trendpulse
    ```

2.  **Create & Activate Virtual Environment**:
    *   **Windows**:
        ```powershell
        python -m venv .venv
        .\.venv\Scripts\activate
        ```
    *   **macOS / Linux**:
        ```bash
        python3 -m venv .venv
        source .venv/bin/activate
        ```

3.  **Install Required Dependencies**:
    ```bash
    pip install -r viral/requirements.txt
    ```

4.  **Set Up Configuration Variables**:
    Copy the template environment file:
    ```bash
    cp viral/.env.example viral/.env
    ```
    Open `viral/.env` and update the settings:
    *   `GROQ_API_KEY`: Paste your actual API key starting with `gsk_`.
    *   `FLASK_SECRET_KEY`: Set a unique random string.

5.  **Initialize the Database**:
    Initialize and seed the SQLite tables with demo data:
    ```bash
    python viral/database/database.py
    ```

---

## 🚀 Running the Application

Start the Flask development server:
```bash
python viral/app.py
```
Open your browser and navigate to: **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

### 🔑 Default Login Credentials
The database seeds default accounts on startup:

| Email | Password | Role |
| :--- | :--- | :--- |
| `growth@trendpulse.ai` | `password123` | Growth Marketer |
| `marketer@trendpulse.ai` | `password123` | Content Strategist |

*You can also create a new account using the Sign Up page.*

---

## 🛰️ REST API Documentation

| Endpoint | Method | Authentication | Description |
| :--- | :--- | :--- | :--- |
| `/analyze_trend` | `POST` | Required | Executes the multi-agent telemetry scan, sentiment analysis, and forecasting. |
| `/predict_viral` | `POST` | Required | Scores custom growth, engagement, volume, and sentiment values using Random Forest. |
| `/forecast` | `POST` | Required | Predicts growth curves and trend lifespan values. |
| `/generate_content` | `POST` | Required | Compiles blog post, YouTube title, and social media draft copy. |
| `/api/competitor` | `POST` | Required | Generates an AI Competitive Intelligence Report for a brand name. |
| `/api/competitors/match_context` | `POST` | Required | Matches 3 relevant brands to the current active trend topic context. |
| `/api/chat` | `POST` | Required | Connects with TrendGPT utilizing local database context matching. |

---

## 🎨 Tech Stack & Dependencies

*   **Backend Framework**: [Flask](https://flask.palletsprojects.com/)
*   **LLM API**: [Groq Cloud API](https://groq.com/) (LLaMA-3.3-70b-versatile)
*   **Data Analysis & Modeling**: [Scikit-Learn](https://scikit-learn.org/), [Pandas](https://pandas.pydata.org/), [NumPy](https://numpy.org/)
*   **Sentiment Classifier**: [NLTK](https://www.nltk.org/) (VADER Sentiment Intensity Analyzer)
*   **Database Engine**: [SQLite3](https://www.sqlite.org/)
*   **Frontend Design**: Vanilla CSS (glassmorphism UI layout) & Chart.js telemetry charts
