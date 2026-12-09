# BASIR — Final-Release Qwen GPU / API Evaluation

*Evidence date: 7 December 2026. Team review copy transcribed from the prepared Word report.*

**Scope:** Observed requests to the integrated FastAPI `/ask` endpoint on Colab Tesla T4. This is **not** evidence of completed website, mobile HTTPS, microphone, speech output, or production acceptance.

## Executive outcome

TECHNICAL PASS — The final-release backend loaded Qwen2.5-VL-3B-Instruct on CUDA, returned model_loaded=true, and did not fall back to BLIP. All recorded /ask requests returned HTTP 200. This establishes GPU-backed API integration, not correctness of every answer.

QUALITY LIMITATIONS — The observed tests exposed Arabic object misidentification, inconsistent language adherence, incorrect chart comparisons, incorrect / invented numeric OCR content on the full label, and an overconfident answer to a blurred image. Translation improved some answers but introduced its own language and latency issues.

## Test environment and boundary

| Configuration | Observed / selected setting |
| --- | --- |
| Source branch | feature/basir-final-release (tested Colab checkout) |
| Inference model | Qwen/Qwen2.5-VL-3B-Instruct; pretrained; no fine-tuning |
| Compute | NVIDIA Tesla T4 GPU; PyTorch 2.14.1+cu130; Python 3.13.16 |
| Key libraries | Transformers 4.57.6; BitsAndBytes 0.49.0 |
| Runtime settings | BASIR_MODEL=qwen; 4-bit=1; max_pixels=200704; fallback=0 |
| Observed readiness | /health: healthy, model_loaded=true, device=cuda, fallback_used=false |
| Translation experiment | Separate Helsinki-NLP English/Arabic models, run on CPU from notebook |

## Evidence inventory

22 recorded observations: 21 API-backed observations plus one translation-only timing (see CSV for row-level values). Four distinct real input images (camel, chart screenshot, coffee, product label) and two derived conditions (manual text crop; Gaussian blur). These are targeted qualitative checks, not a representative accuracy benchmark.

**Per-request evidence:** [22 observed test records](BASIR_Qwen_Final_Observed_Tests_2026-12-07.csv).

## Observed image-grounded results

| Input & task | Direct Arabic / other baseline | English or translated route | Takeaway |
| --- | --- | --- | --- |
| Camel identification | "tank" / "donkey"; Arabic request produced Russian word once | English: "A camel"; full translation pipeline returned camel in Arabic | English path better on this image; Russian output violates locale |
| Chart description | Identified groups/classes and chart type | English described title, legend and bar relations | Coarse chart description worked |
| Chart max P count | "high" (wrong) | "high" (wrong) | True maximum: vhigh; reasoning failure in both languages |
| Coffee overview | Correct short answer: coffee on wooden table | Richer detail: latte art + Arabic text; awkward final Arabic | Detail gain not consistent with fluency gain |
| Coffee latte art | Called drawing a tree | English recognized a leaf; translation retained leaf | English+translation more precise here |
| Full electrolyte label | Incomplete, repeated content, skipped amounts | Invented Calcium 250 mg; sodium 300 vs true 700 mg | Unsuitable for exact medicine/quantity readout |
| Cropped electrolyte label | Magnesium 160; Potassium 900; Sodium 700 mg | Not tested on translated route | Accurate in this one targeted crop |
| Heavily blurred camel | Answer: "الحبل." (rope) | Not tested in translated route | Failed to state uncertainty |

## Controlled interpretation

Translation-pipeline observation: on the camel image, Arabic question → English translation → Qwen English answer → Arabic translation returned a semantically correct camel description in 2.92 s total (0.52 s / 1.98 s / 0.42 s). This is one run, not a stable latency distribution. On the coffee scene it took 4.05 s versus 2.05 s for direct Arabic, with more details but weaker phrasing.

The colloquial coffee question "وش مرسوم على سطح القهوة؟" was mistranslated to "What's on the coffee roof?". Although the image answer stayed useful, this demonstrates that automatic translation can alter user intent.

In the label test, manual cropping preceded a correct numerical answer. Cropping and image-resolution limits plausibly contributed to the earlier OCR errors, but one before/after pair does not isolate causality. No general OCR success rate can be reported.

## Historical BLIP–Qwen comparison

Numbers below come from the team evaluation draft on feature/evaluation (Week 12 historical evaluation), not from the December 7 final-release tests.

| Measure | BLIP baseline | Qwen candidate |
| --- | --- | --- |
| Completed predictions | 100 / 100 | 100 / 100 |
| Normalized exact string matches | 31 / 100 (31%) | 5 / 100 (5%) |
| Answerable-only matches | 27 / 68 (39.71%) | 5 / 68 (7.35%) |
| Unanswerable-only matches | 4 / 32 (12.5%) | 0 / 32 (0%) |
| Recorded mean per-item time | 0.784 s | 3.085 s |
| Measured hardware | CPU | Tesla T4 GPU |

**Interpretation:** these scores are lowercase/whitespace-normalized Exact Match against reference strings, NOT official VizWiz VQA accuracy or semantic correctness. Qwen often produces longer, differently worded answers. However, the new observed errors (camel→donkey; high→vhigh mismatch; invented label values) are genuine image-grounding failures and cannot be dismissed as wording differences.

Major fairness limits: BLIP and Qwen used different hardware and execution paths; historical Qwen results combine 57 original-resolution executions and 43 reduced-resolution retries after OOM. Do not claim controlled latency superiority or overall accuracy superiority for either model from these figures.

## Why consider Qwen for BASIR?

BASIR requires typed Arabic and English visual questions and spoken responses. The project's BLIP baseline is English-focused and cannot meet the bilingual requirement on its own. Qwen uses one VLM to accept both languages and image-question inputs, and the final-release API was successfully exercised on real images with CUDA and no BLIP fallback. This makes Qwen a defensible bilingual delivery candidate, NOT a proven superior-accuracy model. Its Arabic language mixing, object errors, OCR issues and uncertainty failures must be disclosed; any automatic translation route remains experimental and unmerged.

## Decision and release handoff

- Model selection — Team to confirm Qwen for the bilingual demo only after real website acceptance; document known failure modes.
- Accuracy mitigation — Prioritize short clear visual answers, explicit uncertainty, and input crop/zoom for exact text; treat label amounts as unverified without user confirmation.
- Translation — Do not turn on for all questions automatically; evaluate more Saudi colloquial queries and exact-text preservation before integration.
- Backend collaboration — Coordinate any runtime or prompt change with Hanan and Deem; no code changes or merges were made in this Colab experiment.
- Mandatory final acceptance — Hanan/Deem: site UI → /ask → Qwen with a real photo in Arabic and English; verify TTS/STT, mobile HTTPS and error states on target device. Not tested in this record.

## Traceability and report sources

Sources: accompanying test CSV; feature/evaluation/experiments/WEEK15_FINAL_EVALUATION_DRAFT.md; feature/vqa-model/docs/MODEL_ARCHITECTURE_AND_DEVELOPMENT.md; final-release basir_api.py and backend/runtime.py.

Internal evaluation evidence  •  7 December 2026  •  API tests only (not full website acceptance)


**Note:** The saved Colab notebook is a separate artifact; this Markdown and the CSV do not replace end-to-end device acceptance.
