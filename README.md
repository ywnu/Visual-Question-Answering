# Basir | بصير

## Run the integrated Basir app

For the `Frontend2` interface, use Python 3.11.9 and run these PowerShell commands from the repository root. The legacy API and research scripts are still available below.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install torch==2.9.1 torchvision==0.24.1 --index-url https://download.pytorch.org/whl/cu128
python -m pip install -r requirements-qwen.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
python -m uvicorn basir_api:app --host 127.0.0.1 --port 8000 --workers 1
```

Open http://127.0.0.1:8000/. The page, audio and model API share the same origin. Check `/health` for `model_loaded: true`. First launch downloads model weights. Run a single worker per GPU. The supplied .env.example selects bilingual Qwen for the GPU setup. An existing .env is preserved. To use the team’s English-only baseline, set BASIR_MODEL=blip and install requirements-integration.txt. A launch with no model setting also uses BLIP. The 4-bit CUDA path limits image resolution. Check the actual model and fallback flag before presenting. A 4 GB GPU may still run out of memory. To test Qwen in isolation set `BASIR_ALLOW_BLIP_FALLBACK=0`. Check the answer to a known image in both languages.

Set the four voice IDs and API key in the server's .env after the team selects them. The frontend learns only which voices are configured. Device speech synthesis is the fallback and voice availability depends on the OS. Microphone dictation depends on browser recognition support. Images and answers do not persist across page reloads.

**HTTPS for other devices.** Run the Python server on a host with model weights. Point a domain at that host, allow inbound TCP 80/443, set the Caddy environment variable BASIR_DOMAIN to that domain, then run `caddy run --config deploy/Caddyfile --adapter caddyfile`. Caddy serves HTTPS and proxies the frontend and API together. A phone must open this HTTPS address. Its localhost refers to the phone. For Chrome ALPN diagnostics inspect the actual failed URL, TLS certificate and proxy logs. Same-origin routing removes the previous hardcoded loopback address. An ALPN failure before an HTTP response needs verification at the TLS terminator.

### Verify the bilingual integration

With Qwen running, execute `python scripts/check_qwen.py` in another terminal. This sends the same red circle to the running server, once in English and once in Arabic. The program refuses to run against a BLIP fallback. To run Qwen on a CPU with sufficient RAM and BF16 support, set BASIR_QWEN_CPU=1 and BASIR_QWEN_4BIT=0. CUDA 4-bit mode and CPU BF16 mode have different hardware requirements.

See [the integration test record](docs/qa/README.md) for coverage and remaining device checks.

### Frontend2 interface checks

Open the assistant in Arabic or English. Settings and first-run preferences share the same keyboard-operable menus. The speed slider follows the page direction. The orb darkens and turns clockwise during recognition, brightens and reverses during playback, and shows a rotating ring while a question is being processed. Reduced motion keeps the text and brightness cues.

Run `python scripts/check_layout.py --url http://127.0.0.1:8000` with Playwright and Chromium installed. Add `--browser webkit` for WebKit or `--screenshots docs/qa` to refresh the device captures. The test uses a fresh browser context. Set `AXE_PATH` to a local axe-core script for additional accessibility checks.

### Live Vision

Live Vision keeps the camera preview in the browser. When speech recognition returns a completed question, the frontend captures one current JPEG frame and sends that frame with the transcript to the existing same-origin `/ask` endpoint. Basir speaks the response through the existing `/tts` endpoint or the device voice fallback. It does not upload a continuous video stream. Camera access requires HTTPS or localhost; microphone recognition support and Arabic availability depend on the browser. The user can switch between front and rear cameras, mute the microphone, turn off the camera, or end the call. The selected model must be Qwen for bilingual Arabic/English image questions.

## Historical team notes

The sections below record earlier milestones and planning. The current entry point and API are documented above.

### Earlier backend handoff — Hanan (`vqa_api.py`)

**Status: Implemented and tested locally**

- Framework: FastAPI.
- VQA model: Salesforce/blip-vqa-base.
- Model library: PyTorch and Transformers.
- Image processing: Pillow.
- `GET /` — Returns API information and device status.
- `GET /health` — Returns backend health and model loading status.
- `POST /ask` — Accepts multipart form-data containing:
  - `question`: Text question.
  - `image`: Uploaded image.
