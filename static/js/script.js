document.addEventListener("DOMContentLoaded", () => {
    // Determine current page context based on body ID
    if (document.getElementById("dashboard-page")) initDashboard();
    if (document.getElementById("monitor-page")) initMonitor();
    if (document.getElementById("predictor-page")) initPredictor();
    if (document.getElementById("competitors-page")) initCompetitor();
    if (document.getElementById("content-page")) initContentPage();
    if (document.getElementById("alerts-page")) initAlertsPage();
    if (document.getElementById("history-page")) initHistory();
    if (document.getElementById("chatbot-page")) initChatbot();

    // Universal Context initialization
    initGlobalContext();
});

// Global chart pointers
let sentimentChart = null;
let forecastChart = null;
let engagementChart = null;

// ==========================================================================
// UTILITIES
// ==========================================================================

function fallbackCopyTextToClipboard(text, button) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
        const successful = document.execCommand('copy');
        if (successful) {
            showCopyFeedback(button);
        }
    } catch (err) {
        console.error('Fallback: Oops, unable to copy', err);
    }
    document.body.removeChild(textArea);
}

function copyText(text, button) {
    if (!navigator.clipboard) {
        fallbackCopyTextToClipboard(text, button);
        return;
    }
    navigator.clipboard.writeText(text).then(() => {
        showCopyFeedback(button);
    }, (err) => {
        console.error('Async: Could not copy text: ', err);
    });
}

function showCopyFeedback(button) {
    const originalText = button.innerHTML;
    button.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
    button.classList.add("copied");
    setTimeout(() => {
        button.innerHTML = originalText;
        button.classList.remove("copied");
    }, 2000);
}

// ==========================================================================
// HUB/DASHBOARD CONTROLLER
// ==========================================================================

function initDashboard() {
    loadStats();
    loadDashboardAlerts();
    loadDashboardRecentHits();
}

async function loadStats() {
    try {
        const res = await fetch("/api/dashboard_stats");
        const stats = await res.json();
        if (!stats.error) {
            document.getElementById("stat-total-trends").textContent = stats.total_trends ?? "0";
            document.getElementById("stat-avg-score").textContent = stats.average_viral_score ?? "0%";
            document.getElementById("stat-avg-growth").textContent = stats.trending_growth ?? "+0%";
            document.getElementById("stat-active-agents").textContent = stats.active_agents ?? "5 Running";
        }
    } catch (err) {
        console.error("Failed to load dashboard stats:", err);
    }
}

async function loadDashboardAlerts() {
    try {
        const res = await fetch("/api/alerts");
        const alerts = await res.json();
        const deck = document.getElementById("alert-deck-container");
        if (deck && !alerts.error) {
            deck.innerHTML = "";
            alerts.slice(0, 3).forEach(alert => {
                const card = document.createElement("div");
                card.className = "alert-card";
                card.innerHTML = `
                    <div class="alert-card-header">🚀 Emerging Alert</div>
                    <div class="alert-card-title">${alert.topic}</div>
                    <div class="alert-card-metrics">
                        <span>📈 Growth: <strong>${alert.growth}</strong></span>
                        <span>🔥 Score: <strong>${alert.viral_score}/100</strong></span>
                    </div>
                    <a href="/monitor?topic=${encodeURIComponent(alert.topic)}" class="alert-card-btn">
                        Scout Opportunity &rarr;
                    </a>
                `;
                deck.appendChild(card);
            });
        }
    } catch (err) {
        console.error("Failed to load dashboard alerts:", err);
    }
}

async function loadDashboardRecentHits() {
    const tbody = document.getElementById("dashboard-recent-hits");
    if (!tbody) return;

    try {
        const res = await fetch("/api/trends_history");
        const trends = await res.json();
        if (!trends.error && trends.length > 0) {
            tbody.innerHTML = "";
            trends.slice(0, 5).forEach(t => {
                const row = document.createElement("tr");
                const date = new Date(t.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                row.innerHTML = `
                    <td><strong>${t.topic}</strong></td>
                    <td><span class="catalog-category">${t.category}</span></td>
                    <td><i class="fa-solid fa-share-nodes"></i> ${t.platform}</td>
                    <td class="text-success" style="font-weight:700;">+${t.growth_rate}%</td>
                    <td><strong>${t.viral_score}/100</strong></td>
                    <td><span style="font-size:0.85rem; color:var(--text-muted);">${date}</span></td>
                `;
                tbody.appendChild(row);
            });
        } else {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No scouting records found. Try running a scout scan!</td></tr>`;
        }
    } catch (err) {
        console.error("Failed to load dashboard recent hits:", err);
    }
}

// ==========================================================================
// TREND SCOUT & FORECASTER
// ==========================================================================

function initMonitor() {
    const monitorForm = document.getElementById("trend-monitor-form");
    if (monitorForm) {
        monitorForm.addEventListener("submit", handleTrendMonitorSubmit);
    }

    // Auto-populate query parameters if present (e.g. from alert link)
    const urlParams = new URLSearchParams(window.location.search);
    const topicParam = urlParams.get('topic');
    if (topicParam) {
        document.getElementById("monitor-topic").value = topicParam;
        // Auto trigger submit after short render window
        setTimeout(() => {
            if (monitorForm) monitorForm.dispatchEvent(new Event('submit'));
        }, 100);
    } else {
        // Prepopulate from active context if present
        const activeTopic = localStorage.getItem('activeTopic');
        if (activeTopic) {
            document.getElementById("monitor-topic").value = activeTopic;
            const activeCategory = localStorage.getItem('activeCategory');
            if (activeCategory) {
                document.getElementById("monitor-category").value = activeCategory;
            }
            const activePlatform = localStorage.getItem('activePlatform');
            if (activePlatform) {
                document.getElementById("monitor-platform").value = activePlatform;
            }
        }
    }
}

async function handleTrendMonitorSubmit(e) {
    e.preventDefault();
    const topic = document.getElementById("monitor-topic").value.trim();
    const category = document.getElementById("monitor-category").value;
    const platform = document.getElementById("monitor-platform").value;
    const submitBtn = document.getElementById("monitor-submit-btn");

    if (!topic) return;

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> Scanning...`;

    try {
        const response = await fetch("/analyze_trend", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic, category, platform })
        });
        const state = await response.json();

        if (state.error) {
            alert(`Error: ${state.error}`);
            return;
        }

        // Save active context in localStorage
        localStorage.setItem('activeTopic', state.topic);
        localStorage.setItem('activeCategory', state.category);
        localStorage.setItem('activePlatform', state.platform);
        localStorage.setItem('activeGrowthRate', state.growth_rate);
        localStorage.setItem('activeEngagementRate', state.engagement_rate || 5.0);
        localStorage.setItem('activeSentimentCompound', state.sentiment_compound);
        localStorage.setItem('activeDiscussionVolume', state.discussion_volume || 1500);
        localStorage.setItem('activeViralScore', state.viral_score);
        localStorage.setItem('activeRiskLevel', state.risk_level);

        // Show/refresh context bar
        showFloatingContextBar();

        document.getElementById("monitoring-results").style.display = "block";
        document.getElementById("output-topic").textContent = state.topic;
        document.getElementById("output-growth").textContent = `+${state.growth_rate}%`;
        document.getElementById("output-risk").textContent = state.risk_level;
        document.getElementById("output-status").textContent = state.growth_rate > 200 ? "Emerging Trend" : "Steady Growth";

        // Draw ML forecasting and sentiment analytics using state
        renderSentiment(state.topic, state.sentiment_pos, state.sentiment_neu, state.sentiment_neg, state.sentiment_explanation);
        renderForecast(state.topic, state.trajectory, state.prediction_peak, state.prediction_score, state.lifetime_months);

        // Load AI Recommendations
        loadAIRecommendations(state.topic);
    } catch (err) {
        console.error("Pipeline Scan failed:", err);
        alert("Scan failed. Error: " + err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `Analyze Trend`;
    }
}

function renderSentiment(topic, positive, neutral, negative, explanation) {
    const posBar = document.getElementById("senti-bar-pos");
    const neuBar = document.getElementById("senti-bar-neu");
    const negBar = document.getElementById("senti-bar-neg");

    posBar.style.width = `${positive}%`;
    neuBar.style.width = `${neutral}%`;
    negBar.style.width = `${negative}%`;

    document.getElementById("senti-val-pos").textContent = `${positive}%`;
    document.getElementById("senti-val-neu").textContent = `${neutral}%`;
    document.getElementById("senti-val-neg").textContent = `${negative}%`;

    document.getElementById("senti-explanation").innerHTML = `<strong>AI Market Intelligence Analyst:</strong> "${explanation}"`;

    const canvas = document.getElementById("sentimentChartCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (sentimentChart) {
        sentimentChart.destroy();
    }

    sentimentChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Positive', 'Neutral', 'Negative'],
            datasets: [{
                data: [positive, neutral, negative],
                backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            cutout: '70%'
        }
    });
}

function renderForecast(topic, trajectory, peakTime, peakScore, lifetime) {
    document.getElementById("forecast-peak-time").textContent = peakTime;
    document.getElementById("forecast-peak-score").textContent = `${peakScore}/100`;
    document.getElementById("forecast-lifetime").textContent = `${lifetime} Months`;

    const labels = trajectory.map(t => t.month);
    const dataPoints = trajectory.map(t => t.score);

    const canvas = document.getElementById("forecastChartCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (forecastChart) {
        forecastChart.destroy();
    }

    forecastChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Popularity Score Forecast',
                data: dataPoints,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#6366f1',
                pointBorderColor: '#ffffff',
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    min: 0,
                    max: 100,
                    grid: { color: 'rgba(0, 0, 0, 0.05)' }
                },
                x: {
                    grid: { display: false }
                }
            }
        }
    });
}

async function loadAIRecommendations(topic) {
    const section = document.getElementById("content-recommendations-results");
    const container = document.getElementById("content-rec-grid-container");
    if (!container) return;

    container.innerHTML = `<div style="grid-column: span 2; text-align:center; padding: 30px;">
        <span class="spinner"></span> Drafting content strategies using Advanced Groq LLM...
    </div>`;
    section.style.display = "block";

    try {
        const res = await fetch("/generate_content", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic })
        });
        const campaign = await res.json();

        if (campaign.error) {
            container.innerHTML = `<p class="text-danger">Content drafting failed: ${campaign.error}</p>`;
            return;
        }

        // Construct cards with unique Copy to Clipboard features
        container.innerHTML = `
            <div class="content-tab-card">
                <div class="copy-header">
                    <span class="content-tab-title" style="margin-bottom:0; border:none; padding:0;">📝 Blog Outlines</span>
                    <button class="copy-btn" onclick="copyText(\`${campaign.blog_ideas.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`, this)">
                        <i class="fa-solid fa-copy"></i> Copy
                    </button>
                </div>
                <div class="content-tab-body">${campaign.blog_ideas}</div>
            </div>
            <div class="content-tab-card">
                <div class="copy-header">
                    <span class="content-tab-title" style="margin-bottom:0; border:none; padding:0;">🎬 High-CTR Video Titles</span>
                    <button class="copy-btn" onclick="copyText(\`${campaign.youtube_titles.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`, this)">
                        <i class="fa-solid fa-copy"></i> Copy
                    </button>
                </div>
                <div class="content-tab-body">${campaign.youtube_titles}</div>
            </div>
            <div class="content-tab-card">
                <div class="copy-header">
                    <span class="content-tab-title" style="margin-bottom:0; border:none; padding:0;">💼 Thought-Leadership LinkedIn Post</span>
                    <button class="copy-btn" onclick="copyText(\`${campaign.linkedin_posts.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`, this)">
                        <i class="fa-solid fa-copy"></i> Copy
                    </button>
                </div>
                <div class="content-tab-body">${campaign.linkedin_posts}</div>
            </div>
            <div class="content-tab-card">
                <div class="copy-header">
                    <span class="content-tab-title" style="margin-bottom:0; border:none; padding:0;">📸 Social Media Captions</span>
                    <button class="copy-btn" onclick="copyText(\`${campaign.instagram_captions.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`, this)">
                        <i class="fa-solid fa-copy"></i> Copy
                    </button>
                </div>
                <div class="content-tab-body">${campaign.instagram_captions}</div>
            </div>
            <div class="content-tab-card" style="grid-column: 1 / -1">
                <div class="copy-header">
                    <span class="content-tab-title" style="margin-bottom:0; border:none; padding:0;">📣 Master Marketing Campaign Blueprint</span>
                    <button class="copy-btn" onclick="copyText(\`${campaign.marketing_campaigns.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`, this)">
                        <i class="fa-solid fa-copy"></i> Copy
                    </button>
                </div>
                <div class="content-tab-body">${campaign.marketing_campaigns}</div>
            </div>
        `;
    } catch (err) {
        console.error("Content recommendation fetch failed:", err);
        container.innerHTML = `<p class="text-danger">Failed to fetch content campaigns.</p>`;
    }
}

// ==========================================================================
// VIRALITY PREDICTOR
// ==========================================================================

let predictorState = {
    comparisonMode: false,
    activeScenario: 'A', // 'A' or 'B'
    scenarioA: {
        growth: 245,
        eng: 8.5,
        senti: 0.76,
        vol: 1200,
        result: null
    },
    scenarioB: {
        growth: 150,
        eng: 4.2,
        senti: 0.10,
        vol: 500,
        result: null
    }
};

function initPredictor() {
    const predictorForm = document.getElementById("viral-predictor-form");
    if (predictorForm) {
        predictorForm.addEventListener("submit", handlePredictorSubmit);
    }
    
    // Load scouted trends into dropdown select
    loadScoutedTrendsDropdown();

    // Set up range slider listeners
    setupRangeSliders();

    // Set up comparison and real-time checkbox event listeners
    const compareCheckbox = document.getElementById("comparison-mode-checkbox");
    if (compareCheckbox) {
        compareCheckbox.addEventListener("change", handleComparisonModeToggle);
    }

    const realtimeCheckbox = document.getElementById("realtime-mode-checkbox");
    if (realtimeCheckbox) {
        realtimeCheckbox.addEventListener("change", () => {
            const row = document.getElementById("pred-submit-row");
            if (row) {
                row.style.display = realtimeCheckbox.checked ? "none" : "flex";
            }
            if (realtimeCheckbox.checked) {
                triggerDebouncedPrediction();
            }
        });
        // Initial state hide submit button if auto-predict is on
        const row = document.getElementById("pred-submit-row");
        if (row && realtimeCheckbox.checked) {
            row.style.display = "none";
        }
    }

    // Set up tabs switching
    const tabA = document.getElementById("tab-scenario-a");
    const tabB = document.getElementById("tab-scenario-b");
    if (tabA && tabB) {
        tabA.addEventListener("click", () => switchScenarioTab('A'));
        tabB.addEventListener("click", () => switchScenarioTab('B'));
    }

    // Check if active context is set in localStorage
    const activeTopic = localStorage.getItem('activeTopic');
    if (activeTopic) {
        const growth = localStorage.getItem('activeGrowthRate');
        const eng = localStorage.getItem('activeEngagementRate') || 8.5;
        const senti = localStorage.getItem('activeSentimentCompound') || 0.76;
        const vol = localStorage.getItem('activeDiscussionVolume') || 1200;

        predictorState.scenarioA.growth = growth || 245;
        predictorState.scenarioA.eng = eng;
        predictorState.scenarioA.senti = senti;
        predictorState.scenarioA.vol = vol;

        loadInputsFromState('A');
        triggerDebouncedPrediction();
    } else {
        loadInputsFromState('A');
    }
}

function setupRangeSliders() {
    const fields = ['growth', 'eng', 'senti', 'vol'];
    fields.forEach(f => {
        const numInput = document.getElementById(`pred-${f}`);
        const rangeInput = document.getElementById(`pred-${f}-range`);
        const valSpan = document.getElementById(`pred-${f}-val`);

        if (numInput && rangeInput) {
            // Update range from number
            numInput.addEventListener("input", () => {
                rangeInput.value = numInput.value;
                if (valSpan) valSpan.textContent = f === 'senti' ? numInput.value : numInput.value + (f === 'eng' ? '%' : (f === 'growth' ? '%' : ''));
                saveCurrentInputsToState();
                triggerDebouncedPrediction();
            });

            // Update number from range
            rangeInput.addEventListener("input", () => {
                numInput.value = rangeInput.value;
                if (valSpan) valSpan.textContent = f === 'senti' ? rangeInput.value : rangeInput.value + (f === 'eng' ? '%' : (f === 'growth' ? '%' : ''));
                saveCurrentInputsToState();
                triggerDebouncedPrediction();
            });
        }
    });
}

function saveCurrentInputsToState() {
    const active = predictorState.activeScenario;
    const dest = active === 'A' ? predictorState.scenarioA : predictorState.scenarioB;

    dest.growth = parseFloat(document.getElementById("pred-growth").value) || 0;
    dest.eng = parseFloat(document.getElementById("pred-eng").value) || 0;
    dest.senti = parseFloat(document.getElementById("pred-senti").value) || 0;
    dest.vol = parseInt(document.getElementById("pred-vol").value) || 0;
}

function loadInputsFromState(scenario) {
    const src = scenario === 'A' ? predictorState.scenarioA : predictorState.scenarioB;

    document.getElementById("pred-growth").value = src.growth;
    document.getElementById("pred-growth-range").value = src.growth;
    document.getElementById("pred-growth-val").textContent = src.growth + '%';

    document.getElementById("pred-eng").value = src.eng;
    document.getElementById("pred-eng-range").value = src.eng;
    document.getElementById("pred-eng-val").textContent = src.eng + '%';

    document.getElementById("pred-senti").value = src.senti;
    document.getElementById("pred-senti-range").value = src.senti;
    document.getElementById("pred-senti-val").textContent = src.senti;

    document.getElementById("pred-vol").value = src.vol;
    document.getElementById("pred-vol-range").value = src.vol;
    document.getElementById("pred-vol-val").textContent = src.vol;
}

function switchScenarioTab(scenario) {
    if (predictorState.activeScenario === scenario) return;
    
    // Save current values first
    saveCurrentInputsToState();
    
    predictorState.activeScenario = scenario;
    loadInputsFromState(scenario);

    // Update UI active tab class
    const tabA = document.getElementById("tab-scenario-a");
    const tabB = document.getElementById("tab-scenario-b");
    
    if (scenario === 'A') {
        tabA.className = "btn btn-primary";
        tabA.textContent = "Scenario A (Active)";
        tabB.className = "btn btn-secondary";
        tabB.textContent = "Scenario B";
    } else {
        tabA.className = "btn btn-secondary";
        tabA.textContent = "Scenario A";
        tabB.className = "btn btn-primary";
        tabB.textContent = "Scenario B (Active)";
    }
}

function handleComparisonModeToggle() {
    const checkbox = document.getElementById("comparison-mode-checkbox");
    if (!checkbox) return;

    predictorState.comparisonMode = checkbox.checked;

    const singleBox = document.getElementById("single-scenario-results");
    const compareBox = document.getElementById("compare-scenario-results");
    const tabRow = document.getElementById("scenario-tabs-row");

    if (predictorState.comparisonMode) {
        singleBox.style.display = "none";
        compareBox.style.display = "grid";
        tabRow.style.display = "flex";
        // Sync values
        saveCurrentInputsToState();
    } else {
        singleBox.style.display = "grid";
        compareBox.style.display = "none";
        tabRow.style.display = "none";
        // Reset to Scenario A
        switchScenarioTab('A');
    }

    triggerDebouncedPrediction();
}

let predictTimeout = null;
function triggerDebouncedPrediction() {
    const realtimeMode = document.getElementById("realtime-mode-checkbox")?.checked;
    if (!realtimeMode) return;

    clearTimeout(predictTimeout);
    predictTimeout = setTimeout(() => {
        handlePredictorSubmit(null);
    }, 250);
}

async function handlePredictorSubmit(e) {
    if (e) e.preventDefault();
    
    // Save current active tab values to state
    saveCurrentInputsToState();

    const submitBtn = document.getElementById("predictor-submit-btn");
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `Calculating...`;
    }

    const runPredictionCall = async (metrics) => {
        const res = await fetch("/predict_viral", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                search_growth: metrics.growth,
                engagement_rate: metrics.eng,
                sentiment_score: metrics.senti,
                discussion_volume: metrics.vol
            })
        });
        return await res.json();
    };

    try {
        document.getElementById("predictor-results").style.display = "block";

        if (predictorState.comparisonMode) {
            const [dataA, dataB] = await Promise.all([
                runPredictionCall(predictorState.scenarioA),
                runPredictionCall(predictorState.scenarioB)
            ]);

            if (dataA.error || dataB.error) {
                alert(`Error running scenario comparison prediction.`);
                return;
            }

            predictorState.scenarioA.result = dataA;
            predictorState.scenarioB.result = dataB;

            // Render A in UI
            document.getElementById("pred-score-value-a").textContent = `${dataA.viral_score}/100`;
            document.getElementById("pred-prob-value-a").textContent = `Viral Probability: ${dataA.viral_probability}`;
            const badgeA = document.getElementById("pred-risk-badge-a");
            badgeA.textContent = dataA.risk;
            badgeA.className = "badge-risk " + getRiskClass(dataA.viral_score);
            document.getElementById("pred-verdict-text-a").innerHTML = getStrategicVerdictMarkup(dataA.viral_score);

            // Render B in UI
            document.getElementById("pred-score-value-b").textContent = `${dataB.viral_score}/100`;
            document.getElementById("pred-prob-value-b").textContent = `Viral Probability: ${dataB.viral_probability}`;
            const badgeB = document.getElementById("pred-risk-badge-b");
            badgeB.textContent = dataB.risk;
            badgeB.className = "badge-risk " + getRiskClass(dataB.viral_score);
            document.getElementById("pred-verdict-text-b").innerHTML = getStrategicVerdictMarkup(dataB.viral_score);

            // Render comparison chart
            renderComparisonChart(predictorState.scenarioA, predictorState.scenarioB);

        } else {
            const data = await runPredictionCall(predictorState.scenarioA);
            if (data.error) {
                alert(`Error: ${data.error}`);
                return;
            }

            predictorState.scenarioA.result = data;

            document.getElementById("pred-score-value").textContent = `${data.viral_score}/100`;
            document.getElementById("pred-prob-value").textContent = `Viral Probability: ${data.viral_probability}`;
            const badge = document.getElementById("pred-risk-badge");
            badge.textContent = data.risk;
            badge.className = "badge-risk " + getRiskClass(data.viral_score);
            document.getElementById("pred-verdict-text").innerHTML = getStrategicVerdictMarkup(data.viral_score);

            // Render single chart
            renderSingleEngagementChart(predictorState.scenarioA.growth, predictorState.scenarioA.eng, predictorState.scenarioA.vol);
        }
    } catch (err) {
        console.error(err);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `Predict Score`;
        }
    }
}

function getRiskClass(score) {
    if (score >= 90) return "risk-hot";
    if (score >= 75) return "risk-high";
    if (score >= 50) return "risk-steady";
    return "risk-low";
}

function getStrategicVerdictMarkup(score) {
    if (score >= 90) {
        return `<strong>🚀 Extreme Virality Alert (Verdict: Strong Invest)</strong><br>
        Topic is scaling exponentially. Public sentiment is highly positive and engagement rates are high. Strong target for social/search ads.`;
    } else if (score >= 75) {
        return `<strong>🔥 High Potential Opportunity (Verdict: Highly Recommended)</strong><br>
        Healthy telemetry metrics. Trend rising steadily with low fatigue risk. Ideal for blogs, developer guides, or newsletters.`;
    } else if (score >= 50) {
        return `<strong>📈 Moderate Growth (Verdict: Monitor Closely)</strong><br>
        Stable interest but hasn't achieved viral escape velocity yet. Suggest secondary tags or observing for future spikes.`;
    } else {
        return `<strong>⚠️ Low Viability (Verdict: Avoid / Hold)</strong><br>
        Weak search growth, low volume, or negative sentiment. Hold off on marketing spend.`;
    }
}

