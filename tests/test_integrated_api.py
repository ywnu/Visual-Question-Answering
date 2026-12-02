"""Checks for the integrated application that run without model downloads."""
from io import BytesIO
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from basir_api import app, runtime

client = TestClient(app)


def png():
    buf = BytesIO()
    Image.new("RGB", (16, 12), "red").save(buf, "PNG")
    return buf.getvalue()


def ask(question, content):
    return client.post("/ask", data={"question": question},
                       files={"image": ("sample.png", content, "image/png")})


def test_frontend_and_api_share_origin():
    assert "Basir" in client.get("/").text
    assert client.get("/health").status_code == 200
    assert client.get("/.env").status_code == 404


def test_invalid_image_and_question():
    assert ask("  ", png()).json()["detail"]["code"] == "empty_question"
    assert ask("What color?", b"invalid image").json()["detail"]["code"] == "invalid_image"


def test_unloaded_model_returns_no_answer():
    assert ask("What color?", png()).status_code == 503


def test_two_field_contract():
    with patch.object(runtime, "answer", return_value=("red", "en")):
        result = ask("What color?", png()).json()
    assert result["answer"] == "red"
    assert result["image_info"] == {"format": "PNG", "width": 16, "height": 12}


def test_config_keeps_credentials_server_side(monkeypatch):
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-value")
    monkeypatch.setenv("ELEVENLABS_VOICE_AR_FEMALE", "test-id")
    response = client.get("/config")
    assert response.json()["voices"]["ar_female"] is True
    assert "test-value" not in response.text and "test-id" not in response.text


def test_unconfigured_voice_signals_fallback(monkeypatch):
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    response = client.post("/tts", json={"text": "Hello", "language": "en", "voice": "male"})
    assert response.status_code == 503
    assert response.json()["code"] == "voice_unavailable"
