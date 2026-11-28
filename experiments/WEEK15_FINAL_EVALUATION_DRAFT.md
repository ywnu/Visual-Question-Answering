# Basir — Final Evaluation Section (Week 15, Pre-Submission Draft)

**Owner:** Diyam — Evaluation & Team Coordination  
**Delivery target:** Wednesday, 2 December 2026  
**Evidence cutoff:** 28 November 2026  
**Document status:** Historical results verified from the committed reports; final integrated build has **not yet** passed acceptance testing.

> This is a report-ready evaluation section. Do not present the observed Week 12 string-match scores as official VizWiz VQA accuracy or replace untested final-build results with assumptions.

## 1. Evaluation objective

Basir is a Visual Question Answering (VQA) project intended to help people who are blind or have low vision. The evaluation compares two candidate image-question-answering models, examines actual answer quality, and checks whether an accessible Arabic/English website can deliver the predicted answer and read it aloud.

The evaluation contains **three distinct activities**:
1. A question-only answerability classification baseline (not VQA).
2. A fixed-sample comparison of BLIP and Qwen on exactly the same 100 VizWiz validation image-question pairs.
3. Local website checks plus a planned final end-to-end Arabic/English acceptance test.

## 2. Dataset and evaluation setup

Aseel prepared the official VizWiz training and validation records. Documented prepared counts are **20,523 training items** and **4,319 validation items**. The 100-item shared evaluation sample was selected separately from the *full prepared validation split*, not from the earlier 500-item subsample. It contains **68 labeled answerable** and **32 labeled unanswerable** items. Both models were matched against the **same image filename and question text** before score calculation.

**BLIP:** Salesforce/blip-vqa-base, invoked through Hanan's FastAPI backend, running on CPU for the measured sample.  
**Qwen:** Qwen/Qwen2.5-VL-3B-Instruct, run in Colab on an NVIDIA Tesla T4.

**Reported scoring rule:** lowercase text, normalize whitespace, then compare the complete predicted answer to any reference answer. This is a **normalized Exact Match** check, not official VizWiz VQA accuracy, a semantic quality metric, or a human usability score.

## 3. Verified Week 12 model results

| Metric | BLIP | Qwen |
|---|---:|---:|
| Completed predictions | 100 / 100 | 100 / 100 |
| Normalized Exact Match — all 100 | 31 / 100 (31%) | 5 / 100 (5%) |
| Normalized Exact Match — answerable only | 27 / 68 (39.71%) | 5 / 68 (7.35%) |
| Normalized Exact Match — unanswerable only | 4 / 32 (12.50%) | 0 / 32 (0%) |
| Mean recorded per-item response time | 0.784 s | 3.085 s |
| Measured runtime | CPU | Tesla T4 GPU |

On this **specific string-match measure**, BLIP matched a reference answer more often. However, these numbers **do not establish an overall better VQA model** because answers can be correct in meaning but not match one reference verbatim.

**Two major comparability limits:**
- Qwen's 100 predictions combine **57 original-resolution-configuration results and 43 reduced-resolution retries** after CUDA out-of-memory failures; this was not a uniform-configuration evaluation.
- The models used **different hardware and execution paths**; the above timing figures must not be compared as controlled latency measurements.

A fixed-setting Qwen rerun is desirable before making formal cross-model quality claims. Under the Wednesday deadline, prioritize a truthful integrated-system acceptance test and disclose this limitation if a rerun is infeasible.

## 4. Qualitative visual review

Four earlier image-level checks illustrate the weakness of Exact Match:

| VizWiz image | What the review found | Evaluation interpretation |
|---|---|---|
| VizWiz_val_00000642.jpg | BLIP answered "laptop"; Qwen described a laptop/keyboard at greater length. | Both identified the main object, yet only BLIP obtained an Exact Match. |
| VizWiz_val_00003670.jpg | Qwen identified "Caffè Verona", while the nearest reference used "caffe verona". | The preserved accent caused an Exact Match false negative. |
| VizWiz_val_00001598.jpg | The product image showed a Lysol-branded can; BLIP returned "purple juice" and Qwen "Dettol". | Both generated visually unsupported product identification. |
| VizWiz_val_00000339.jpg | BLIP matched a minority "no" reference, while Qwen gave a useful direction but omitted a requested count. | A string match is not necessarily a helpful answer, and a partial answer may fail Exact Match. |

The four cases were deliberately inspected and do **not** provide a statistical semantic-accuracy estimate.

## 5. Question-only answerability baseline (separate task)

Earlier TF-IDF-based models predicted whether the *question* was answerable without looking at the image. The recorded Logistic Regression accuracy was approximately **67.82%** (macro-F1 approximately **0.6345**), and Linear SVM accuracy approximately **67.92%** (macro-F1 approximately **0.6334**) on the recorded holdout. This is **binary answerability classification**, **not** an evaluation of image-grounded answers. Aseel's documentation reports a roughly **73%** always-"answerable" majority-class baseline on the corresponding training holdout; therefore, these results should not be advertised as a strong visual understanding result.