- Response includes the generated answer, question, image information, model name, and device.
- CORS is enabled for frontend integration.
- Five API tests passed using pytest.

**Frontend integration:** The frontend should send a POST request to `/ask` using multipart form-data with `question` and `image` fields.

**Note:** The API has been tested locally. Production deployment and full frontend integration are still pending.
# Visual Question Answering for People with Visual Impairments
**Machine Learning course team project — planning and integration in progress.**

[English](#english) | [العربية](#العربية)

## English
### Project scope and current status — 7 December 2026

Basir is an accessible Arabic/English Visual Question Answering (VQA) application for people who are blind or have low vision. The integrated application uses a same-origin FastAPI frontend/API, image upload and question submission, optional speech output, and Live Vision frame capture. Live Vision sends one current JPEG frame with the question to `POST /ask`; it does not stream continuous video to the backend.

**Current integration surface**
- `GET /health`: reports the selected model, readiness, supported languages, and fallback status.
- `POST /ask`: multipart image + question; the frontend also supplies language and Live Vision context when applicable.
- `POST /tts`: optional server-side speech synthesis; device speech synthesis is the fallback.
- Live Vision camera access requires HTTPS or localhost. The camera starts off for privacy; the microphone can listen for camera-control commands, and the user explicitly turns the camera on.

**Research and evaluation evidence**
- VizWiz dataset preparation: 20,523 training records and 4,319 validation records documented by the team.
- Question-only answerability baseline (not VQA): Logistic Regression accuracy 67.82%, macro-F1 0.6345; Linear SVM accuracy 67.92%, macro-F1 0.6334. Neither model analyzes images.
- Shared 100-item BLIP/Qwen comparison: 68 answerable and 32 unanswerable examples. Normalized Exact Match: BLIP 31/100 (31%); Qwen 5/100 (5%). This is a string-match measure, not semantic accuracy or official VizWiz accuracy.
- The recorded Qwen 100-item run used mixed image-resolution settings after CUDA out-of-memory retries; BLIP and Qwen ran on different hardware. Their mean latency figures are not a controlled speed comparison.
- A supplemental VQA leave-one-out consensus calculation is available in draft PR #4 (BLIP 22.30%, Qwen 4.20%). It is an offline score on the same 100-item sample, not a full-validation or EvalAI result. Review the PR before treating it as an accepted final report result.

**Do not claim full end-to-end acceptance based only on unit tests.** The exact submission build still needs manual confirmation on the target device, including the selected model's Arabic/English answers, actual speech recognition and playback, screen-reader use, and visual Orb V12 loading.

### Current team responsibilities

| Member | Responsibilities |
| --- | --- |
| Aseel | VizWiz data preparation, reference answers, and evaluation sample integrity |
| Jumanah | VQA model implementation, model settings, inference outputs, and model-side evaluation support |
| Deem | Model Training & Evaluation; Frontend & Accessibility; Orb V12 frontend integration; final integration QA and release handoff |
| Hanan | Backend API, model serving, request validation, and deployment |
| Bayader | Optional independent accessibility review support |

See [TEAM_TASKS.md](TEAM_TASKS.md) for the current ownership split.

### Verification commands

Run these from the repository root:

```bash
npm run check
npm run check:commands
npm run check:orb
python -m pytest tests/test_integrated_api.py -q
python scripts/check_layout.py --url http://127.0.0.1:8000/
python scripts/check_live_commands.py --url http://127.0.0.1:8000/
python scripts/check_live_inactivity.py --url http://127.0.0.1:8000/
python scripts/check_live_recognition.py --url http://127.0.0.1:8000/
```

The browser tests use Chromium/Playwright and virtual camera/microphone devices. They do not prove actual device, GPU, NVDA, or VoiceOver behavior. For full acceptance, test the exact release commits on the target presentation device and record evidence.

Keep VizWiz images, private datasets, model weights, API keys, and local environment files out of GitHub. Use reviewed pull requests for shared release changes.
