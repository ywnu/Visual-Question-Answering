# Supplemental VizWiz Consensus Evaluation

**Snapshot:** 4 December 2026  
**Input:** `outputs/blip_qwen_week12_comparison.csv` (the same 100-item VizWiz validation sample used in the Week 12 BLIP/Qwen comparison).  
**Purpose:** add the dataset's VQA-style consensus metric alongside the existing simple Exact Match result. This does not replace the original report or human visual review.

## Results

| Model | Normalized Exact Match | VQA leave-one-out consensus accuracy |
|---|---:|---:|
| BLIP | 31 / 100 (31.00%) | **22.30%** |
| Qwen | 5 / 100 (5.00%) | **4.20%** |

| Subset | BLIP | Qwen |
|---|---:|---:|
| Answerable items (68) | 29.26% | 6.18% |
| Unanswerable items (32) | 7.50% | 0.00% |

## Independent verification and output profile

- The scorer was independently recomputed from the committed 100-row CSV. The reported consensus and normalized Exact Match aggregates reproduce exactly.
- Automated CI passed: [VizWiz Consensus Scorer Tests](https://github.com/ywnu/Visual-Question-Answering/actions/runs/47783288202). The job runs the unit tests and recomputes the 100-item summary.
- The CSV records successful calls for all 100 items for both models (no failed or empty calls in this sample). The scorer still keeps failed/empty calls in the denominator if they occur in future runs.
- Recorded latency: BLIP mean 0.784 s, median 0.740 s, p90 0.854 s; Qwen mean 3.085 s, median 3.008 s, p90 5.168 s. These are descriptive only, not a controlled speed comparison: BLIP ran on CPU, Qwen on Tesla T4, and Qwen used mixed image-resolution settings.
- Mean generated answer length in this CSV is approximately 6 characters for BLIP and 131 characters for Qwen. This large output-style difference is one reason Exact Match and consensus scores must not be treated as a complete semantic-quality assessment.

## Paired exact-match error profile

Using the same lowercase/whitespace exact-match rule as the original comparison, the 100 paired predictions fall into these groups:

| Paired outcome | Items |
|---|---:|
| Both models matched at least one reference | 4 |
| BLIP matched; Qwen did not | 27 |
| Qwen matched; BLIP did not | 1 |
| Neither model matched | 68 |

This is a lexical comparison only. It does not establish which answer is semantically correct when neither matches a reference, nor does it validate grounding against the image.

Illustrative Qwen-only lexical match: for “Which one am I using?”, Qwen answered “Samsung”, matching the references “samsung” / “samsung mobile phone”; BLIP answered “phone”, which did not match exactly. This is one sample case, not evidence of broad superiority.

For many BLIP-only matches, Qwen produced a much longer explanatory response where the references were short labels or brief answers. The long response may contain relevant information, but the reference-string metric cannot establish whether it is visually grounded or useful. Human review of the image and answer is required before making a semantic-quality claim.

## What the metric means

VizWiz provides ten human reference answers for each image-question pair. Its VQA task uses the VQA challenge's leave-one-annotator-out accuracy: for each of the ten possible held-out annotators, compare the prediction with the other nine references, award `min(1, matches / 3)`, then average the ten scores. The scorer ports the text normalization and scoring loop from the public GT-Vision-Lab VQA evaluator.

This is more informative than the project's earlier “matches any one reference” Exact Match because it accounts for how many annotators supplied the predicted answer. It is still a reference-consensus metric, not a human semantic-quality score or a measure of real-world safety.

## Reproduce

From the evaluation branch root:

```bash
python experiments/score_vizwiz_consensus.py
python -m unittest discover -s experiments -p "test_vizwiz_consensus.py"
```

The script writes:
- `outputs/vizwiz_consensus_summary.json`
- `outputs/vizwiz_consensus_per_item.csv`

It keeps failed/empty calls in the denominator with score zero and reports Exact Match beside consensus accuracy for continuity with the earlier report.

## Limitations to disclose

- This is a 100-item sample from the validation split, not the full 4,319-item validation set and not an official EvalAI result.
- Qwen's recorded 100 predictions combined 57 original processor-resolution runs and 43 reduced-resolution retries after CUDA out-of-memory failures. The run is not a uniform-resolution evaluation.
- BLIP ran on CPU and Qwen ran on a Tesla T4 GPU. Their recorded response times are not a controlled hardware comparison.
- Consensus scoring does not replace inspection of the original images. A longer answer may contain useful details but fail lexical matching; a matching short answer can still omit important information.
- Keep the four previously documented qualitative examples and the final integrated Arabic/English acceptance test separate from this metric.

## References

- VizWiz Visual Question Answering task and evaluation metric: https://vizwiz.org/tasks-and-datasets/vqa/
- VQA evaluation description and answer normalization: https://visualqa.org/evaluation.html
- Public VQA evaluator source (MIT-licensed repository): https://github.com/GT-Vision-Lab/VQA/blob/master/PythonEvaluationTools/vqaEvaluation/vqaEval.py