## 6. Website and Arabic capability: observed vs. pending

**Previously observed local English BLIP flow (Week 13):** an image was uploaded, the typed question "what is in this picture?" returned "laptop", and the user heard the answer via the Read Answer control. This was **one local English case**, not final-build verification.

**Observed failure:** Ask by Voice displayed "Speech recognition is unavailable" even with microphone permission set to Allow. The browser speech-recognition error was categorized as a network error; root cause was not established. English spoken playback worked, but voice quality was flagged for improvement.

**Jumanah's later Qwen work:** five Arabic spot checks on two screenshots (including deliberately blurred variants) were documented separately. A standalone Qwen FastAPI TestClient check on a synthetic solid-blue image returned HTTP 200 with the Arabic answer "اللون الأزرق". These provide useful **model / standalone API smoke-test evidence**, **not** proof of integration with Hanan's backend, Bayader's frontend, speech recognition, or the delivered website.

**Still unverified for the final build:** fully integrated model switching, consistent Arabic answers from the website, Arabic/English microphone transcription, Arabic speech output, real-image submission through the selected integrated backend, mobile/screen-reader usability, and the complete demonstration build.

See the [Week 15 acceptance checklist](WEEK15_FINAL_ACCEPTANCE_CHECKLIST.md) for all test cases. Keep their result **NOT RUN** until a tester runs the final build and records evidence.

## 7. Final model decision — to complete after integrated testing

| Decision field | Status |
|---|---|
| Selected delivery model | **Pending team decision** |
| Why it was chosen | **Pending recorded image-grounded and Arabic/English tests** |
| English question + answer in final build | **Not yet verified** |
| Arabic question + answer in final build | **Not yet verified** |
| Microphone input in target browser | **Not yet passed** |
| Spoken-answer behavior in target browser | **Final-build test pending** |
| Fallback if Qwen GPU integration is unstable | **BLIP candidate, but Arabic requirements must still be disclosed/tested** |

The existing local English demo used BLIP; it does **not** amount to a final model-selection decision. Choose the final model for the **actual integrated user experience**, not from raw Exact Match alone.

## 8. Final-build test record — fill only with observed evidence

| Case | Actual result | Evidence link | Tested by / date |
|---|---|---|---|
| Website starts, /health ready | NOT RUN | — | — |
| English image + typed question + answer | NOT RUN | — | — |
| Arabic image + typed question + answer | NOT RUN | — | — |
| English and Arabic text-to-speech | NOT RUN | — | — |
| English and Arabic microphone input | NOT RUN | — | — |
| Keyboard / screen reader / mobile access | NOT RUN | — | — |
| Invalid image / empty question / backend failure | NOT RUN | — | — |
| Final selected model and fallback documented | NOT RUN | — | — |

## 9. Conclusion (accurate as of evidence cutoff)

The team has **working experimental VQA components**, a completed fixed-sample evaluation for two models, and an observed local English image-question-answer/read-aloud flow. The fixed-sample normalized Exact Match favored BLIP, but its scoring rule and Qwen's mixed configuration limit interpretation. Jumanah separately demonstrated Qwen GPU inference and a standalone Arabic API response. The **critical outstanding work is validating and documenting the final integrated bilingual accessible system** before submission.

**Do not claim:** official VizWiz VQA accuracy = 31% / 5%; verified end-to-end Arabic support; fixed-hardware speed superiority; final microphone success; or that the reconstructed demo MP4 is an authentic recording of the final site.

## Source artifacts

- [Week 12 comparison and image-level review](WEEK12_EVALUATION_REPORT.md)
- [Week 12 evaluation runbook](WEEK12_EVALUATION_RUNBOOK.md)
- [Week 13 English website and microphone observations](WEEK13_INTEGRATION_CHECKS.md)
- [Week 15 final acceptance test plan](WEEK15_FINAL_ACCEPTANCE_CHECKLIST.md)
- [Aseel's shared 100-item validation sample](https://github.com/ywnu/Visual-Question-Answering/blob/feature/data/week12/evaluation/evaluation_sample_100_checked.csv)
- [Aseel's bilingual data verification](https://github.com/ywnu/Visual-Question-Answering/blob/feature/data/Data%20Verification.md)
- [Jumanah's Qwen evaluation and standalone API test](https://github.com/ywnu/Visual-Question-Answering/blob/feature/vqa-model/docs/WEEK12_QWEN_EVALUATION.md)
- [Jumanah's five Arabic spot checks](https://github.com/ywnu/Visual-Question-Answering/blob/feature/vqa-model/docs/WEEK15_QWEN_ARABIC_SPOT_CHECKS.md)