function renderSingleEngagementChart(growth, engagement, volume) {
    const canvas = document.getElementById("engagementChartCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (engagementChart) {
        engagementChart.destroy();
    }

    engagementChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Search Growth (x10)', 'Engagement Rate (x100)', 'Discussion Vol'],
            datasets: [{
                data: [growth * 10, engagement * 100, volume],
                backgroundColor: ['#6366f1', '#ec4899', '#f59e0b'],
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { grid: { color: 'rgba(0,0,0,0.05)' } } }
        }
    });
}

function renderComparisonChart(scenarioA, scenarioB) {
    const canvas = document.getElementById("engagementChartCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (engagementChart) {
        engagementChart.destroy();
    }

    engagementChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Search Growth (x10)', 'Engagement Rate (x100)', 'Discussion Vol'],
            datasets: [
                {
                    label: 'Scenario A',
                    data: [scenarioA.growth * 10, scenarioA.eng * 100, scenarioA.vol],
                    backgroundColor: 'rgba(99, 102, 241, 0.85)',
                    borderRadius: 6
                },
                {
                    label: 'Scenario B',
                    data: [scenarioB.growth * 10, scenarioB.eng * 100, scenarioB.vol],
                    backgroundColor: 'rgba(236, 72, 153, 0.85)',
                    borderRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: true, position: 'top' } },
            scales: {
                y: { grid: { color: 'rgba(0,0,0,0.05)' } }
            }
        }
    });
}

