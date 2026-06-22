import nltk
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from groq_client import generate_groq_content
import os
import random

# Ensure VADER lexicon is downloaded
try:
    nltk.data.find('sentiment/vader_lexicon.zip')
except LookupError:
    nltk.download('vader_lexicon', quiet=True)

class SentimentAnalyzer:
    def __init__(self):
        self.sia = SentimentIntensityAnalyzer()
        self.api_key = os.getenv("GROQ_API_KEY", "")

    def generate_mock_discussions(self, topic):
        """Generates realistic mock sentences for VADER to analyze."""
        api_key = os.getenv("GROQ_API_KEY", "")
        comments = []
        
        if api_key:
            try:
                import json
                prompt = f"""
                Generate 10 realistic short online comments or forum posts (1-2 sentences each) representing online discussions about the topic '{topic}'.
                Provide a natural mix of highly positive, neutral/inquisitive, and critical/negative views.
                
                Provide the output as a JSON array of strings (do not add any markdown block wrapper like ```json or prefix/suffix text, just output the raw JSON string):
                [
                    "comment 1",
                    "comment 2",
                    ...
                ]
                """
                response_text = generate_groq_content(prompt, json_mode=True)
                comments = json.loads(response_text)
                if isinstance(comments, list) and len(comments) > 0:
                    return comments
            except Exception as e:
                print(f"[SentimentAnalyzer] Groq dynamic discussion generation failed: {e}. Falling back to templates.")

        # Fallback static templates
        templates_positive = [
            f"I am extremely excited about {topic}! It saves so much time.",
            f"The new developments in {topic} are absolutely mind-blowing.",
            f"This is a game-changer. {topic} makes everything so much easier.",
            f"I've been using {topic} recently and the productivity boost is real.",
            f"Really impressed with how reliable {topic} has become.",
            f"Can't wait to see how {topic} evolves. It's the future.",
            f"Honestly, {topic} is the best thing that happened this year."
        ]
        templates_neutral = [
            f"Just read an article about {topic}. Still trying to figure out its impact.",
            f"We are looking into adopting {topic} but need more evaluation.",
            f"There are pros and cons to using {topic} in daily work.",
            f"Is anyone else using {topic}? How does it compare to older methods?",
            f"Interesting details about {topic}. Let's see what happens next.",
            f"Comparing {topic} with existing standards. Both have merits.",
            f"Here is a summary of the latest news on {topic}."
        ]
        templates_negative = [
            f"I tried {topic} but it's way too complicated and slow.",
            f"Concerned about the cost and privacy issues with {topic}.",
            f"Honestly, {topic} feels overhyped and underdelivers.",
            f"Had a terrible experience trying to integrate {topic} into our stack.",
            f"I am worried that {topic} will replace jobs and cause disruption.",
            f"The security vulnerabilities in {topic} are alarming.",
            f"Don't waste your time on {topic}, it is not ready yet."
        ]

        # Blend comments based on topic characteristics (simulate some variety)
        random.seed(len(topic))
        # Default: 60% positive, 30% neutral, 10% negative
        comments = []
        pos_count = random.randint(5, 8)
        neu_count = random.randint(2, 4)
        neg_count = random.randint(1, 2)

        # Mix them
        for _ in range(pos_count):
            comments.append(random.choice(templates_positive))
        for _ in range(neu_count):
            comments.append(random.choice(templates_neutral))
        for _ in range(neg_count):
            comments.append(random.choice(templates_negative))
            
        random.shuffle(comments)
        return comments

    def analyze(self, topic):
        discussions = self.generate_mock_discussions(topic)
        
        pos_scores = 0
        neu_scores = 0
        neg_scores = 0
        total = len(discussions)

        for comment in discussions:
            scores = self.sia.polarity_scores(comment)
            compound = scores['compound']
            if compound >= 0.05:
                pos_scores += 1
            elif compound <= -0.05:
                neg_scores += 1
            else:
                neu_scores += 1

        pos_pct = round((pos_scores / total) * 100)
        neu_pct = round((neu_scores / total) * 100)
        neg_pct = 100 - pos_pct - neu_pct # Ensure it adds up to exactly 100%

        # Generate AI explanation
        explanation = self.generate_explanation(topic, pos_pct, neu_pct, neg_pct)

        return {
            "positive": pos_pct,
            "neutral": neu_pct,
            "negative": neg_pct,
            "explanation": explanation
        }

    def generate_explanation(self, topic, pos, neu, neg):
        prompt = f"""
        Analyze the public sentiment for the trending topic '{topic}'.
        The public sentiment is: {pos}% Positive, {neu}% Neutral, and {neg}% Negative.
        Provide a concise, 1-2 sentence explanation of why the sentiment is distributed this way.
        Write from the perspective of an AI market intelligence analyst. Focus on the value drivers (e.g., productivity, excitement) and concerns (e.g., complexity, security, jobs).
        Do not output any markdown formatting, headers, or quotes. Just output the explanation text.
        """
        
        # Try Generative AI API first
        if self.api_key:
            try:
                explanation_text = generate_groq_content(prompt)
                if explanation_text:
                    return explanation_text
            except Exception as e:
                print(f"Groq API Error in Sentiment: {e}. Utilizing local explanation fallback.")

        # Smart fallback template generator
        if pos >= 70:
            explanation = f"Users are highly enthusiastic about {topic} because it promises to significantly improve efficiency and unlock new capabilities, though minor concerns remain regarding integration learning curves."
        elif pos >= 50:
            explanation = f"The sentiment around {topic} is generally positive, driven by interest in its functional benefits, while neutral sentiment represents users waiting for more concrete case studies."
        else:
            explanation = f"Public sentiment for {topic} is mixed, reflecting significant debates about its practicality, potential costs, and long-term viability in professional environments."
            
        return explanation

# Singleton instance
sentiment_analyzer = SentimentAnalyzer()

def analyze_sentiment(topic):
    return sentiment_analyzer.analyze(topic)
