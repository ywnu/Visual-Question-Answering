# Basir | Qwen2.5-VL — Model Development Guide

**Owner:** Jumanah — VQA Model Development  
**Status as of 9 December 2026:** the integrated backend's 4-bit Qwen runtime was verified on a Colab Tesla T4. The standalone adapter's updated 4-bit path still requires its own smoke test before merge; final deployed website acceptance is separate.

## Overview and model decision

Basir uses the pretrained `Qwen/Qwen2.5-VL-3B-Instruct` model as its bilingual VQA candidate. The model processes an image and a question and generates a text answer. The project's implementation supports Arabic and English inputs; it is not a fine-tuned or newly trained model.

Qwen was selected as a candidate because the application requires Arabic as well as English question answering. BLIP (`Salesforce/blip-vqa-base`) is retained as a baseline and possible fallback. Do not claim Qwen is more accurate overall based on the 100-sample exact-match comparison.

## Files and responsibilities

| File | Purpose |
| --- | --- |
| `src/vqa_model_gpu.py` | CUDA 4-bit NF4 Qwen implementation aligned with the integrated T4 runtime; model loads at import |
| `src/vqa_model.py` | Separate legacy CPU-oriented implementation, not the verified T4 configuration |
| `qwen_api.py` | Standalone FastAPI adapter with model loading in lifespan |
| `evaluate_qwen.py` | CSV-driven evaluator |
| `outputs/qwen_week12_100_FINAL.csv` | Final 100 prediction rows (mixed image settings) |
| `docs/WEEK12_QWEN_EVALUATION.md` | Evaluation methodology, results, caveats, and API test details |
| `docs/WEEK12_QWEN_QUALITY_REVIEW.md` | Textual review of response quality |
| `docs/WEEK15_QWEN_ARABIC_SPOT_CHECKS.md` | Five Arabic/OCR/blurred-image spot checks |
| `docs/MODEL_ARCHITECTURE_AND_DEVELOPMENT.md` | Report-ready academic section |

## Standalone GPU implementation

The current standalone GPU implementation is:

```python
from src.vqa_model_gpu import answer_question
answer = answer_question("path/to/image.jpg", "ما الشيء الموجود في الصورة؟")
print(answer)
```

Or run the CLI smoke test after cloning this branch:

```bash
python test_vqa.py --gpu path/to/image.jpg "ما الشيء الموجود في الصورة؟"
```

For the standalone API smoke test, run `python -m uvicorn qwen_api:app --host 127.0.0.1 --port 8001`, then verify `GET /health` and `POST /ask` with a real image in Arabic and English.

The current standalone GPU module is configured to mirror the integrated T4 runtime: CUDA, 4-bit NF4 quantization with double quantization, FP16 compute, SDPA attention, `min_pixels=64*28*28`, `max_pixels=200704` by default, `max_new_tokens=96`, and deterministic decoding (`do_sample=False`). The historical 100-item evaluation below used earlier FP16/mixed-resolution runs and must not be described as a 4-bit benchmark. The implementation validates the image and question, constructs an Arabic/English image+text chat prompt, runs inference, and returns a `str`.

**Environment reproducibility note:** the post-evaluation T4 smoke test recorded Transformers 4.57.6; versions in the standalone `requirements.txt` may differ from that observed test and are not a guarantee of exact Colab reproducibility. Use the recorded environment details in the Week 12 report; capture a fresh `pip freeze` and GPU name for any final formal rerun.

## Evaluation and speed

Aseel's fixed sample contains 100 VizWiz validation image-question pairs (68 labeled answerable, 32 unanswerable). The initial T4 run completed 57 items and encountered CUDA memory errors on 43; all 43 were subsequently retried at a reduced image resolution. The committed CSV has 100 successful inference statuses, **not** 100 correct answers.

The mixed-run mean recorded inference time was ~3.08 seconds per item, excluding weight loading. Treat this as historical, nonuniform execution timing and not a controlled speed comparison with BLIP.

The five later Arabic spot checks demonstrated one accurate English-title transcription from an image, meaningful image descriptions with minor wording issues, and appropriate uncertainty on strongly blurred images. They are limited qualitative evidence.

## Verified API test — standalone only

The original FP16 version of the `qwen_api.py` adapter was tested on Colab Tesla T4 with `with TestClient(app) as client`, enabling the FastAPI lifespan to load the **real Qwen model** (no Mock). That historical test is not a validation of the updated 4-bit implementation. The standalone adapter must be re-tested after the 4-bit change. Historical observed responses:

- `GET /health`: HTTP 200; `model_loaded=true`, `model=Qwen/Qwen2.5-VL-3B-Instruct`, `device=cuda`.
- `POST /ask`: HTTP 200, question `ما لون الصورة؟ أجب بكلمة عربية واحدة.` with a **programmatically generated 448×448 solid-blue PNG**; result `اللون الأزرق`, `model_connected=true`.

This does **not** verify a real photograph through `/ask`, integration with Hanan's legacy backend, a deployed site, or voice features.

## Later website integration — separate branch

The `feature/final-integration` branch includes a new `basir_api.py` and `backend/runtime.py` which select **one model at a time**, BLIP or Qwen, with a separate runtime/quantization configuration. Its documented tests found correct answers to a generated red-circle image in Arabic and English via CPU BF16 web/API inference. This is independent of the standalone T4 test; do not assume the same GPU memory or latency.

See the integration branch's `README.md` and `docs/qa/README.md` for launch commands and remaining deployment checks. **Do not merge or overwrite integration files without Hanan/Diyam's review.**

## Remaining acceptance

1. Run the final selected web integration with a **real-world image** in both languages, recording response, model name, inference device, latency, and any failures.
2. Re-run the standalone `qwen_api.py` smoke test after the 4-bit update; verify CUDA/4-bit loading on the intended hardware and ensure BLIP fallback is visible.
3. Coordinate the model-selection decision with Diyam; document quality and timing caveats.
4. Finalize the model subsection for the academic report using `docs/MODEL_ARCHITECTURE_AND_DEVELOPMENT.md`.

## Official references

- Qwen technical report: https://arxiv.org/abs/2502.13923
- Model card: https://huggingface.co/Qwen/Qwen2.5-VL-3B-Instruct
