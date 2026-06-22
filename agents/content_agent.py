import sys
import os
import json
from groq_client import generate_groq_content
from database.database import get_db_connection
from datetime import datetime

# Allow importing from root directory
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

class ContentAgent:
    def __init__(self):
        self.api_key = os.getenv("GROQ_API_KEY", "")

    def generate(self, topic):
        print(f"[ContentAgent]: Generating expanded marketing assets for topic '{topic}'...")
        
        prompt = f"""
        You are a Growth Marketing & Content Intelligence AI Agent.
        Create an extensive, comprehensive content package for the trending topic: '{topic}'.
        
        Provide the output as a JSON object with EXACTLY the following keys (do not add any markdown block wrapper like ```json or prefix/suffix text, just output the raw JSON string):
        {{
            "blog_ideas": "List 5 high-impact blog post titles and brief descriptions (separated by double newlines).",
            "youtube_titles": "List 5 catchy, high-CTR YouTube video titles (separated by double newlines).",
            "linkedin_posts": "Write 2 distinct, complete LinkedIn posts: one thought-leadership post, and one conversational/question-based post (separated by a divider line like '---').",
            "instagram_captions": "Write 2 distinct Instagram captions: one engaging/lifestyle caption, and one informative/action-oriented caption (separated by '---').",
            "marketing_campaigns": "Detail 2 complete marketing campaign ideas, specifying target audiences, concepts, and primary calls-to-action (separated by '---')."
        }}
        """
        
        result = None
        if self.api_key:
            try:
                # Call Groq client with json_mode=True
                response_text = generate_groq_content(prompt, json_mode=True)
                result = json.loads(response_text)
            except Exception as e:
                print(f"[ContentAgent] Groq content generation failed: {e}. Utilizing expanded fallback templates.")
        
        if not result:
            result = self.get_fallback_content(topic)
            
        # Write to SQLite content table
        try:
            conn = get_db_connection()
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO content (topic, blog_ideas, youtube_titles, linkedin_posts, instagram_captions, marketing_campaigns, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', (topic, result["blog_ideas"], result["youtube_titles"], 
                  result["linkedin_posts"], result["instagram_captions"], 
                  result["marketing_campaigns"], datetime.now().isoformat()))
            
            conn.commit()
            conn.close()
        except Exception as e:
            print(f"[ContentAgent] Database save failed: {e}")
            
        return result

    def get_fallback_content(self, topic):
        """Expanded high quality rule-based templates for standard content requirements."""
        blog_ideas = (
            f"1. The Ultimate Guide to {topic}: How to Get Started Today\n"
            f"A comprehensive, step-by-step walkthrough for beginners looking to master the fundamentals.\n\n"
            f"2. Why {topic} is Revolutionizing Our Industry\n"
            f"An analytical breakdown of the major disruptions, structural shifts, and operational benefits.\n\n"
            f"3. 5 Common Mistakes in {topic} (And How to Avoid Them)\n"
            f"A collection of critical pitfalls that teams make and the best practices to ensure smooth implementation.\n\n"
            f"4. How to Scale Your Workflows Using {topic}\n"
            f"Practical case studies and operational templates to help managers automate daily tasks.\n\n"
            f"5. The Next 5 Years of {topic}: Future Trends and Predictions\n"
            f"An industry forecast looking at upcoming technical developments, market demand, and strategic opportunities."
        )
        
        youtube_titles = (
            f"1. I Tried {topic} for 30 Days (My Honest Review!)\n\n"
            f"2. The Future of {topic}: What You Need to Know NOW!\n\n"
            f"3. How to Master {topic} in 10 Minutes (Step-by-Step Tutorial)\n\n"
            f"4. STOP Doing {topic} the Wrong Way! (Avoid these critical mistakes)\n\n"
            f"5. This NEW {topic} Strategy Will Double Your Traffic (Here is the blueprint)"
        )
        
        linkedin_posts = (
            f"📝 **Variant 1: Thought Leadership**\n"
            f"🚀 The momentum behind #{topic.replace(' ', '')} is absolutely incredible right now!\n\n"
            f"As professionals, we are seeing a massive shift in how organizations approach this technology. "
            f"From automation gains to workflow scaling, the benefits are clear.\n\n"
            f"Key takeaways for teams:\n"
            f"✅ Early adoption creates a structural advantage.\n"
            f"✅ Integration requires clean standard operations.\n"
            f"✅ Employee training is critical for success.\n\n"
            f"How is your organization preparing for this? Let's discuss in the comments! 👇\n"
            f"#Innovation #SaaS #GrowthMarketing\n\n"
            f"--- \n\n"
            f"💬 **Variant 2: Conversational & Engaging**\n"
            f"Is it just me, or is #{topic.replace(' ', '')} dominating every professional feed this week? 🤔\n\n"
            f"I have talked to three operators who recently integrated {topic} and the consensus is clear: it's not a fad, it's an operational necessity. But the learning curve is real.\n\n"
            f"What has been your biggest bottleneck when implementing {topic}? Drop a comment below! 👇\n"
            f"#Productivity #Automation #FutureOfWork"
        )
        
        instagram_captions = (
            f"📸 **Variant 1: Lifestyle & Engagement**\n"
            f"The future is here, and it's called {topic}! 🌐✨ Whether you're a builder, marketer, or tech enthusiast, "
            f"keeping up with these shifts is essential. Swipe left to see how it works! ➡️\n\n"
            f"Thoughts? Let us know below! 👇\n\n"
            f"#{topic.replace(' ', '')} #Innovation #SaaS #TechLife #GrowthMindset\n\n"
            f"--- \n\n"
            f"🎨 **Variant 2: Informative & Action-oriented**\n"
            f"Let's talk about {topic}. 💡 It's changing the landscape faster than we think. "
            f"Check out the link in our bio for a complete step-by-step breakdown on how to start today! 🔗\n\n"
            f"#{topic.replace(' ', '')} #HowTo #Automation #TechTips"
        )
        
        marketing_campaigns = (
            f"📣 **Campaign 1: The {topic} Mastery Series**\n"
            f"**Concept**: A 3-part webinar series featuring industry practitioners demonstrating practical implementations.\n"
            f"**Target Audience**: Operations Managers, Growth Marketers, and Tech Leads.\n"
            f"**Call to Action**: Register for the free webinar series and download our implementation guidebook.\n\n"
            f"--- \n\n"
            f"📣 **Campaign 2: The {topic} Integration Hackathon**\n"
            f"**Concept**: A community-wide building event where developers construct and showcase integrations for {topic}.\n"
            f"**Target Audience**: Software Developers, Product Managers, and System Architects.\n"
            f"**Call to Action**: Sign up for the hackathon, submit your project, and compete for $5,000 in cash prizes."
        )
        
        return {
            "blog_ideas": blog_ideas,
            "youtube_titles": youtube_titles,
            "linkedin_posts": linkedin_posts,
            "instagram_captions": instagram_captions,
            "marketing_campaigns": marketing_campaigns
        }

# Singleton instance
content_agent_instance = ContentAgent()

def generate_marketing_content(topic):
    return content_agent_instance.generate(topic)
