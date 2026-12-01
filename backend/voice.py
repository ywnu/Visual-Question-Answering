"""Server-only ElevenLabs integration. No placeholder IDs or keys."""
import os
import re
from typing import Literal
import httpx
from pydantic import BaseModel, Field


class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    language: Literal["ar", "en"] = "ar"
    voice: Literal["female", "male"] = "female"
    speed: float = Field(default=1, ge=0.7, le=1.2)


def voice_config():
    has_key = bool(os.getenv("ELEVENLABS_API_KEY", "").strip())
    return {f"{lang}_{gender}": bool(has_key and os.getenv(f"ELEVENLABS_VOICE_{lang.upper()}_{gender.upper()}", "").strip())
            for lang in ("ar", "en") for gender in ("female", "male")}


async def synthesize(request: SpeechRequest):
    key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    voice_id = os.getenv(f"ELEVENLABS_VOICE_{request.language.upper()}_{request.voice.upper()}", "").strip()
    if not key or not voice_id:
        return None
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", voice_id):
        return None
    text = re.sub(r"\bBasir\b", "بَصِير" if request.language == "ar" else "Baseer", request.text, flags=re.I)
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
                                     params={"output_format": "mp3_44100_128"},
                                     headers={"xi-api-key": key, "Accept": "audio/mpeg"},
                                     json={"text": text, "model_id": os.getenv("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2"),
                                           "voice_settings": {"stability": 0.5, "similarity_boost": 0.75, "speed": request.speed}})
        response.raise_for_status()
        return response.content
