
"""Server-only ElevenLabs integration. No API keys or secrets exposed."""

import os
import re
from typing import Literal

import httpx
from pydantic import BaseModel, Field


DEFAULT_MODEL = "eleven_multilingual_v2"

# More expressive and energetic voice settings.
DEFAULT_SPEED = 1.12
VOICE_SETTINGS = {
    "stability": 0.35,
    "similarity_boost": 0.75,
    "style": 0.25,
    "use_speaker_boost": True,
}


class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    language: Literal["ar", "en"] = "ar"
    voice: Literal["female", "male"] = "female"
    speed: float = Field(default=DEFAULT_SPEED, ge=0.7, le=1.2)


def voice_config():
    """Return availability of configured voices without exposing secrets."""

    has_key = bool(os.getenv("ELEVENLABS_API_KEY", "").strip())

    return {
        f"{lang}_{gender}": bool(
            has_key
            and os.getenv(
                f"ELEVENLABS_VOICE_{lang.upper()}_{gender.upper()}", ""
            ).strip()
        )
        for lang in ("ar", "en")
        for gender in ("female", "male")
    }


def prepare_text(text: str, language: str) -> str:
    """Prepare assistant name for natural pronunciation."""

    if language == "ar":
        text = re.sub(
            r"\b(?:Basir|Baseer|Basseer)\b",
            "\u0628\u064e\u0635\u064a\u0631",
            text,
            flags=re.IGNORECASE,
        )
    else:
        text = re.sub(
            r"\bBasir\b",
            "Bah-seer",
            text,
            flags=re.IGNORECASE,
        )

    return text.strip()


async def synthesize(request: SpeechRequest):
    """Generate speech using ElevenLabs."""

    key = os.getenv("ELEVENLABS_API_KEY", "").strip()

    voice_id = os.getenv(
        f"ELEVENLABS_VOICE_{request.language.upper()}_{request.voice.upper()}",
        "",
    ).strip()

    if not key or not voice_id:
        return None

    if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", voice_id):
        return None

    text = prepare_text(request.text, request.language)

    settings = {
        **VOICE_SETTINGS,
        "speed": request.speed,
    }

    model_id = os.getenv("ELEVENLABS_MODEL_ID", DEFAULT_MODEL).strip()

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(30.0, connect=10.0)
    ) as client:

        response = await client.post(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
            params={
                "output_format": "mp3_44100_128",
            },
            headers={
                "xi-api-key": key,
                "Accept": "audio/mpeg",
            },
            json={
                "text": text,
                "model_id": model_id,
                "voice_settings": settings,
            },
        )

        response.raise_for_status()

        if not response.content:
            raise RuntimeError("ElevenLabs returned empty audio.")

        return response.content
