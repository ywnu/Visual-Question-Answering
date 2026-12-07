# BASIR — Deem Final Handoff Checklist

**Prepared:** 7 December 2026  
**Purpose:** submission-day handoff for Deem's combined responsibilities.  
**Scope:** Model Training & Evaluation; Frontend & Accessibility; Orb V12 & Final Integration.

## 1. Ownership

- **Deem:** model evaluation/reporting, frontend, accessibility, Orb V12 frontend integration, final integration QA.
- **Jumanah:** VQA model implementation and reproducible model outputs/settings.
- **Hanan:** backend API, model-serving integration, validation, and deployment.
- **Aseel:** VizWiz dataset preparation and evaluation sample/reference data.
- **Bayader:** optional independent accessibility review support.

## 2. Model evaluation — evidence available

### Question-only answerability baseline (not VQA)
- Logistic Regression: accuracy 67.82%, macro-F1 0.6345, Unanswerable recall 61.61%.
- Linear SVM: accuracy 67.92%, macro-F1 0.6334, Unanswerable recall 60.43%.
- Interpretation: differences are small; SVM has slightly higher accuracy, Logistic Regression has slightly higher macro-F1 and minority-class recall. Neither is a visual question-answering model.

### Shared 100-item BLIP/Qwen sample
- Sample: 68 answerable and 32 unanswerable items.
- Normalized Exact Match: BLIP 31/100 (31%); Qwen 5/100 (5%).
- Answerable subset: BLIP 27/68 (39.71%); Qwen 5/68 (7.35%).
- Unanswerable subset: BLIP 4/32 (12.50%); Qwen 0/32 (0%).
- Recorded mean response times: BLIP 0.784 s on CPU; Qwen 3.085 s on Tesla T4.
- Caveats: Qwen's run used mixed original/reduced image-resolution settings after CUDA OOM retries; models ran on different hardware and paths. These are not controlled latency results and Exact Match is not semantic accuracy or official VizWiz accuracy.

### Supplemental consensus metric — review required
A separate draft PR #4 reports VQA leave-one-out consensus scores on the same 100-item sample:
- BLIP: 22.30%.
- Qwen: 4.20%.
- These are offline calculations, not EvalAI/full-validation scores or human semantic-quality measurements.
- PR #4 is still a draft against `feature/evaluation`; review its scorer/tests and ensure the intended evaluation branch contains the approved version before citing it as an accepted report result.

### Independent model-evaluation audit
- Recomputed the committed 100-row CSV independently; the normalized Exact Match and consensus aggregates in PR #4 reproduce exactly.
- Added `docs/qa/MODEL_EVALUATION_AUDIT.md` with subset results, output-length diagnostics, interpretation guardrails, and official metric references.
- Output-length diagnostic: BLIP mean 1.3 words (median 1); Qwen mean 23.1 words (median 14). This explains a potential string-match penalty for verbose answers but does not establish semantic correctness.
- A keyword-only uncertainty cue appeared in 6/32 Qwen outputs labeled unanswerable and 0/32 BLIP outputs. This is not a validated abstention metric.
- PR #4 received a review note confirming the aggregate recalculation and recommending broader unit tests. PR #4 remains a draft pending its owner review.
 
### Independent paired error analysis added
- Recomputed the 100 paired predictions from the committed CSV: both models matched at least one reference on 4 items; BLIP-only matches on 27; Qwen-only match on 1; neither matched on 68.
- This is a lexical comparison, not a semantic-quality verdict. The images must be reviewed alongside each question, reference set, and prediction before claiming which model is more accurate or safer.
- The Qwen-only match example is “Which one am I using?”: Qwen answered “Samsung”, matching the references; BLIP answered “phone”.
- The scorer's expanded tests cover every possible 0–10 matching-reference count and ensure failed/empty calls remain in the denominator. CI passed: [VizWiz scorer tests](https://github.com/ywnu/Visual-Question-Answering/actions/runs/47783288202).

### Qualitative cases already documented
Four cases are described in `experiments/WEEK15_FINAL_EVALUATION_DRAFT.md`. They are illustrative examples only, not a statistical semantic-accuracy estimate. Keep human image review distinct from matching against reference text.

## 3. Frontend, Accessibility, and Orb V12 — QA status