// ==========================================================================
// COMPETITOR AUDIT
// ==========================================================================

let competitorsData = [];
let competitorsChart = null;
let activeCompetitorName = null;
let selectedCompetitorsForCompare = [];

function initCompetitor() {
    const competitorForm = document.getElementById("competitor-form");
    if (competitorForm) {
        competitorForm.addEventListener("submit", handleCompetitorSubmit);
    }

    const addForm = document.getElementById("add-competitor-form");
    if (addForm) {
        addForm.addEventListener("submit", handleAddCompetitorSubmit);
    }

    // Landscape search filter
    const searchFilter = document.getElementById("competitor-search-filter");
    if (searchFilter) {
        searchFilter.addEventListener("input", (e) => {
            const val = e.target.value.toLowerCase().trim();
            const filtered = competitorsData.filter(c => c.company.toLowerCase().includes(val));
            renderCompetitorList(filtered, activeCompetitorName);
        });
    }

    // AI Action Plan Checklist button
    const actionBtn = document.getElementById("generate-action-btn");
    if (actionBtn) {
        actionBtn.addEventListener("click", handleGenerateActionChecklist);
    }

    // Initial load
    const activeTopic = localStorage.getItem('activeTopic');
    const activeCategory = localStorage.getItem('activeCategory');

    if (activeTopic) {
        // Show loading state in list container
        const container = document.getElementById("competitor-list-container");
        if (container) {
            container.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-muted);"><span class="spinner"></span> AI is matching competitors for "${activeTopic}"...</div>`;
        }

        fetch("/api/competitors/match_context", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic: activeTopic, category: activeCategory })
        })
        .then(res => res.json())
        .then(data => {
            if (data.error) {
                console.error("AI competitor match failed:", data.error);
                loadCompetitorsList();
                return;
            }

            loadCompetitorsList().then(() => {
                // Auto-compare matched competitors
                selectedCompetitorsForCompare = [];
                data.forEach(comp => {
                    const found = competitorsData.find(c => c.company.toLowerCase() === comp.company.toLowerCase());
                    if (found) {
                        selectedCompetitorsForCompare.push(found);
                    }
                });

                if (selectedCompetitorsForCompare.length > 0) {
                    activeCompetitorName = selectedCompetitorsForCompare[0].company;
                    updateComparisonState();
                    renderCompetitorList(competitorsData, activeCompetitorName);

                    const titleText = document.getElementById("report-title-text");
                    if (titleText) {
                        titleText.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles text-secondary"></i> AI Matched Comparison for "${activeTopic}"`;
                    }
                }
            });
        })
        .catch(err => {
            console.error("Error matching competitors:", err);
            loadCompetitorsList();
        });
    } else {
        loadCompetitorsList();
    }
}

async function loadCompetitorsList(selectedName = null) {
    try {
        const res = await fetch("/api/competitors");
        const list = await res.json();

        if (list.error) {
            console.error("Failed to load competitors:", list.error);
            return;
        }

        competitorsData = list;
        renderCompetitorList(list, selectedName);
        renderCompetitorsChart(list);
    } catch (err) {
        console.error("Error loading competitors:", err);
    }
}

