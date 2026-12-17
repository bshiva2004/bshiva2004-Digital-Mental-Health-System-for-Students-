from google import genai
from google.genai import types
import ollama
import time
from core.config import GEMINI_KEYS, GEMINI_MODEL, OLLAMA_MODEL, OLLAMA_BASE_URL

def _try_gemini(prompt: str, system: str, key: str) -> str:
    # Initialize the client directly with the specific key
    client = genai.Client(api_key=key)
    
    # Generate content using the new models.generate_content syntax
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system,
        )
    )
    return response.text.strip()
def _try_ollama(prompt: str, system: str) -> str:
    client = ollama.Client(host=OLLAMA_BASE_URL)
    response = client.chat(
        model=OLLAMA_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user",   "content": prompt},
        ]
    )
    return response["message"]["content"].strip()

def generate(prompt: str, system: str) -> tuple[str, str]:
    """
    Try Gemini keys in order → fallback to Ollama.
    Returns (reply_text, model_used_label)
    """
    for idx, key in enumerate(GEMINI_KEYS):
        try:
            reply = _try_gemini(prompt, system, key)
            return reply, f"gemini-key-{idx + 1}"
        except Exception as e:
            print(f"⚠️  Gemini key-{idx + 1} failed: {e}")
            time.sleep(0.5)
            continue

    # All Gemini keys exhausted → Ollama
    print("⚠️  All Gemini keys failed. Falling back to Ollama...")
    try:
        reply = _try_ollama(prompt, system)
        return reply, f"ollama-{OLLAMA_MODEL}"
    except Exception as e:
        raise RuntimeError(f"Ollama fallback also failed: {e}")