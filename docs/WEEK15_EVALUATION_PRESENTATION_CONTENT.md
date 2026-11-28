# Basir — Evaluation Slides (Copy-Ready) | Week 15

**Prepared for:** Diyam — Model Evaluation and Team Coordination  
**Submission:** 2 December 2026  
**Slide status:** Copy-ready from committed evidence; update the *final integration* slide after the team completes testing. These are content drafts, not a claim that the final application passed.

## Slide 1 — Evaluation Goals

**Title:** How We Evaluated Basir

**On-slide text:**
- Compare two Visual Question Answering models: **BLIP** and **Qwen2.5-VL-3B**
- Use the **same 100 VizWiz validation image–question pairs**
- Evaluate answer matches, examples of real answer quality, and system integration
- Verify accessibility and Arabic/English interaction in the final website

**Visual:** Image → Question → BLIP / Qwen → Answer → Evaluation.

**Speaker notes (English):**
“We evaluated BLIP and Qwen on an identical sample of 100 image–question pairs. We also reviewed real examples because an exact text match does not always reflect the usefulness of a visual answer. The final step is to test the complete bilingual website, including speech features.”

## Slide 2 — Evaluation Dataset and Method

**Title:** Fair Sample, Carefully Defined Metric

**On-slide text:**
- VizWiz sample: **100** pairs; **68 answerable**, **32 unanswerable**
- Both prediction files matched by **image and question**
- **Normalized Exact Match**: lowercase + whitespace normalization vs. reference strings
- Exact Match is **not** official VizWiz VQA accuracy or semantic correctness

**Visual:** 100-item donut or simple stacked bar: 68 answerable / 32 unanswerable.

**Speaker notes:**
“We kept the same sample for both models, including questions labeled unanswerable. The calculated score was a strict string comparison; it does not fully measure whether a response accurately describes an image.”

## Slide 3 — BLIP vs. Qwen: Recorded Results

**Title:** Week 12 Model Comparison

| Measure | BLIP | Qwen |
|---|---:|---:|
| Completed predictions | 100 / 100 | 100 / 100 |
| Normalized Exact Match | **31%** | **5%** |
| Answerable questions | 27 / 68 | 5 / 68 |
| Unanswerable questions | 4 / 32 | 0 / 32 |
| Recorded mean time* | 0.784 s | 3.085 s |

**Small required footnote:**
*BLIP ran on CPU and Qwen on a Tesla T4 GPU. Qwen combined 57 original-setting results with 43 reduced-resolution retries. Times are not a controlled speed comparison. Scores are normalized string matches, not official VQA accuracy.*

**Visual:** Bar chart with **31** and **5**, label axis “Normalized Exact Match (%)” (NOT “VQA accuracy”).

**Speaker notes:**
“BLIP achieved more exact reference string matches in this run, but the score has limitations. Qwen sometimes generated a correct longer description or a spelling variant and received no exact match. We do not use these scores alone to choose the final model.”

## Slide 4 — Why Human Review Matters

**Title:** Exact Match Does Not Tell the Whole Story

**On-slide text:**
- **Laptop:** BLIP said “laptop”; Qwen described a laptop and keyboard. Both recognized the object; only BLIP matched the short reference.
- **Coffee label:** Qwen read “Caffè Verona”; the closest reference was “caffe verona”. The accent prevented a match.
- **Wrong product:** On a Lysol can, BLIP returned “purple juice” and Qwen “Dettol”. Both made recognition errors.
- Review helps distinguish **correct meaning**, **partial answers**, and **unsupported details**.

**Visual:** Four short example cards; no new images needed if dataset photo permissions/availability are unresolved.

**Speaker notes:**
“Qualitative analysis showed both false negatives and misleading positive matches. For users with low vision, the key issue is whether the response is grounded in the photo and actually helps them.”

## Slide 5 — Website and Arabic Checks

**Title:** Integration: What We Verified vs. What Remains

**On-slide text, two columns:**

**Previously verified**
- BLIP + local frontend: English image upload and typed question
- Answer shown: “laptop”
- English “Read Answer” played audibly
- Separate Qwen FastAPI: Arabic answer on a synthetic blue PNG (Google Colab)

**Still requires final-build test**
- Qwen integration into the original backend and website
- Arabic text answers and read-aloud from the *integrated* UI
- English/Arabic speech input (microphone failed in an earlier local test)
- Keyboard, screen reader, mobile, and error cases

**Small note:** A standalone API test is not an end-to-end website test.

**Speaker notes:**
“The model-level and local-English results are real, but the final integrated Arabic/English website still needs acceptance testing. We must be clear about what passed and what remains.”

## Slide 6 — Evaluation Conclusion and Delivery Decision

**Title:** Conclusions & Final Validation

**On-slide text:**
- Both models produced predictions for **all 100 sample items**
- BLIP performed better on the **specific exact-string-match measure**
- Real image review showed the value—and limitations—of each model
- The **final model decision remains pending integrated Arabic/English testing**
- Final acceptance: typed VQA, speech input/output, accessible UI, stable setup

**Speaker notes:**
“We have completed the fixed-sample evaluation. For final selection, we will use an integrated test of answer quality, language behavior, reliability, and accessibility. We will report any remaining limitations rather than claim unverified features.”

---

## Presenter guidance — short Saudi Arabic rehearsal notes

- **Slide 1:** "قارنّا BLIP وQwen على نفس مئة صورة وسؤال، وبنفس الوقت تابعنا تجربة المستخدم في الموقع."
- **Slide 2:** "عندنا 68 سؤال قابل للإجابة و32 غير قابل. الـExact Match يقيس تطابق النص، مو جودة الفهم كاملة."
- **Slide 3:** "بلِب حقق 31% تطابق نصي، وكوين 5%. لكن المقارنة مو حكم نهائي لأن الإعدادات والعتاد مختلفين."
- **Slide 4:** "عندنا حالات كوين فهم الصورة لكن الصياغة خلت الدرجة صفر، وحالات النماذج أخطأت بالتعرف على الشيء."
- **Slide 5:** "التجربة الإنجليزية نجحت محليًا مع BLIP. المايك فشل، وQwen نجح باختبار API مستقل، أما الربط النهائي يحتاج اختبار."
- **Slide 6:** "نعتمد النموذج بعد ما نجرب النسخة النهائية ونوثق العربي والصوت والاستقرار."

## Recommended final visual and reporting rules

- Present the **31% and 5%** values explicitly as **normalized Exact Match**, never “VQA accuracy.”
- Do not present **0.784 vs. 3.085 seconds** as equal-hardware speed ranking.
- Never call the Week 14 reconstructed draft video a live recording of the final integrated build.
- If final-build tests succeed before Wednesday, update Slides 5–6 with the observed results, test device, and selected model.
- If microphone or Arabic support still fails, state the issue and actual fallback; do not mark it “working.”

## References

- [Final evaluation report draft](../experiments/WEEK15_FINAL_EVALUATION_DRAFT.md)
- [Week 12 comparison](../experiments/WEEK12_EVALUATION_REPORT.md)
- [Week 13 local integration checks](../experiments/WEEK13_INTEGRATION_CHECKS.md)
- [Final acceptance checklist](../experiments/WEEK15_FINAL_ACCEPTANCE_CHECKLIST.md)
