# BASIR — Independent Model Evaluation Audit

**Prepared:** 7 December 2026  
**Branch:** `deem/independent-qa-ci`  
**Input:** `outputs/blip_qwen_week12_comparison.csv` from `feature/evaluation-vizwiz-consensus`  
**Scope:** independently recompute the recorded 100-item comparison and add limited text-output diagnostics. This is not a new model inference run or a human semantic evaluation.

## 1. Independent recomputation

The CSV contains 100 aligned image-question records: 68 labeled answerable and 32 labeled unanswerable. Both models have 100 successful, non-empty recorded outputs.

The VQA leave-one-annotator-out consensus calculation was independently reimplemented against the committed CSV and compared with PR #4's reported values. All reported aggregate values reproduced exactly.

| Model | Normalized Exact Match | VQA consensus overall | Answerable subset | Unanswerable subset |
|---|---:|---:|---:|---:|
| BLIP | 31/100 (31.00%) | 22.30% | 29.26% | 7.50% |
| Qwen | 5/100 (5.00%) | 4.20% | 6.18% | 0.00% |

The subset Exact Match counts also reproduce:
- BLIP: 27/68 answerable (39.71%); 4/32 unanswerable (12.50%).
- Qwen: 5/68 answerable (7.35%); 0/32 unanswerable (0.00%).

This confirms arithmetic and implementation consistency for the committed sample. It does not validate the sample's representativeness, image-grounded correctness, or generalization to the full dataset.

## 2. Output-shape diagnostics

A simple text-length pass over the 100 saved predictions found:

| Diagnostic | BLIP | Qwen |
|---|---:|---:|
| Mean answer length | 1.3 words | 23.1 words |
| Median answer length | 1 word | 14 words |
| Mean recorded response time | 0.784 s | 3.085 s |

Qwen's outputs are substantially more verbose in this sample. This helps explain why a full-string Exact Match can penalize a useful description that contains the right object but differs from a short reference. It does not establish that the longer answer is correct or more useful.

A small keyword heuristic found uncertainty/refusal wording in 6/32 Qwen outputs for records labeled unanswerable, compared with 0/32 BLIP outputs. The other 26 Qwen outputs had no such lexical cue. This is only a text-pattern diagnostic: it is not an answerability metric, does not inspect images, and must not be reported as a model abstention rate.

## 3. Qualitative cases already available

The Week 15 evaluation draft contains four manually reviewed examples:
- `VizWiz_val_00000642.jpg`: both models identify a laptop; BLIP is concise and Qwen is verbose.
- `VizWiz_val_00003670.jpg`: Qwen identifies Caffè Verona; the reference's unaccented spelling creates a string-match false negative.
- `VizWiz_val_00001598.jpg`: both models misidentify a Lysol aerosol can.
- `VizWiz_val_00000339.jpg`: BLIP matches a minority "no" reference despite not providing the requested count; Qwen gives a direction but omits the count.

These examples illustrate why string matching alone cannot decide user-facing answer quality. They are not a statistically representative human evaluation.

## 4. Interpretation and model-selection guardrails

1. On this fixed sample and both reference-based metrics, BLIP scores higher than Qwen.
2. Do not claim BLIP is conclusively the better deployed VQA model from these results alone. The evaluation is only 100 items, and no full-sample human semantic review is recorded.
3. Do not compare the recorded mean latency as a controlled speed benchmark: BLIP ran on CPU, Qwen on a Tesla T4, and their execution paths differ.
4. Qwen's run combined 57 original processor-resolution predictions with 43 reduced-resolution retries after CUDA out-of-memory errors. It is not a uniform-configuration evaluation.
5. The question-only Logistic Regression/SVM results are an answerability baseline, not visual question answering. Keep them in a separate report section.
6. The final selection still depends on the actual integrated system: same-image/same-question tests, Arabic and English quality, stable inference, fallback behavior, and target-device acceptance.

## 5. Reproduction and remaining work

PR #4's scorer and unit tests are in `feature/evaluation-vizwiz-consensus`:
- `experiments/score_vizwiz_consensus.py`
- `experiments/test_vizwiz_consensus.py`

The independent recomputation used the committed CSV and the same documented leave-one-out definition. PR #4 remains a draft pending the scorer owner's review and the recommended extra tests for all reference-match counts and failed/empty predictions.

The original 100 image files are not included in this audit workspace. A complete visual/semantic review requires the dataset images and a human reviewer. Do not fabricate that evidence.

## References

- Official VizWiz VQA task and its ten-annotator consensus metric: https://vizwiz.org/tasks-and-datasets/vqa/
- VQA evaluation details and answer normalization: https://visualqa.org/evaluation.html
- Reference evaluator: https://github.com/GT-Vision-Lab/VQA/blob/master/PythonEvaluationTools/vqaEvaluation/vqaEval.py
- Team evaluation draft: `experiments/WEEK15_FINAL_EVALUATION_DRAFT.md`
- Supplemental scorer PR: https://github.com/ywnu/Visual-Question-Answering/pull/4