function renderCompetitorList(list, selectedName = null) {
    const container = document.getElementById("competitor-list-container");
    if (!container) return;

    if (list.length === 0) {
        container.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-muted);">No competitors tracked yet. Scan or add one above!</div>`;
        return;
    }

    container.innerHTML = "";
    list.forEach(c => {
        const card = document.createElement("div");
        const isSelected = selectedName && c.company.toLowerCase() === selectedName.toLowerCase();
        
        card.className = `competitor-list-item glass-card ${isSelected ? 'active' : ''}`;
        card.style.cssText = "cursor: pointer; display: flex; align-items: center; padding: 14px 18px; border-radius: 12px; margin-bottom: 2px; gap: 12px;";
        
        // Truncate topics if too long
        let topics = c.top_topics;
        if (topics.length > 40) {
            topics = topics.substring(0, 37) + "...";
        }

        const isChecked = selectedCompetitorsForCompare.some(sc => sc.competitor_id === c.competitor_id);

        card.innerHTML = `
            <div onclick="toggleCompetitorSelection(${c.competitor_id}, event)" style="display: flex; align-items: center; justify-content: center;">
                <input type="checkbox" class="compare-checkbox" ${isChecked ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer; accent-color: var(--secondary);">
            </div>
            <div style="flex: 1; min-width: 0;" onclick="loadCompetitorReport('${c.company.replace(/'/g, "\\'")}')">
                <h4 style="margin: 0 0 4px 0; font-size: 1rem; color: var(--text-main); font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${c.company}</h4>
                <span style="font-size: 0.8rem; color: var(--text-muted); display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"><strong>Topics:</strong> ${topics}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 12px; margin-left: 6px;">
                <span class="badge-risk risk-steady" style="padding: 4px 10px; font-size: 0.75rem; font-weight: 700; white-space: nowrap;">${c.engagement_rate}% Eng</span>
                <button onclick="handleDeleteCompetitor(${c.competitor_id}, '${c.company.replace(/'/g, "\\'")}', event)" class="delete-comp-btn" title="Delete competitor">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;
        container.appendChild(card);
    });
}

function toggleCompetitorSelection(competitorId, event) {
    if (event) event.stopPropagation();

    const competitor = competitorsData.find(c => c.competitor_id === competitorId);
    if (!competitor) return;

    const idx = selectedCompetitorsForCompare.findIndex(sc => sc.competitor_id === competitorId);
    if (idx > -1) {
        selectedCompetitorsForCompare.splice(idx, 1);
    } else {
        if (selectedCompetitorsForCompare.length >= 4) {
            alert("You can compare up to 4 competitors side-by-side to maintain a premium layout.");
            if (event && event.target) event.target.checked = false;
            return;
        }
        selectedCompetitorsForCompare.push(competitor);
    }

    // Refresh UI list cards checkbox state
    renderCompetitorList(competitorsData, activeCompetitorName);

    // Update compare UI state
    updateComparisonState();
}

function updateComparisonState() {
    const badge = document.getElementById("compare-count-badge");
    const count = selectedCompetitorsForCompare.length;

    if (badge) {
        badge.textContent = `${count} selected`;
        badge.style.display = count > 0 ? "inline-block" : "none";
    }

    const placeholder = document.getElementById("competitor-placeholder");
    const resultBox = document.getElementById("competitor-result-box");
    const compareBox = document.getElementById("competitors-compare-box");
    const titleText = document.getElementById("report-title-text");
    const sourceBadge = document.getElementById("report-source-badge");

    if (count >= 2) {
        if (placeholder) placeholder.style.display = "none";
        if (resultBox) resultBox.style.display = "none";
        if (compareBox) compareBox.style.display = "flex";

        titleText.innerHTML = `<i class="fa-solid fa-code-compare text-secondary"></i> Competitor Analysis & Comparison`;
        sourceBadge.textContent = "Comparison View";
        sourceBadge.style.background = "rgba(236, 72, 153, 0.1)";
        sourceBadge.style.color = "var(--secondary)";

        renderCompareTable();
        renderCompetitorsChart(competitorsData);

    } else {
        if (compareBox) compareBox.style.display = "none";

        titleText.innerHTML = `<i class="fa-solid fa-file-invoice text-secondary"></i> Strategic Growth Report`;
        
        if (activeCompetitorName) {
            if (placeholder) placeholder.style.display = "none";
            if (resultBox) resultBox.style.display = "flex";
            sourceBadge.textContent = "Database Loaded";
            sourceBadge.style.background = "rgba(16, 185, 129, 0.1)";
            sourceBadge.style.color = "var(--success)";
        } else {
            if (placeholder) placeholder.style.display = "flex";
            if (resultBox) resultBox.style.display = "none";
            sourceBadge.textContent = "DB Locked";
            sourceBadge.style.background = "rgba(16, 185, 129, 0.1)";
            sourceBadge.style.color = "var(--success)";
        }

        renderCompetitorsChart(competitorsData);
    }
}

function renderCompareTable() {
    const headerRow = document.getElementById("compare-table-headers");
    const tableBody = document.getElementById("compare-table-body");
    if (!headerRow || !tableBody) return;

    headerRow.innerHTML = `<th style="padding: 12px; font-weight: 700; color: var(--text-muted); border-bottom: 2px solid rgba(0,0,0,0.05);">Metrics</th>`;
    selectedCompetitorsForCompare.forEach(c => {
        const th = document.createElement("th");
        th.style.cssText = "padding: 12px; font-weight: 700; color: var(--primary-dark); border-bottom: 2px solid rgba(0,0,0,0.05);";
        th.textContent = c.company;
        headerRow.appendChild(th);
    });

    tableBody.innerHTML = "";

    const rowsConfig = [
        { label: "Engagement Rate", key: "engagement_rate", format: val => `<strong>${val}%</strong>` },
        { label: "Top Topics", key: "top_topics", format: val => `<span class="text-primary" style="font-weight:600;">${val}</span>` },
        { label: "Strategy Summary", key: "content_strategy", format: val => `<span style="font-size:0.85rem; line-height:1.4;">${val}</span>` }
    ];

    rowsConfig.forEach(rowInfo => {
        const tr = document.createElement("tr");
        tr.style.cssText = "border-bottom: 1px solid rgba(0,0,0,0.05);";
        
        let cellMarkup = `<td style="padding: 12px; font-weight: 700; color: var(--text-main); white-space: nowrap;">${rowInfo.label}</td>`;
        selectedCompetitorsForCompare.forEach(c => {
            cellMarkup += `<td style="padding: 12px; vertical-align: top;">${rowInfo.format(c[rowInfo.key])}</td>`;
        });
        
        tr.innerHTML = cellMarkup;
        tableBody.appendChild(tr);
    });
}

function renderCompetitorsChart(list) {
    const canvas = document.getElementById("competitorsChartCanvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (competitorsChart) {
        competitorsChart.destroy();
    }

    let labels = [];
    let dataPoints = [];
    let backgroundColors = [];

    if (selectedCompetitorsForCompare.length >= 2) {
        labels = selectedCompetitorsForCompare.map(c => c.company);
        dataPoints = selectedCompetitorsForCompare.map(c => c.engagement_rate);
        backgroundColors = selectedCompetitorsForCompare.map((c, i) => {
            const colors = ['rgba(99, 102, 241, 0.85)', 'rgba(236, 72, 153, 0.85)', 'rgba(16, 185, 129, 0.85)', 'rgba(245, 158, 11, 0.85)'];
            return colors[i % colors.length];
        });
    } else {
        const sortedList = [...list].sort((a, b) => b.engagement_rate - a.engagement_rate).slice(0, 10);
        labels = sortedList.map(c => c.company);
        dataPoints = sortedList.map(c => c.engagement_rate);
        backgroundColors = sortedList.map(c => {
            const isCurrentActive = activeCompetitorName && c.company.toLowerCase() === activeCompetitorName.toLowerCase();
            return isCurrentActive ? 'rgba(236, 72, 153, 0.85)' : 'rgba(99, 102, 241, 0.65)';
        });
    }

    competitorsChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Engagement Rate (%)',
                data: dataPoints,
                backgroundColor: backgroundColors,
                borderColor: '#6366f1',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
                    title: {
                        display: true,
                        text: 'Engagement %',
                        font: { size: 10, weight: 'bold' }
                    }
                },
                x: { grid: { display: false } }
            }
        }
    });
}

async function loadCompetitorReport(companyName) {
    activeCompetitorName = companyName;
    
    const checklistContainer = document.getElementById("action-checklist-container");
    if (checklistContainer) checklistContainer.style.display = "none";

    const placeholder = document.getElementById("competitor-placeholder");
    const resultBox = document.getElementById("competitor-result-box");
    const reportBody = document.getElementById("comp-report-body");
    
    selectedCompetitorsForCompare = [];
    updateComparisonState();

    if (placeholder) placeholder.style.display = "none";
    if (resultBox) resultBox.style.display = "flex";
    
    const localComp = competitorsData.find(c => c.company.toLowerCase() === companyName.toLowerCase());
    if (localComp) {
        document.getElementById("comp-output-name").textContent = localComp.company;
        document.getElementById("comp-output-engagement").textContent = `${localComp.engagement_rate}%`;
        document.getElementById("comp-output-topics").textContent = localComp.top_topics;
        document.getElementById("comp-output-strategy").textContent = localComp.content_strategy;
        document.getElementById("report-source-badge").textContent = "Database Loaded";
        document.getElementById("report-source-badge").style.background = "rgba(16, 185, 129, 0.1)";
        document.getElementById("report-source-badge").style.color = "var(--success)";
    }

    reportBody.innerHTML = `<div style="text-align:center; padding:30px;"><span class="spinner"></span> Generating AI Strategy Growth Report...</div>`;

    renderCompetitorList(competitorsData, companyName);

    try {
        const res = await fetch("/api/competitor", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ competitor_name: companyName })
        });
        const data = await res.json();

        if (data.error) {
            reportBody.innerHTML = `<p class="text-danger">Failed to generate strategy report: ${data.error}</p>`;
            return;
        }

        document.getElementById("comp-output-name").textContent = data.company;
        document.getElementById("comp-output-engagement").textContent = data.engagement_rate;
        document.getElementById("comp-output-topics").textContent = data.top_topics;
        
        const strategyText = localComp ? localComp.content_strategy : "AI Analyzed Web Telemetry";
        document.getElementById("comp-output-strategy").textContent = strategyText;

        reportBody.innerHTML = parseMarkdownReport(data.report);
    } catch (err) {
        console.error(err);
        reportBody.innerHTML = `<p class="text-danger">Network error generating strategy report.</p>`;
    }
}

function handleGenerateActionChecklist() {
    const container = document.getElementById("action-checklist-container");
    const itemsDiv = document.getElementById("action-checklist-items");
    if (!container || !itemsDiv) return;

    container.style.display = "block";
    itemsDiv.innerHTML = `<div style="text-align:center; padding:10px;"><span class="spinner"></span> Generating Actionable Checklist items...</div>`;

    const name = document.getElementById("comp-output-name").textContent || activeCompetitorName || "Competitor";
    const topics = (document.getElementById("comp-output-topics").textContent || "").toLowerCase();
    const strategy = (document.getElementById("comp-output-strategy").textContent || "").toLowerCase();

    const actions = [];
    actions.push(`Analyze and catalog ${name}'s exact keyword targets using SEO domain tools.`);
    
    if (topics.includes("ai") || topics.includes("automation") || topics.includes("software")) {
        actions.push("Build a B2B product demonstration directory for listing on directories like ProductHunt and AlternativeTo.");
        actions.push("Draft a technical B2B feature-comparison infographic showcasing the specific limits of their B2B SaaS tooling.");
    } else if (topics.includes("retail") || topics.includes("fashion") || topics.includes("commerce") || topics.includes("zara") || topics.includes("apparel")) {
        actions.push("Deploy localized creator-marketing micro-campaigns on visual networks (Instagram & TikTok) focusing on cost-advantages.");
        actions.push("Audit visual product catalog CTRs to compare landing-page layout and image appeal against their design.");
    } else if (topics.includes("finance") || topics.includes("banking") || topics.includes("security")) {
        actions.push("Design in-depth security and compliance whitepapers to directly address data privacy concerns in marketing copy.");
        actions.push("Launch B2B email sequence campaigns comparing API onboarding times and system latency benchmarks.");
    } else {
        actions.push(`Produce 3 high-authority blog articles targeting the specific keyword themes: ${topics}.`);
    }

    if (strategy.includes("linkedin") || strategy.includes("b2b")) {
        actions.push("Publish daily educational slide-decks and professional opinion columns on LinkedIn targeting corporate managers.");
    }
    if (strategy.includes("youtube") || strategy.includes("video") || strategy.includes("reels")) {
        actions.push(`Sponsor dev influencers for video integrations and launch 15-second visual workflow guides on YouTube Shorts.`);
    }
    if (strategy.includes("newsletter") || strategy.includes("email") || strategy.includes("thread")) {
        actions.push("Establish a weekly high-CTR marketing newsletter with actionable trend summaries to hijack their subscriber base.");
    }

    actions.push(`Configure brand alerts on Google Alerts/Reddit to track conversations mentioning ${name} in real-time.`);

    setTimeout(() => {
        itemsDiv.innerHTML = "";
        actions.forEach((act, idx) => {
            const label = document.createElement("label");
            label.style.cssText = "display: flex; align-items: flex-start; gap: 10px; cursor: pointer; padding: 10px; background: rgba(255,255,255,0.4); border-radius: 8px; border: 1px solid var(--glass-border); transition: var(--transition-smooth); margin-bottom: 0;";
            
            label.onmouseover = () => { label.style.background = 'rgba(255,255,255,0.7)'; };
            label.onmouseout = () => { label.style.background = 'rgba(255,255,255,0.4)'; };

            label.innerHTML = `
                <input type="checkbox" style="margin-top: 3px; accent-color: var(--success); cursor: pointer;" onchange="this.nextElementSibling.style.textDecoration = this.checked ? 'line-through' : 'none'; this.nextElementSibling.style.opacity = this.checked ? '0.6' : '1';">
                <span style="font-size: 0.85rem; color: var(--text-main); font-weight: 500; line-height: 1.4;">${act}</span>
            `;
            itemsDiv.appendChild(label);
        });
    }, 300);
}

async function handleCompetitorSubmit(e) {
    e.preventDefault();
    const input = document.getElementById("competitor-name-input");
    const name = input.value.trim();
    const submitBtn = document.getElementById("competitor-submit-btn");

    if (!name) return;

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> Scanning...`;

    try {
        // Run report load (which handles API fetch + DB insert + display)
        await loadCompetitorReport(name);
        
        // Refresh list to show newly added competitor
        await loadCompetitorsList(name);
        input.value = "";
    } catch (err) {
        console.error(err);
        alert("Scan failed.");
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `Scan`;
    }
}

async function handleAddCompetitorSubmit(e) {
    e.preventDefault();
    const company = document.getElementById("add-comp-name").value.trim();
    const engagement_rate = document.getElementById("add-comp-engagement").value;
    const top_topics = document.getElementById("add-comp-topics").value.trim();
    const content_strategy = document.getElementById("add-comp-strategy").value.trim();
    const submitBtn = document.getElementById("add-comp-submit-btn");

    if (!company || !engagement_rate || !top_topics || !content_strategy) return;

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> Saving...`;

    try {
        const res = await fetch("/api/competitor/add", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ company, engagement_rate, top_topics, content_strategy })
        });
        const data = await res.json();

        if (data.error) {
            alert(data.error);
            return;
        }

        // Hide form and reset
        document.getElementById("add-competitor-form").reset();
        if (typeof toggleAddCompetitorForm === "function") {
            toggleAddCompetitorForm();
        }

        // Reload lists and load report for the new competitor
        await loadCompetitorsList(company);
        await loadCompetitorReport(company);
    } catch (err) {
        console.error(err);
        alert("Failed to add competitor.");
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `Save Competitor`;
    }
}

