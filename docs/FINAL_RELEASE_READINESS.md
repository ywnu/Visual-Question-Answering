# Basir — Final Release Readiness

**Status:** working audit and acceptance plan; this is not a release sign-off.  
**Snapshot:** 4 December 2026  
**Code snapshot reviewed:** `Frontend2` at `3c3c4a1c` (Live Vision follow-up/context update).  
**Related recent commits:** `b3a69254` (live frame capture and independent camera/microphone controls), `3c3c4a1c` (follow-up context and speech gating).

## 1. What is already present in the repository

- The integrated application entry point is `basir_api.py`. The same-origin FastAPI app serves the frontend and provides `/health`, `/config`, `/ask`, and `/tts`.
- The current frontend includes Arabic/English UI, image upload/capture, typed questions, browser speech recognition, spoken answers, session history, settings, and responsive layouts.
- The integrated runtime can select Qwen or BLIP. Qwen is required for Arabic image questions and Live Vision; the app returns a clear `live_requires_qwen` error when Live Vision is attempted with another model.
- Live Vision is implemented in the current frontend. It opens camera and microphone separately, supports camera switching, independent camera/microphone controls, call termination, speech interruption, and follow-up context.
- **Live Vision is turn-based, not continuous video streaming:** when a spoken question is finalized, the browser captures one current JPEG frame and sends that still image with the question to `/ask`. The camera preview remains in the browser; it does not continuously upload a video stream.
- The current website still uses `frontend/assets/voice-orb.svg`. The Blender V12 asset package is on the separate `feature/basir-orb-v12-assets` branch and is not yet integrated into the website.

## 2. Evidence already recorded — and its limits

The existing `docs/qa/README.md` records responsive checks across nine viewport widths, Arabic/English layout checks, selected axe-core checks with zero reported violations, a browser audio playback check, virtual-camera capture, and 11 passing Python tests. It also records two synthetic-image Qwen integration checks on CPU (a red circle: 9.8 seconds in English and 6.9 seconds in Arabic).

Treat these as **recorded evidence from the revision described in that QA document**, not automatic proof that the latest 4 December Live Vision commits have passed every test. Re-run the test commands against the current `Frontend2` head before release.

Important limits:

- The current automated browser script mocks `getUserMedia` and `SpeechRecognition` for Live Vision control testing. It verifies UI/control behavior, not real camera hardware, microphone recognition, or real-world audio echo.
- The two Qwen browser checks used a generated red-circle image. They verify a narrow integration path, not accuracy on natural photographs or OCR performance.
- The Qwen Arabic spot-check report contains five observations from two source screenshots. It is qualitative evidence, not a benchmark.
- The four ElevenLabs voice IDs, physical microphone dictation, NVDA/VoiceOver, and physical iPhone Safari remain to be verified according to the existing QA notes.
- Qwen performance and memory use on the intended GPU/device must be measured on that device. Do not infer target-device performance from the CPU smoke test or Colab results.

## 3. Team branch audit

| Workstream | Repository location | Current evidence | Remaining verification |
|---|---|---|---|
| Data preparation | `feature/data` | Prepared train/validation records, EDA, integrity report, and a 100-item evaluation sample are documented | Re-run from a clean environment if reproducibility is required; confirm local dataset paths and image availability |
| VQA model | `feature/vqa-model` | Qwen GPU implementation, standalone API, test code, and Arabic spot-check report | Verify target GPU memory/latency and integrated inference using real photographs |
| Evaluation | `feature/evaluation` | BLIP/Qwen 100-item comparison, qualitative review, final acceptance checklist, and presentation draft | Update with final integrated results; keep normalized Exact Match separate from semantic correctness |
| Backend/integration | `feature/backend`, `Frontend2/basir_api.py` | Original backend PR is merged; current integrated API and model runtime are in Frontend2 | Re-run API tests and verify deployment configuration and model readiness |
| Frontend/accessibility | `feature/frontend`, `Frontend2/frontend/` | Current bilingual interface, responsive checks, settings, speech controls, and Live Vision UI | Physical-device, screen-reader, real-microphone, and final-build checks |
| 3D orb | `feature/basir-orb-v12-assets` | V12 Blender build script package and handoff README | Generate and inspect the final .blend/.glb locally, then integrate and test it in the website |

Branch contents are not proof that all work has been merged or tested together. Keep feature branches separate until the final integrated build is reviewed.

## 4. Release blockers — do these in order

### A. Complete the core bilingual experience

- [ ] Start the app using the current Windows instructions in `README.md`.
- [ ] Confirm `/health` reports the intended model loaded.
- [ ] Test real natural photographs in Arabic and English, not only synthetic color shapes.
- [ ] Confirm the answer shown in the UI is generated by the selected model, not a mock or fallback.
- [ ] Verify spoken playback in both languages and the configured voice selection.

### B. Complete real-device Live Vision testing

Use `docs/qa/LIVE_VISION_MANUAL_ACCEPTANCE.md`. At minimum test a real camera and microphone, camera switching, mute/unmute, camera off/on, one-frame capture per question, follow-up questions, interruption, permission denial, and call cleanup on a physical device.

### C. Finalize the four voices

- [ ] Configure Arabic female, Arabic male, English female, and English male voice IDs on the server.
- [ ] Test each voice with the same short sample at the selected default speed.
- [ ] Test fallback behavior when ElevenLabs is unavailable.
- [ ] Confirm voice IDs and API credentials remain server-side.

### D. Validate Qwen on the intended hardware

- [ ] Record GPU model, VRAM, CUDA/PyTorch versions, model quantization, and image pixel limits.
- [ ] Measure cold-start time, warm inference time, peak VRAM, and behavior under repeated requests.
- [ ] Test at least several natural photographs and unclear/blurred examples in Arabic and English.
- [ ] Confirm no silent BLIP fallback is mistaken for Qwen success.

### E. Integrate the Blender orb

Use `docs/qa/ORB_V12_HANDOFF.md`. Do not replace the current SVG until the generated GLB is visually inspected and the four states, transitions, axial rotation, audio-level pulse, and reduced-motion behavior are verified.

### F. Accessibility and release checks

- [ ] Test with NVDA on Windows and VoiceOver on iPhone/iPad.
- [ ] Test Arabic RTL and English LTR with keyboard only.
- [ ] Test permission errors, network loss, timeout, model-not-ready, and rate-limit messages.
- [ ] Test the deployed HTTPS URL from a phone on a different network.
- [ ] Re-run Python tests, JavaScript syntax checks, browser acceptance, and the Qwen integration check against the final commit.
- [ ] Capture final desktop, tablet, and phone screenshots and record exact commit SHAs.

## 5. Scope statement for the demo

Describe Live Vision accurately as a **voice-led visual conversation that captures and analyzes the latest still frame when the user asks a question**. Do not describe it as continuous video understanding or claim that it continuously tracks every scene change. A new question causes a new frame to be analyzed.

Do not claim that the Blender V12 orb is part of the deployed website until the GLB is integrated and verified.

## 6. Final sign-off record

- Final frontend commit:
- Final backend/model commit:
- Final orb asset commit:
- Deployment URL:
- Test date and tester:
- Devices/browsers tested:
- Model and hardware:
- Arabic result:
- English result:
- Live Vision result:
- Screen-reader result:
- Voice IDs verified:
- Open limitations accepted for submission:
