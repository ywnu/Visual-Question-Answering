# Model Architecture & Development — Basir

**Report-ready section | Owner: Jumanah | Updated: 9 December 2026**

## Model selection and architecture

Basir uses **Qwen2.5-VL-3B-Instruct**, a pretrained instruction-tuned vision-language model (VLM) from the Qwen2.5-VL family, as its bilingual image question-answering candidate. The model combines a vision transformer (ViT) image encoder with a language model to process visual and textual information and generate a natural-language answer. The underlying Qwen2.5-VL architecture supports variable image resolutions and multimodal inputs. In this project, **only single-image question answering was implemented**; video understanding, spatial localization, and model fine-tuning were not implemented.

Qwen was chosen as a candidate because Basir requires **Arabic and English questions and answers** and concise responses for blind or visually impaired users. The team retained **Salesforce/blip-vqa-base (BLIP)** as a baseline for comparison and fallback. Selection is based on the bilingual functional requirement and observed local tests, **not on a claim that Qwen achieved higher benchmark accuracy**.

## Development and inference pipeline

The standalone GPU implementation is in `src/vqa_model_gpu.py`. It loads the pretrained checkpoint using Hugging Face Transformers (`Qwen2_5_VLForConditionalGeneration`) and an `AutoProcessor`, then applies the following sequence:

1. **Input validation:** accept a PIL image or an image path together with a non-empty text question.
2. **Preprocessing:** convert the image to RGB; limit the processor's image resolution to manage accelerator memory.
3. **Language routing:** identify Arabic-script characters in the question and add an instruction to answer in Arabic or English accordingly.
4. **Multimodal prompt construction:** combine the image and question in a chat-template input, with a system instruction to use only visible information, avoid inventing details, and produce short, clear answers.
5. **Inference:** place processed inputs on CUDA and generate the completion without sampling.
6. **Postprocessing:** remove the input prompt tokens from the generated sequence, decode the answer, and return a stripped Python string using the interface `answer_question(image, question) -> str`.

The current standalone GPU module is configured to match the integrated Colab T4 runtime: **4-bit NF4 quantization** with double quantization, FP16 compute, `attn_implementation="sdpa"`, `max_new_tokens=96`, `do_sample=False`, `min_pixels=64×28×28`, and `max_pixels=200704` by default. The integrated runtime successfully loaded this configuration on a Tesla T4. The standalone `qwen_api.py` path must still be smoke-tested after this module update before the PR is merged. The historical 100-question evaluation below used earlier FP16/mixed-resolution runs; it is **not** a benchmark of the current 4-bit module.

## GPU testing and experimental evaluation

The model ran on an **NVIDIA Tesla T4** in Google Colab. A fixed 100-pair subset of the VizWiz validation dataset, prepared by the data team, was used for model-response collection. The first pass returned 57 responses and 43 CUDA out-of-memory failures. Reducing the image-processing resolution and retrying the failed cases produced 43 additional responses; the final file contains **100 nonempty responses from 100 completed executions**. This means 100% processing completion **after the retries**, **not** 100% correct answers.

The combined predictions are saved in `outputs/qwen_week12_100_FINAL.csv`. The logged mean per-question inference time was approximately **3.08 seconds** across the mixed evaluation runs, excluding model loading. The observed answers sometimes contained unsupported details, overly long descriptions, and even an unusable punctuation-only response. The team therefore reviewed output quality separately and does not interpret completion or text matching as semantic accuracy.

Additional Arabic spot checks used a chart screenshot and a terminal screenshot, including blurred variants. Qwen transcribed the exact chart title `maint Distribution` in one attempt and indicated uncertainty for severely blurred images. These are **five qualitative checks involving two underlying screenshots**, not a statistically representative Arabic or OCR benchmark.

## API and integration status

A standalone GPU FastAPI adapter, `qwen_api.py`, exposes `GET /health` and `POST /ask`. The previously recorded **FP16 version** of this adapter loaded a real, unmocked Qwen model through the FastAPI lifespan on a T4. Health returned HTTP 200 with `model_loaded=true` and `device="cuda"`; a synthetic blue PNG with an Arabic question returned `اللون الأزرق`. This is historical evidence for the earlier FP16 version only. The current PR updates `src/vqa_model_gpu.py` to 4-bit NF4 to match the integrated T4 runtime; the updated standalone adapter still requires a fresh smoke test. Neither test alone establishes full website acceptance.

A separate integration branch (`feature/final-integration`) later added a single-model runtime connecting a website to Qwen or BLIP. Its documented local browser/API check used **Qwen on CPU with BF16**, not the original T4 FP16 setup, and correctly answered English and Arabic questions about a generated red-circle image. The website's GPU deployment, real-photo end-to-end inference, mobile HTTPS, and microphone/voice behavior should not be claimed as verified by the standalone Colab or CPU checks.

## Limitations and future work

The current model is a **pretrained inference implementation**, not a model trained or fine-tuned by the team. Identified limitations include GPU memory pressure, variable response times, occasional hallucinated details, verbose or awkward responses, and the absence of a controlled Arabic accuracy benchmark. Formal BLIP–Qwen comparisons must disclose the mixed Qwen processor settings, different execution hardware, and the limitation of normalized exact-string matching. Further acceptance should test identical real-world images, both languages, and complete website-to-API-to-model responses on the chosen deployment hardware.

## References

1. Qwen Team. *Qwen2.5-VL Technical Report*. https://arxiv.org/abs/2502.13923
2. Qwen. *Qwen2.5-VL-3B-Instruct model card*. https://huggingface.co/Qwen/Qwen2.5-VL-3B-Instruct
3. Project source: `src/vqa_model_gpu.py`, `qwen_api.py`, `docs/WEEK12_QWEN_EVALUATION.md`, `docs/WEEK12_QWEN_QUALITY_REVIEW.md`, `docs/WEEK15_QWEN_ARABIC_SPOT_CHECKS.md` on `feature/vqa-model`.
4. Project integration record: `docs/qa/README.md` on `feature/final-integration`.
