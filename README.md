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
### What we are building
A fully functioning, accessible bilingual **Arabic/English** AI website for people who are blind or have low vision. Users upload an image, type or speak their question, and receive a real AI-generated textual answer, with optional spoken playback (voice interaction is required).

**Priority 0 — Required:** bilingual chat, image upload, questions and genuine VQA-generated text answers through the website.

**Priority 1 — Required:** bilingual Arabic/English spoken questions (speech-to-text) and spoken answers (text-to-speech), with permissions and accessible error handling. Test actual Arabic browser compatibility early; use an alternative service if necessary.

**Priority 2 — Optional/stretch:** live camera preview and frame capture while asking. Fully continuous video conversation is beyond the minimum target. Do not block priorities 0–1.

### Actual progress (Oct 2026)
**Done:** problem and VizWiz dataset selection; basic EDA with 20,523 annotated training samples (5 fields), no null values, no duplicate image-question records in the checked dataset; class distribution (14,991 answerable, 5,532 unanswerable); question length/word-count features; question-only TF-IDF + Logistic Regression answerability baseline (about 67.8% accuracy on a held-out 20% split); classification report and confusion-matrix code. Original analysis is in [main.py](main.py). GitHub feature branches and bilingual task instructions have been created.

**Locally prepared, not integrated:** training photos have been extracted to an external drive. They are NOT linked in code yet.

**In progress / NOT built:** actual model that generates VQA answers; image-question-answer loader; bilingual capability verification; functioning frontend/backend; microphone input, speech output, hosted site, and live camera. The supplemental SVM comparison code is on Diyam's evaluation branch, but results are NOT yet measured.

### Team responsibilities
| Member | Role | Branch | English instructions | Arabic instructions |
| --- | --- | --- | --- | --- |
| Aseel | Data Preparation & EDA | `feature/data` | [English](../../tree/feature/data) | [العربية](../../blob/feature/data/README_AR.md) |
| Jumanah | VQA Model Development | `feature/vqa-model` | [English](../../tree/feature/vqa-model) | [العربية](../../blob/feature/vqa-model/README_AR.md) |
| Diyam | Model Training & Evaluation | `feature/evaluation` | [English](../../tree/feature/evaluation) | [العربية](../../blob/feature/evaluation/README_AR.md) |
| Hanan | Backend & Integration | `feature/backend` | [English](../../tree/feature/backend) | [العربية](../../blob/feature/backend/README_AR.md) |
| Bayader | Frontend & Accessibility | `feature/frontend` | [English](../../tree/feature/frontend) | [العربية](../../blob/feature/frontend/README_AR.md) |

### Integration contract (planned)
- `GET /api/health` -> `{"status":"ok"}`.
- `POST /api/answer` accepts multipart form-data fields `image` (JPG/PNG) + `question` (Arabic/English text); returns `{"answer":"..."}` or appropriate `{"error":"..."}`.
- `answer_question(image, question) -> str` is the intended Python VQA interface.
- Browser voice transcription and playback may be used, with fallback if Arabic support fails.

Use pull requests from feature branches to main. Keep huge VizWiz JPGs, model weights, API secrets and virtual environments OUT of Git. Get data from https://vizwiz.org/tasks-and-datasets/vqa/ following provider terms.

### Next milestones
1. Aseel implements reproducible image/question/reference answer preparation; Jumanah proves bilingual VQA inference on a real image.
2. Hanan and Bayader deliver a **clearly marked mock** end-to-end website request, later replaced by real model outputs.
3. Add/test Arabic and English microphone transcription + speech output.
4. Diyam evaluates real answer quality and documents measured metrics.
5. Deploy HTTPS and verify the live website; only then attempt optional camera mode.

## العربية
### فكرة المشروع
بناء **موقع فعّال ومتوافق مع متطلبات إمكانية الوصول** لمساعدة المكفوفين وضعاف البصر. المستخدم يرفع صورة، ويسأل كتابة أو بصوته **بالعربي أو الإنجليزي**، ويحصل على **إجابة فعلية من نموذج يفهم الصورة والسؤال** تظهر في المحادثة، مع القدرة على سماع الإجابة صوتيًا.

**الأولوية P0 — أساسية:** موقع محادثة يدعم رفع الصور والسؤال الكتابي بالعربي والإنجليزي وإجابات VQA حقيقية.

**الأولوية P1 — أساسية:** سؤال صوتي وتحويل الكلام لنص، وقراءة الإجابة صوتيًا بالعربي والإنجليزي. لازم نختبر دعم العربية والميكروفون وإذن المستخدم ونجهز بديلًا إذا لم يدعم المتصفح بعض الوظائف.

**الأولوية P2 — اختيارية:** تشغيل معاينة الكاميرا والتقاط صورة وقت السؤال. تحليل الفيديو باستمرار مثل مكالمة مباشرة ميزة إضافية أصعب، ولا تؤخر الأساسيات.

### وش خلصنا فعلًا؟
- اخترنا VizWiz وفكرة المشروع.
- حللنا 20,523 سجل تدريب، وفحصنا القيم الناقصة والتكرارات وتوزيع الفئات؛ عندنا 14,991 قابل للإجابة و5,532 غير قابل للإجابة.
- حسبنا طول السؤال وعدد الكلمات، ونفّذنا TF-IDF وLogistic Regression لتصنيف **قابلية الإجابة فقط**؛ دقته نحو 67.8% في تقسيم اختبار 20%، مع Classification Report وConfusion Matrix.
- رفعنا `main.py` على GitHub، وأنشأنا خمسة Branches وREADME بالعربي والإنجليزي لكل بنت.
- فكّينا ضغط صور التدريب على هاردسك خارجي، **لكن ما ربطناها بالكود**.

### وش باقي؟
**لم ننفذ حتى الآن** نموذج VQA يعطي الإجابة نفسها، ولا ربط الصور بالأسئلة والإجابات، ولا موقع يعمل، ولا مدخلات صوتية أو رد صوتي أو دعم عربي مؤكد، ولا استضافة. تجربة SVM موجود كودها في فرع ديم لكن **لم نشغلها ونقيس نتائجها**.

### تقسيم الفريق
- **أسيل — `feature/data`:** Data Preparation & EDA. تكمل التحليل السابق وتجهز الصور والأسئلة والإجابات.
- **جمانه — `feature/vqa-model`:** تطوير نموذج VQA بالعربي والإنجليزي.
- **ديم — `feature/evaluation`:** تدريب/تحسين النموذج وتقييم الإجابات والمقارنات.
- **حنان — `feature/backend`:** API وربط النموذج والواجهة والصوت عند الحاجة.
- **بيادر — `feature/frontend`:** المحادثة والموقع والتصميم وإمكانية الوصول وواجهة الصوت.

كل بنت تراجع `README.md` و`README_AR.md` داخل فرعها. لا نرفع الصور الكبيرة أو الأوزان ولا نعدّل `main.py` القديم عشوائيًا. نستخدم Pull Requests بعد المراجعة.

### خطة العمل القادمة
1. تجهيز بيانات الصور والأسئلة والإجابات، وبالتوازي تشغيل نموذج VQA حقيقي بالعربي والإنجليزي على صورة.
2. بناء الموقع وAPI مع رد تجريبي **موسوم بوضوح** ثم استبداله بالنموذج الحقيقي.
3. تشغيل الصوت: سؤال مسموع وجواب مسموع باللغتين.
4. تقييم دقة الإجابات ثم نشر الموقع واختباره.
5. إذا خلصت الأساسيات، نضيف وضع الكاميرا الاختياري.
