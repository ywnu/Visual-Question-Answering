# Basir — Week 15 Final Acceptance Checklist

**Prepared for:** Diyam (Evaluation & Team Coordination)  
**Target delivery:** Wednesday, 2 December 2026  
**Status:** TEST PLAN ONLY — do not mark any case as passed without executing it on the final integrated build.

## Evidence already available (not a final-build pass)

- Week 12 comparison on the same 100 VizWiz validation image–question pairs: BLIP 31/100 normalized exact string matches; Qwen 5/100. These are **not** official VizWiz VQA accuracy or semantic-correctness rates.
- The Qwen predictions used mixed processor settings (57 original, 43 reduced-resolution retries); inference-time figures were measured on different hardware. Do not claim a controlled quality or latency winner.
- Week 13 local English BLIP frontend flow passed **one** upload / typed question / displayed answer / read-aloud check with `VizWiz_val_00000642.jpg`; the answer was `laptop`.
- In that local environment, **Ask by Voice failed** with `Speech recognition is unavailable` despite microphone permission.
- Jumanah verified a **standalone** Qwen FastAPI `GET /health` and `POST /ask` on a synthetic blue PNG via a Colab T4 session. This is **not** evidence that Qwen is integrated into Hanan's original backend or Bayader's frontend.
- Aseel's shared 100-item sample: `feature/data:week12/evaluation/evaluation_sample_100_checked.csv` (68 answerable, 32 unanswerable).

## Record the actual build before testing

- Date/time:
- Tester:
- OS / browser / browser version:
- Device (desktop / mobile / tablet):
- Frontend commit SHA:
- Backend commit SHA:
- Model selected (BLIP / Qwen), exact version:
- Device for inference (CPU / GPU):
- Frontend URL and backend URL:
- Microphone permission granted (yes / no):
- Evidence location (screenshots / console logs / demo recording):

## Final integrated-system test matrix

Use `PASS`, `FAIL`, `BLOCKED`, or `NOT RUN`. Record observed results, not just expectations. Use the *same image and question* when comparing models. For Arabic, assess semantic correctness rather than exact spelling.

| ID | Owner(s) | Test / action | Expected acceptance condition | Result | Evidence / issue |
|---|---|---|---|---|---|
| T01 | Hanan + Bayader | Launch frontend and backend from documented instructions; open `GET /health` | Backend reports ready; frontend loads; no fatal setup errors | NOT RUN | |
| T02 | Diyam + Bayader | Upload `VizWiz_val_00000642.jpg`; ask **What is in this picture?** | Upload preview and genuine model answer; check if it recognizes a laptop; response not a hardcoded demo | NOT RUN | |
| T03 | Diyam + Jumanah + Bayader | On the **same laptop image**, ask **ما الشيء الرئيسي في الصورة؟** | Arabic question reaches selected model; Arabic answer is coherent and identifies the main object (laptop / حاسوب محمول); note wrong/mixed language | NOT RUN | |
| T04 | Diyam + Bayader | Switch UI English → Arabic → English | Labels and direction update (RTL/LTR); selected image and app controls remain usable | NOT RUN | |
| T05 | Bayader | Use **Read Answer** on English answer | Answer is audible and intelligible; stop button works | NOT RUN | |
| T06 | Bayader | Use **Read Answer** on Arabic answer | Arabic playback is audible and intelligible, or document exact limitation | NOT RUN | |
| T07 | Bayader | Allow microphone and speak an **English** question through Ask by Voice | Correct speech transcript appears and can be submitted; log failure code if not | NOT RUN | |
| T08 | Bayader | Allow microphone and speak an **Arabic** question through Ask by Voice | Correct Arabic transcript appears and can be submitted; log unsupported browser / error if not | NOT RUN | |
| T09 | Bayader + Hanan | Submit without a selected image, and submit an empty question | Helpful visible error; no uncaught crash or false answer | NOT RUN | |
| T10 | Hanan + Bayader | Try an invalid image file; then stop or disconnect backend | Proper error surfaced in both API and UI; no fake success | NOT RUN | |
| T11 | Bayader | Operate UI with keyboard only (Tab / Shift+Tab / Enter / Space) | All core controls reachable; visible focus, no keyboard trap | NOT RUN | |
| T12 | Bayader | Check status / answer with a screen reader, including input labels | Question, errors and generated answer announced meaningfully; note device and screen reader | NOT RUN | |
| T13 | Bayader | Check layout on phone/tablet and laptop widths | Inputs/buttons/answer readable; no clipped mandatory controls | NOT RUN | |
| T14 | Hanan + Jumanah + Diyam | Submit **same real-world photo + question** to BLIP and Qwen through the chosen integration route, if both runnable | Capture model names, outputs, Arabic quality, failures and environment; choose candidate from practical results | NOT RUN | |
| T15 | Bayader | Optional: camera preview and capture (only if included in delivered scope) | Captured image reaches question form, or document as not implemented/optional | NOT RUN | |

## Critical blockers for the Wednesday delivery

- A usable **integrated** image → typed question → real answer flow is mandatory; do not confuse a standalone model/API smoke test with end-to-end integration.
- Arabic/English typed questions and answers, plus speech input and spoken responses, are requirements in the team's current scope. If a voice feature cannot work in the chosen browser, document it accurately and provide a tested fallback or record the unresolved limitation.
- Avoid simultaneous loading of BLIP and Qwen on a memory-constrained T4; test sequentially if required.
- Do not label a reconstructed Week 14 video as a live recording of the final integrated app.
- Do not mark a feature complete based only on code presence. Capture screenshots, error messages, test environment and observed behavior.

## Model-selection decision (complete only after tests)

- Candidate selected:
- Why (image-grounded answer quality, Arabic support, stability):
- BLIP evidence:
- Qwen evidence:
- Exact Match caveat disclosed? (yes/no):
- Hardware/processor-settings caveat disclosed? (yes/no):
- Known limitations / fallback:
- Approved by:

## Final handoff checklist

- [ ] Final frontend + backend run together from documented instructions
- [ ] Core Arabic and English flows tested and logged
- [ ] STT / TTS results tested on target demonstration device
- [ ] Model decision and limitations entered in final evaluation report
- [ ] README on `main` cleaned of merge-conflict markers and stale status claims
- [ ] Required PRs reviewed and merged; no untracked essential deliverables
- [ ] Real final demo captured, or accurately labeled fallback prepared
- [ ] Report, slides, GitHub link and demo files reviewed before submission

## References

- [Week 12 comparison](WEEK12_EVALUATION_REPORT.md)
- [Week 13 local integration check](WEEK13_INTEGRATION_CHECKS.md)
- [Week 12 evaluation runbook](WEEK12_EVALUATION_RUNBOOK.md)
- [Aseel's checked sample](https://github.com/ywnu/Visual-Question-Answering/blob/feature/data/week12/evaluation/evaluation_sample_100_checked.csv)
- [Jumanah's standalone Qwen validation](https://github.com/ywnu/Visual-Question-Answering/blob/feature/vqa-model/docs/WEEK12_QWEN_EVALUATION.md)
