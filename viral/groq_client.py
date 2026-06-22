import os
import requests
import json

def strip_markdown(text):
    """Utility to clean up any markdown block wrappers from the model output."""
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        if lines[0].startswith("```json") or lines[0].startswith("```"):
            lines = lines[1:-1]
        text = "\n".join(lines).strip()
    return text

def generate_groq_content(prompt, system_prompt=None, json_mode=False):
    """
    Queries the Groq API endpoint using python requests.
    Supports llama-3.3-70b-versatile as default.
    """
    api_key = os.getenv("GROQ_API_KEY", "")
    if not api_key:
        print("[GroqClient] WARNING: GROQ_API_KEY not found in environment. Falling back to local rules.")
        return ""

    model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.7
    }

    if json_mode:
        # Request JSON mode from Groq API
        payload["response_format"] = {"type": "json_object"}

    try:
        response = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers=headers,
            json=payload,
            timeout=30
        )
        response.raise_for_status()
        res_data = response.json()
        content = res_data["choices"][0]["message"]["content"].strip()
        
        if json_mode:
            content = strip_markdown(content)
            
        return content
    except Exception as e:
        print(f"[GroqClient] API Exception: {e}")
        return ""

if __name__ == "__main__":
    # Test script if executed directly
    from dotenv import load_dotenv
    load_dotenv()
    print("Testing Groq API integration...")
    test_key = os.getenv("GROQ_API_KEY", "")
    if not test_key:
        print("Error: Set GROQ_API_KEY in your env to test.")
    else:
        test_prompt = "Say hello in 5 words."
        reply = generate_groq_content(test_prompt)
        print(f"Prompt: {test_prompt}")
        print(f"Reply: {reply}")
