"""Single-model runtime: one selected model, one inference at a time.

Qwen is opt-in, uses 4-bit weights on CUDA by default, and is never loaded
alongside BLIP. No inference is performed at import time.
"""
import gc
import logging
import os
import re
import threading

LOG = logging.getLogger(__name__)
MODEL_IDS = {"blip": "Salesforce/blip-vqa-base", "qwen": "Qwen/Qwen2.5-VL-3B-Instruct"}


class ModelFailure(Exception):
    def __init__(self, code, status=503):
        self.code, self.status = code, status
        super().__init__(code)


class ModelRuntime:
    def __init__(self):
        self.selected = os.getenv("BASIR_MODEL", "blip").lower()
        if self.selected not in MODEL_IDS:
            raise ValueError("BASIR_MODEL must be blip or qwen")
        self.active = self.selected
        self.processor = self.model = None
        self.device = "unloaded"
        self.status = "not_loaded"
        self.fallback_used = False
        self.error_code = None
        self._lock = threading.Lock()

    @property
    def ready(self):
        return self.model is not None and self.processor is not None and self.status == "ready"

    def health(self):
        return {"status": "healthy" if self.ready else self.status,
                "model_loaded": self.ready, "model": MODEL_IDS[self.active],
                "device": self.device, "languages": ["ar", "en"] if self.active == "qwen" else ["en"],
                "fallback_used": self.fallback_used, "error_code": self.error_code}

    def _release(self):
        self.model = self.processor = None
        gc.collect()
        try:
            import torch
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except ImportError:
            pass

    def load(self):
        with self._lock:
            self.status = "loading"
            failed = False
            try:
                self._load_selected(self.selected)
            except Exception as exc:
                # Do not keep exception tracebacks, which may retain partial GPU allocations.
                LOG.error("Model loading failed (%s)", type(exc).__name__)
                failed = True
            if failed:
                self._release()
                if self.selected == "qwen" and os.getenv("BASIR_ALLOW_BLIP_FALLBACK", "1") == "1":
                    try:
                        self.active = "blip"
                        self.fallback_used = True
                        self._load_selected("blip")
                    except Exception as exc:
                        LOG.error("BLIP fallback failed (%s)", type(exc).__name__)
                        self._release()
                        self.status = "unavailable"
                        self.error_code = "model_load_failed"
                else:
                    self.status = "unavailable"
                    self.error_code = "model_load_failed"

    def _load_selected(self, name):
        import torch
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        if name == "blip":
            from models.blip_model import load_blip_model
            self.processor, self.model = load_blip_model(self.device)
        else:
            from transformers import AutoProcessor, BitsAndBytesConfig, Qwen2_5_VLForConditionalGeneration
            # Keep accidental multi-GB CPU loads opt-in. CPU fallback is BLIP.
            if self.device != "cuda" and os.getenv("BASIR_QWEN_CPU", "0") != "1":
                raise RuntimeError("Qwen requires CUDA, or explicit BASIR_QWEN_CPU=1")
            max_pixels = int(os.getenv("BASIR_QWEN_MAX_PIXELS", str(256 * 28 * 28)))
            self.processor = AutoProcessor.from_pretrained(MODEL_IDS[name], min_pixels=64 * 28 * 28, max_pixels=max_pixels)
            dtype = torch.float16 if self.device == "cuda" else torch.bfloat16
            options = {"torch_dtype": dtype, "attn_implementation": "sdpa",
                       "device_map": {"": 0 if self.device == "cuda" else "cpu"}}
            if self.device == "cuda" and os.getenv("BASIR_QWEN_4BIT", "1") == "1":
                options["quantization_config"] = BitsAndBytesConfig(
                    load_in_4bit=True, bnb_4bit_quant_type="nf4",
                    bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=dtype)
            self.model = Qwen2_5_VLForConditionalGeneration.from_pretrained(MODEL_IDS[name], **options)
            self.model.eval()
        self.active = name
        self.status = "ready"
        self.error_code = None

    def answer(self, image, question, language=None, prior=None):
        if not self._lock.acquire(blocking=False):
            raise ModelFailure("busy", 429)
        try:
            if not self.ready:
                raise ModelFailure("model_not_ready")
            if prior is not None and self.active != "qwen":
                raise ModelFailure("live_requires_qwen")
            detected = "ar" if re.search(r"[\u0600-\u06ff]", question) else "en"
            language = language or detected
            if self.active == "blip" and (language == "ar" or detected == "ar"):
                raise ModelFailure("language_unavailable", 422)
            try:
                if self.active == "blip":
                    from models.blip_model import generate_answer
                    result = generate_answer(self.processor, self.model, image, question, self.device)
                else:
                    result = self._qwen_answer(image, question, language, prior)
                if not isinstance(result, str) or not result.strip():
                    raise ModelFailure("invalid_answer", 502)
                return result.strip(), language
            except ModelFailure:
                raise
            except Exception as exc:
                LOG.error("Inference failed (%s)", type(exc).__name__)
                # Release all allocations after an OOM; restart the service to reload.
                if "OutOfMemory" in type(exc).__name__:
                    self._release()
                    self.status = "unavailable"
                    self.error_code = "out_of_memory"
                raise ModelFailure("inference_failed", 500) from None
        finally:
            self._lock.release()

    def _qwen_answer(self, image, question, language, prior=None):
        import torch
        instruction = ( "You are Basir, a highly accurate visual question answering assistant. "
    "Your task is to answer questions using only the visible evidence in the image. "
    "Carefully inspect the image before answering. "
    "Identify objects, animals, people, text, numbers, and their quantities accurately. "
    "For counting questions, count only clearly visible objects. "
    "For Arabic questions, understand the question in Arabic and respond in natural Arabic. "
    "Do not confuse visually similar objects. "
    "Never guess or invent details. "
    "If the answer is unclear, explicitly say that you cannot determine it. "
    "Keep answers concise and directly relevant to the question. "
    "Respond in the same language as the user's question.")
        if prior:
            instruction += (" Previous turns refer to earlier frames. Resolve follow-up references "
                            "from the dialogue and use the newest image for the current scene.")
        messages = [{"role": "system", "content": [{"type": "text", "text": instruction}]}]
        for turn in prior or []:
            for role, field in (("user", "question"), ("assistant", "answer")):
                messages.append({"role": role, "content": [{"type": "text", "text": turn[field]}]})
        messages.append({"role": "user", "content": [
            {"type": "image", "image": image}, {"type": "text", "text": question}]})
        inputs = self.processor.apply_chat_template(messages, tokenize=True, add_generation_prompt=True,
                                                    return_dict=True, return_tensors="pt").to(self.device)
        with torch.inference_mode():
            output = self.model.generate(**inputs, max_new_tokens=96, do_sample=False)
        return self.processor.decode(output[0][inputs["input_ids"].shape[-1]:], skip_special_tokens=True)
