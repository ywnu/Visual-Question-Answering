"""Integrated Basir entry point. Run: python -m uvicorn basir_api:app --host 0.0.0.0 --port 8000.

Legacy vqa_api.py, models/blip_model.py, main.py and team branches are preserved.
"""
import asyncio
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from io import BytesIO
import json
import logging
import os
from pathlib import Path
import time
import warnings
from typing import Optional
from urllib.parse import urlsplit

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

load_dotenv()
from backend.runtime import ModelRuntime, ModelFailure
from backend.voice import SpeechRequest, voice_config, synthesize

ROOT = Path(__file__).resolve().parent
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_BODY_BYTES = MAX_IMAGE_BYTES + 1024 * 1024
Image.MAX_IMAGE_PIXELS = 20_000_000
runtime = ModelRuntime()
LOG = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app):
    task = None
    if os.getenv("BASIR_LOAD_MODEL", "1") == "1":
        task = asyncio.create_task(asyncio.to_thread(runtime.load))
    yield
    # Model loading cannot safely be interrupted; do not unload concurrently.
    if task is not None and task.done():
        runtime._release()


app = FastAPI(title="Basir | بصير", version="3.0.0", lifespan=lifespan)


class BodyLimitMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT", "PATCH"):
            return await self.app(scope, receive, send)
        total = 0
        chunks = []
        # Bound even chunked requests BEFORE multipart decoding or JSON parsing.
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            total += len(chunk)
            if total > MAX_BODY_BYTES:
                return await JSONResponse({"code": "image_too_large"}, status_code=413)(scope, receive, send)
            chunks.append(chunk)
            if not message.get("more_body", False):
                break
        body = b"".join(chunks)
        delivered = False

        async def limited_receive():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()
        await self.app(scope, limited_receive, send)


app.add_middleware(BodyLimitMiddleware)
_calls = defaultdict(deque)


@app.middleware("http")
async def protection(request: Request, call_next):
    if request.method == "POST":
        # Same-origin browser use. Reverse proxy must preserve the original Host.
        origin = request.headers.get("origin")
        allowed = [v.strip() for v in os.getenv("BASIR_ALLOWED_ORIGINS", "").split(",") if v.strip()]
        if origin and urlsplit(origin).netloc != request.headers.get("host") and origin not in allowed:
            return JSONResponse({"code": "origin_not_allowed"}, status_code=403)
        token = os.getenv("BASIR_PROXY_TOKEN", "")
        if token and request.url.path in ("/ask", "/tts") and request.headers.get("x-basir-proxy-token") != token:
            return JSONResponse({"code": "unauthorized"}, status_code=401)
        client = request.client.host if request.client else "unknown"
        now = time.monotonic()
        # Bound in-memory rate-limit keys; deploy ONE worker for one GPU.
        if len(_calls) > 4096:
            _calls.clear()
        calls = _calls[(client, request.url.path)]
        while calls and now - calls[0] > 60:
            calls.popleft()
        limit = 30 if request.url.path == "/tts" else 12
        if len(calls) >= limit:
            return JSONResponse({"code": "rate_limited"}, status_code=429, headers={"Retry-After": "60"})
        calls.append(now)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self)"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net 'sha256-tVrLDG7mHLf3hyRcJwPmy4PIN+ntXc+dw0jTu2IUQY='; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; media-src 'self' blob:; "
        "connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'")
    if request.url.path in ("/health", "/config", "/ask", "/tts"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/health")
def health():
    return runtime.health()


@app.get("/config")
def config():
    return {"voices": voice_config(), "max_image_bytes": MAX_IMAGE_BYTES}


def parse_live_context(raw):
    if not raw:
        return []
    try:
        if len(raw) > 6500:
            raise ValueError
        turns = json.loads(raw)
        if not isinstance(turns, list) or len(turns) > 3:
            raise ValueError
        for turn in turns:
            if not isinstance(turn, dict) or set(turn) != {"question", "answer"}:
                raise ValueError
            for field in ("question", "answer"):
                if not isinstance(turn[field], str) or len(turn[field]) > 900:
                    raise ValueError
        return turns
    except (ValueError, RecursionError):
        raise HTTPException(422, detail={"code": "invalid_context"}) from None


@app.post("/ask")
async def ask_question(question: str = Form(...), image: UploadFile = File(...), language: Optional[str] = Form(None),
                       mode: Optional[str] = Form(None), context: Optional[str] = Form(None)):
    question = question.strip()
    if not question:
        raise HTTPException(400, detail={"code": "empty_question"})
    if len(question) > 1000:
        raise HTTPException(422, detail={"code": "question_too_long"})
    if language not in (None, "ar", "en"):
        raise HTTPException(422, detail={"code": "language_unavailable"})
    if mode == "live" and runtime.active != "qwen":
        raise HTTPException(503, detail={"code": "live_requires_qwen"})
    prior = parse_live_context(context) if mode == "live" else []
    content = await image.read(MAX_IMAGE_BYTES + 1)
    await image.close()
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(413, detail={"code": "image_too_large"})
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(content)) as source:
                if source.format not in ("JPEG", "PNG", "WEBP") or source.width * source.height > Image.MAX_IMAGE_PIXELS:
                    raise ValueError("unsupported image")
                info = {"format": source.format, "width": source.width, "height": source.height}
                source.verify()
            with Image.open(BytesIO(content)) as source:
                rgb = ImageOps.exif_transpose(source).convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise HTTPException(400, detail={"code": "invalid_image"}) from None
    try:
        args = (rgb, question, language, prior) if mode == "live" else (rgb, question, language)
        answer, answer_language = await run_in_threadpool(runtime.answer, *args)
    except ModelFailure as error:
        raise HTTPException(error.status, detail={"code": error.code}) from None
    finally:
        rgb.close()
    return {"success": True, "question": question, "image_filename": image.filename,
            "image_info": info, "answer": answer, "answer_language": answer_language,
            "model": runtime.health()["model"], "model_connected": True, "device": runtime.device}


@app.post("/tts")
async def tts(payload: SpeechRequest):
    try:
        audio = await synthesize(payload)
    except Exception as error:
        LOG.warning("Voice provider failed (%s)", type(error).__name__)
        return JSONResponse({"code": "voice_unavailable"}, status_code=503)
    if not audio:
        return JSONResponse({"code": "voice_unavailable"}, status_code=503)
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})


if os.getenv("BASIR_QA", "0") == "1":
    app.mount("/qa", StaticFiles(directory=ROOT / "docs" / "qa", html=True), name="qa")

# Mount only frontend/. Never expose repository root, .env, or model files.
app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")