### Automated and browser checks passed in GitHub Actions
Run: [BASIR Independent QA — all jobs passed](https://github.com/ywnu/Visual-Question-Answering/actions/runs/47780977995)
- JavaScript syntax checks, including `orb-runtime.js`, `orb-controller.js`, and `live-audio.js`: PASS.
- Spoken command routing cases: PASS (13 cases).
- Orb V12 controller tests: PASS (five authored states, direction/axis, audio input isolation, error morph, reduced motion).
- Integrated API contract tests: PASS (six tests; no ML model download required).
- Responsive layout and keyboard settings: PASS across nine widths (320–1920 px), Arabic RTL and English LTR.
- Live Vision virtual-media browser tests: PASS for Arabic/English camera commands, 45-second inactivity/reminder behavior, speech-recognition recovery, and call cleanup.
- The tests use Chromium virtual devices and a model-disabled API server; they do not replace real-device/GPU or screen-reader testing.

### Frontend fix verified
- Reset the Live Vision idle window when a question is submitted, including typed questions, so a full 45-second listening window starts after processing and spoken playback.
- Keep the camera off at call startup for privacy while allowing microphone recognition to listen for camera-control commands.

### Pull request
PR #7 — [Add independent BASIR QA checks](https://github.com/ywnu/Visual-Question-Answering/pull/7)
- Draft, not merged.
- Isolated branch: `deem/independent-qa-ci`.
- Includes CI workflow, extended syntax checks, and current team ownership documentation.
- No backend/model implementation changes.

### Still requires real-device/manual evidence
- Actual browser launch with the exact release frontend and backend commits recorded.
- Arabic and English typed image-question-answer flow through the selected integrated backend.
- Arabic and English speech recognition and text-to-speech on the target browser/device.
- NVDA or VoiceOver testing, keyboard-only navigation, focus restoration, and status announcements.
- Camera/microphone permissions, camera switching, and track shutdown after hang-up.
- Orb GLB visually loads in welcome and Live Vision views; verify all five states on the actual GPU/browser.
- Mobile/tablet/desktop visual checks and reduced-motion behavior.
- Capture screenshots/logs or a demo recording from the final build.

Do not mark these manual checks PASS based only on source-code presence or controller unit tests.

## 4. Manual acceptance — Deem must perform on the real device

Automated browser tests use virtual camera/microphone devices and do not prove physical hardware, GPU, or screen-reader operation.

### Start the integrated Qwen build (Windows PowerShell)

From the repository root, use the Python 3.11.9 environment and the current README commands. If the environment already exists, do not recreate it unnecessarily:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install torch==2.9.1 torchvision==0.24.1 --index-url https://download.pytorch.org/whl/cu128
python -m pip install -r requirements-qwen.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
python -m uvicorn basir_api:app --host 127.0.0.1 --port 8000 --workers 1
```

Open `http://127.0.0.1:8000/health`. Confirm the selected model is Qwen, `model_loaded` is true, and BLIP fallback is not active. In a second terminal, activate the same environment and run:

```powershell
python scripts/check_qwen.py
```

The script sends the same known red-circle image in English and Arabic and refuses to pass against a BLIP fallback. Save the output and the health response for the handoff. Do not share API keys or the contents of `.env`.

### Physical device checklist

- [ ] Desktop browser: upload a real photograph, ask an English question, ask an Arabic question, then ask a follow-up about the same image.
- [ ] Confirm the answer is visibly shown and read aloud; interrupt playback and confirm it stops.
- [ ] Live Vision: grant microphone permission, confirm camera starts OFF, say “افتح لي الكاميرا”, then ask a question; confirm one answer is returned and spoken.
- [ ] Say “ممكن تطفي الكاميرا؟”; confirm the preview stops. Switch front/rear camera and confirm the preview changes.
- [ ] End the call; confirm camera and microphone indicators stop. Reopen the call and confirm it starts in the expected privacy-first state.
- [ ] Mobile Safari/Chrome over HTTPS: repeat camera, microphone, Arabic speech and English speech checks. `localhost` on the laptop is not a valid camera URL on the phone.
- [ ] Orb V12: verify the actual Blender/GLB asset loads in Welcome and Live Vision; check listening, processing, speaking, error, and idle states. Confirm the old SVG is not being displayed as a substitute.
- [ ] Keyboard-only: Tab/Shift+Tab, Enter/Space, Escape, and visible focus through onboarding, settings, image upload, question form, and Live Vision controls.
- [ ] Screen reader: NVDA on Windows or VoiceOver on iPhone/Mac; verify language changes, labels, status announcements, answer reading, and focus after dialogs close.
- [ ] Capture the browser/device, model name, commit SHA, health response, screenshots, and any failures.

If a step fails, record the exact device/browser, steps, expected result, actual result, and screenshot/log. Do not silently mark it PASS.

## 5. Final submission blockers

1. Obtain Jumanah's final model name, version, settings, and reproducible output evidence.
2. Obtain Hanan's final backend commit and health/API confirmation.
3. Record the exact frontend/backend commit SHAs used for the final demo.
4. Run the integrated bilingual demo on the actual presentation device.
5. Update the final model-selection decision using image-grounded quality, Arabic behavior, stability, and resource limits; disclose the metric and hardware caveats above.
6. Ensure PRs are reviewed and merged by the team before treating the shared release branch as final.

## 5. Submission wording — safe conclusion

The project has a measured answerability baseline, a shared 100-item BLIP/Qwen comparison, a separate draft consensus-metric calculation, frontend and Orb automated tests, and integrated API contract tests. The final integrated bilingual user experience and manual accessibility/device acceptance must be confirmed on the exact build being submitted. Do not claim full end-to-end acceptance until that test evidence is recorded.