async function handleDeleteCompetitor(id, name, event) {
    event.stopPropagation(); // Prevent card selection

    if (!confirm(`Are you sure you want to delete '${name}' from your competitor landscape?`)) {
        return;
    }

    try {
        const res = await fetch(`/api/competitor/${id}`, {
            method: "DELETE"
        });
        const data = await res.json();

        if (data.error) {
            alert(data.error);
            return;
        }

        // Reset report display if deleted competitor was active
        if (activeCompetitorName && activeCompetitorName.toLowerCase() === name.toLowerCase()) {
            activeCompetitorName = null;
            const placeholder = document.getElementById("competitor-placeholder");
            const resultBox = document.getElementById("competitor-result-box");
            if (placeholder) placeholder.style.display = "flex";
            if (resultBox) resultBox.style.display = "none";
        }

        // Reload list and redraw chart
        await loadCompetitorsList();
    } catch (err) {
        console.error(err);
        alert("Failed to delete competitor.");
    }
}

function parseMarkdownReport(text) {
    if (!text) return "";
    let html = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/### (.*?)\n/g, '<h4 style="font-size:1.15rem; color:var(--primary-dark); margin: 15px 0 10px 0;">$1</h4>')
        .replace(/## (.*?)\n/g, '<h3 style="font-size:1.25rem; color:var(--primary-dark); margin: 20px 0 10px 0;">$1</h3>')
        .replace(/# (.*?)\n/g, '<h2 style="font-size:1.4rem; color:var(--primary-dark); margin: 25px 0 10px 0;">$1</h2>')
        .replace(/> (.*?)\n/g, '<blockquote style="border-left: 3px solid var(--secondary); padding-left: 10px; margin: 10px 0; font-style: italic; color: var(--text-muted);">$1</blockquote>')
        .replace(/- (.*?)\n/g, '<li style="margin-bottom: 5px;">$1</li>')
        .replace(/\n/g, '<br>');

    if (html.includes("<li")) {
        html = html.replace(/(<li style="margin-bottom: 5px;">.*?<\/li>)/gs, '<ul style="margin-left: 20px; margin-bottom: 10px;">$1</ul>');
    }
    return html;
}

// ==========================================================================
// AI COPYWRITER & MARKETING CONTENT GENERATOR
// ==========================================================================

function initContentPage() {
    const contentForm = document.getElementById("content-generator-form");
    if (contentForm) {
        contentForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const topic = document.getElementById("content-topic-input").value.trim();
            if (topic) {
                loadAIRecommendations(topic);
            }
        });
    }

    // Handle pre-filled parameter if navigated from history
    const urlParams = new URLSearchParams(window.location.search);
    const topicParam = urlParams.get('topic');
    if (topicParam) {
        document.getElementById("content-topic-input").value = topicParam;
        setTimeout(() => {
            if (contentForm) contentForm.dispatchEvent(new Event('submit'));
        }, 100);
    } else {
        // Prepopulate from active context
        const activeTopic = localStorage.getItem('activeTopic');
        if (activeTopic) {
            document.getElementById("content-topic-input").value = activeTopic;
            setTimeout(() => {
                if (contentForm) contentForm.dispatchEvent(new Event('submit'));
            }, 200);
        }
    }
}

// ==========================================================================
// ALERTS FEED PAGE
// ==========================================================================

function initAlertsPage() {
    loadAlertsFeed();
}

async function loadAlertsFeed() {
    const list = document.getElementById("alerts-full-list");
    if (!list) return;

    try {
        const res = await fetch("/api/alerts");
        const alerts = await res.json();

        if (alerts.error) {
            list.innerHTML = `<p class="text-danger">Failed to load alerts: ${alerts.error}</p>`;
            return;
        }

        list.innerHTML = "";
        alerts.forEach(alert => {
            const item = document.createElement("div");
            const isHot = alert.viral_score >= 90;
            item.className = `glass-card alert-item-card ${isHot ? 'risk-hot' : ''}`;
            item.innerHTML = `
                <div>
                    <div class="alert-info-title">
                        ${isHot ? '🔥' : '📈'} ${alert.topic}
                    </div>
                    <div class="alert-metrics-row">
                        <span><strong>Growth:</strong> <span class="text-success">${alert.growth}</span></span>
                        <span><strong>Viral Score:</strong> ${alert.viral_score}/100</span>
                        <span><strong>Classification:</strong> ${isHot ? 'Critical Opportunity' : 'High Priority'}</span>
                    </div>
                </div>
                <div class="alert-action-col">
                    <a href="/monitor?topic=${encodeURIComponent(alert.topic)}" class="alert-btn">
                        <i class="fa-solid fa-satellite-dish"></i> Run Sweep
                    </a>
                </div>
            `;
            list.appendChild(item);
        });
    } catch (err) {
        console.error(err);
        list.innerHTML = `<p class="text-danger">Failed to retrieve alerts from server.</p>`;
    }
}

// ==========================================================================
// scout DATABASE HISTORY
// ==========================================================================

let historyData = [];

function initHistory() {
    loadScoutHistory();

    const searchInput = document.getElementById("history-search-input");
    const categoryFilter = document.getElementById("history-category-filter");

    if (searchInput) searchInput.addEventListener("input", filterHistory);
    if (categoryFilter) categoryFilter.addEventListener("change", filterHistory);
}

async function loadScoutHistory() {
    const tbody = document.getElementById("history-list-tbody");
    if (!tbody) return;

    try {
        const res = await fetch("/api/trends_history");
        historyData = await res.json();

        if (historyData.error) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-danger">Failed to load database history: ${historyData.error}</td></tr>`;
            return;
        }

        renderHistoryTable(historyData);
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="8" class="text-danger">Error fetching historical trends.</td></tr>`;
    }
}

function renderHistoryTable(data) {
    const tbody = document.getElementById("history-list-tbody");
    if (!tbody) return;

    if (data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:30px;">No historical trends match your criteria.</td></tr>`;
        return;
    }

    tbody.innerHTML = "";
    data.forEach(t => {
        const row = document.createElement("tr");
        const date = new Date(t.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        row.innerHTML = `
            <td><strong>${t.topic}</strong></td>
            <td><span class="catalog-category">${t.category}</span></td>
            <td><i class="fa-solid fa-share-nodes"></i> ${t.platform}</td>
            <td class="text-success" style="font-weight:700;">+${t.growth_rate}%</td>
            <td><strong>${t.viral_score}/100</strong></td>
            <td><strong>${t.prediction_peak}</strong> (${t.prediction_score}/100)</td>
            <td><span style="font-size:0.85rem; color:var(--text-muted);">${date}</span></td>
            <td>
                <a href="/content?topic=${encodeURIComponent(t.topic)}" class="analyze-history-btn" title="Generate Copy">
                    <i class="fa-solid fa-wand-magic-sparkles"></i> Copywrite
                </a>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function filterHistory() {
    const query = document.getElementById("history-search-input").value.toLowerCase().trim();
    const category = document.getElementById("history-category-filter").value;

    const filtered = historyData.filter(item => {
        const matchesQuery = item.topic.toLowerCase().includes(query) || item.category.toLowerCase().includes(query) || item.platform.toLowerCase().includes(query);
        const matchesCategory = category === "ALL" || item.category === category;
        return matchesQuery && matchesCategory;
    });

    renderHistoryTable(filtered);
}

// ==========================================================================
// CHATBOT CONTROLLER (TRENDGPT)
// ==========================================================================

let chatHistory = [];

function initChatbot() {
    const input = document.getElementById("chat-message-input");
    const sendBtn = document.getElementById("chat-send-btn");

    if (sendBtn) {
        sendBtn.addEventListener("click", sendChatMessage);
    }
    if (input) {
        input.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                sendChatMessage();
            }
        });
    }

    const chips = document.querySelectorAll(".chat-chip");
    chips.forEach(chip => {
        chip.addEventListener("click", () => {
            if (input) {
                input.value = chip.textContent.trim();
                sendChatMessage();
            }
        });
    });

    appendMessage("agent", "Welcome! I am **TrendGPT**, your Trend Intelligence Assistant. I am connected directly to our predictive databases and Advanced Groq AI models. Ask me anything about upcoming trends, competitor dynamics, or write content campaigns.");
}

async function sendChatMessage() {
    const input = document.getElementById("chat-message-input");
    if (!input) return;

    const message = input.value.trim();
    if (!message) return;

    input.value = "";

    appendMessage("user", message);

    const loader = document.getElementById("typing-loader");
    if (loader) {
        loader.style.display = "flex";
        scrollToBottom();
    }

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message, history: chatHistory })
        });
        const data = await response.json();

        if (loader) {
            loader.style.display = "none";
        }

        if (data.error) {
            appendMessage("agent", `⚠️ Error: Could not complete your request. ${data.error}`);
        } else {
            appendMessage("agent", data.reply);
        }
    } catch (err) {
        console.error(err);
        if (loader) loader.style.display = "none";
        appendMessage("agent", "⚠️ Failed to connect to server. Ensure Flask backend is online.");
    }
}

function appendMessage(sender, text) {
    const messageBox = document.getElementById("chat-messages-container");
    if (!messageBox) return;

    const messageDiv = document.createElement("div");
    messageDiv.className = `message message-${sender}`;

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    let parsedText = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/### (.*?)\n/g, '<h3>$1</h3>')
        .replace(/> (.*?)\n/g, '<blockquote>$1</blockquote>')
        .replace(/- (.*?)\n/g, '<li>$1</li>')
        .replace(/\n/g, '<br>');

    if (parsedText.includes("<li>")) {
        parsedText = parsedText.replace(/(<li>.*?<\/li>)/gs, '<ul>$1</ul>');
    }

    messageDiv.innerHTML = `
        <div class="message-bubble">
            ${parsedText}
        </div>
        <span class="message-time">${timeStr}</span>
    `;

    messageBox.appendChild(messageDiv);

    chatHistory.push({ sender, text });
    scrollToBottom();
}

function scrollToBottom() {
    const container = document.getElementById("chat-messages-container");
    if (container) {
        container.scrollTop = container.scrollHeight;
    }
}

// ==========================================================================
// CONNECTED PIPELINE CONTEXT WORKFLOW & PREDICTOR ENHANCEMENTS
// ==========================================================================

function initGlobalContext() {
    // 1. Sync URL parameters to context if present (e.g. ?topic=AI%20Agents)
    const urlParams = new URLSearchParams(window.location.search);
    const topicParam = urlParams.get('topic');
    if (topicParam) {
        syncTopicContextFromDatabase(topicParam);
    } else {
        showFloatingContextBar();
    }
}

async function syncTopicContextFromDatabase(topic) {
    try {
        const res = await fetch("/api/trends_history");
        const trends = await res.json();
        if (!trends.error) {
            const trend = trends.find(t => t.topic.toLowerCase() === topic.toLowerCase());
            if (trend) {
                // Save context
                localStorage.setItem('activeTopic', trend.topic);
                localStorage.setItem('activeCategory', trend.category);
                localStorage.setItem('activePlatform', trend.platform);
                localStorage.setItem('activeGrowthRate', trend.growth_rate);
                localStorage.setItem('activeEngagementRate', (trend.engagement_rate || 5.2));
                const comp = (trend.sentiment_pos - trend.sentiment_neg) / 100.0;
                localStorage.setItem('activeSentimentCompound', comp.toFixed(2));
                localStorage.setItem('activeDiscussionVolume', trend.discussion_volume || 1800);
                localStorage.setItem('activeViralScore', trend.viral_score);
                localStorage.setItem('activeRiskLevel', trend.risk_level || 'Steady');
            }
        }
    } catch (err) {
        console.error("Failed to sync context from database:", err);
    } finally {
        showFloatingContextBar();
    }
}

function showFloatingContextBar() {
    const activeTopic = localStorage.getItem('activeTopic');
    if (!activeTopic) {
        const bar = document.getElementById("global-pipeline-bar");
        if (bar) bar.remove();
        return;
    }

    let bar = document.getElementById("global-pipeline-bar");
    if (!bar) {
        bar = document.createElement("div");
        bar.id = "global-pipeline-bar";
        bar.className = "context-pipeline-bar glass-card";
        bar.style.cssText = "position: fixed; bottom: 20px; left: 50%; transform: translate(-50%, 0); z-index: 1000; padding: 12px 24px; border-radius: 50px; display: flex; align-items: center; gap: 16px; box-shadow: 0 10px 40px rgba(0,0,0,0.15); border: 1px solid var(--primary-light); background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(10px);";
        document.body.appendChild(bar);
    }

    const currentPath = window.location.pathname;
    
    // Check which page is active to highlight links
    const isScout = currentPath.includes("monitor") || document.getElementById("monitor-page");
    const isPredict = currentPath.includes("predictor") || document.getElementById("predictor-page");
    const isCopy = currentPath.includes("content") || document.getElementById("content-page");
    const isComp = currentPath.includes("competitor") || document.getElementById("competitors-page");

    bar.innerHTML = `
        <span style="font-size: 0.9rem; font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
            <i class="fa-solid fa-link text-primary" style="animation: pulse 1.5s infinite;"></i> 
            Active Context: <strong style="color: var(--primary-dark); font-family: var(--font-heading);">${activeTopic}</strong>
        </span>
        <span style="color: var(--text-muted); font-size: 0.8rem;">|</span>
        <div style="display: flex; gap: 8px;">
            <a href="/monitor" class="btn btn-secondary ${isScout ? 'active' : ''}" style="padding: 6px 12px; font-size: 0.8rem; border-radius: 30px; border: 1px solid var(--glass-border);">1. Scout</a>
            <a href="/predictor" class="btn btn-secondary ${isPredict ? 'active' : ''}" style="padding: 6px 12px; font-size: 0.8rem; border-radius: 30px; border: 1px solid var(--glass-border);">2. Predict</a>
            <a href="/content" class="btn btn-secondary ${isCopy ? 'active' : ''}" style="padding: 6px 12px; font-size: 0.8rem; border-radius: 30px; border: 1px solid var(--glass-border);">3. Copywrite</a>
            <a href="/competitors" class="btn btn-secondary ${isComp ? 'active' : ''}" style="padding: 6px 12px; font-size: 0.8rem; border-radius: 30px; border: 1px solid var(--glass-border);">4. Competitors</a>
        </div>
        <button onclick="clearActiveContext(event)" style="background: none; border: none; color: var(--danger); cursor: pointer; padding: 4px; font-size: 1.1rem; display: flex; align-items: center; transition: var(--transition-smooth);" title="Clear Context">
            <i class="fa-solid fa-circle-xmark"></i>
        </button>
    `;
}

function clearActiveContext(event) {
    if (event) event.stopPropagation();
    
    // Clear variables
    localStorage.removeItem('activeTopic');
    localStorage.removeItem('activeCategory');
    localStorage.removeItem('activePlatform');
    localStorage.removeItem('activeGrowthRate');
    localStorage.removeItem('activeEngagementRate');
    localStorage.removeItem('activeSentimentCompound');
    localStorage.removeItem('activeDiscussionVolume');
    localStorage.removeItem('activeViralScore');
    localStorage.removeItem('activeRiskLevel');

    // Remove bar
    const bar = document.getElementById("global-pipeline-bar");
    if (bar) bar.remove();

    // Reload page or reset fields if needed
    window.location.reload();
}

async function loadScoutedTrendsDropdown() {
    const select = document.getElementById("load-scouted-trend-select");
    if (!select) return;

    try {
        const res = await fetch("/api/trends_history");
        const trends = await res.json();
        if (!trends.error && trends.length > 0) {
            select.innerHTML = `<option value="">-- Choose a previously scouted trend to load metrics --</option>`;
            trends.forEach(t => {
                const option = document.createElement("option");
                option.value = t.topic;
                option.textContent = `${t.topic} (${t.category} | Growth: +${t.growth_rate}%)`;
                select.appendChild(option);
            });
            
            // Register select event handler
            select.addEventListener("change", (e) => {
                if (e.target.value) {
                    loadSelectedScoutedTrend(e.target.value, trends);
                }
            });
        }
    } catch (err) {
        console.error("Failed to load scouted trends select options:", err);
    }
}

function loadSelectedScoutedTrend(topicName, trendsList) {
    const trend = trendsList.find(t => t.topic.toLowerCase() === topicName.toLowerCase());
    if (trend) {
        // Pre-populate fields
        document.getElementById("pred-growth").value = trend.growth_rate;
        document.getElementById("pred-eng").value = trend.engagement_rate || 5.2;
        const compound = (trend.sentiment_pos - trend.sentiment_neg) / 100.0;
        document.getElementById("pred-senti").value = compound.toFixed(2);
        document.getElementById("pred-vol").value = trend.discussion_volume || 1800;
        
        // Save this to the global context so it carries over to other tools too!
        localStorage.setItem('activeTopic', trend.topic);
        localStorage.setItem('activeCategory', trend.category);
        localStorage.setItem('activePlatform', trend.platform);
        localStorage.setItem('activeGrowthRate', trend.growth_rate);
        localStorage.setItem('activeEngagementRate', trend.engagement_rate || 5.2);
        localStorage.setItem('activeSentimentCompound', compound.toFixed(2));
        localStorage.setItem('activeDiscussionVolume', trend.discussion_volume || 1800);
        localStorage.setItem('activeViralScore', trend.viral_score);
        localStorage.setItem('activeRiskLevel', trend.risk_level || 'Steady');
        
        // Refresh context bar
        showFloatingContextBar();

        // Auto-run prediction
        const form = document.getElementById("viral-predictor-form");
        if (form) form.dispatchEvent(new Event('submit'));
    }
}
