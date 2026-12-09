import os
from pathlib import Path

import torch
from PIL import Image
from transformers import (
    AutoProcessor,
    BitsAndBytesConfig,
    Qwen2_5_VLForConditionalGeneration,
)


# CUDA/T4 implementation aligned with the 4-bit configuration used by
# BASIR's integrated backend/runtime.py. Load this module in a GPU runtime.
if not torch.cuda.is_available():
    raise RuntimeError("CUDA GPU required for src/vqa_model_gpu")

MODEL_NAME = "Qwen/Qwen2.5-VL-3B-Instruct"
MAX_PIXELS = int(os.getenv("BASIR_QWEN_MAX_PIXELS", str(256 * 28 * 28)))
MIN_PIXELS = 64 * 28 * 28

print("Loading Qwen2.5-VL processor...")
processor = AutoProcessor.from_pretrained(
    MODEL_NAME,
    min_pixels=MIN_PIXELS,
    max_pixels=MAX_PIXELS,
)

print("Loading Qwen2.5-VL in 4-bit NF4 on CUDA...")
compute_dtype = torch.float16
quantization_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_use_double_quant=True,
    bnb_4bit_compute_dtype=compute_dtype,
)

model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
    MODEL_NAME,
    torch_dtype=compute_dtype,
    quantization_config=quantization_config,
    device_map={"": 0},
    attn_implementation="sdpa",
)
model.eval()


def answer_question(image, question):
    """
    Answer a visual question in Arabic or English using Qwen2.5-VL.

    Args:
        image: Image file path or PIL Image.
        question: Non-empty question in Arabic or English.

    Returns:
        str: Generated answer.
    """
    if not isinstance(question, str) or not question.strip():
        raise ValueError("question must be a non-empty string")

    question = question.strip()

    if isinstance(image, (str, Path)):
        with Image.open(image) as source:
            image = source.convert("RGB")
    elif isinstance(image, Image.Image):
        image = image.convert("RGB")
    else:
        raise TypeError("image must be a file path or PIL Image")

    is_arabic = any(chr(0x0600) <= char <= chr(0x06FF) for char in question)
    language_instruction = (
        "Respond in natural Arabic only."
        if is_arabic
        else "Respond in English only."
    )

    system_instruction = (
        "You are Basir, a visual question answering assistant for blind and "
        "visually impaired users. Answer only from visible evidence in the image. "
        "Carefully inspect the image. Identify objects, text, numbers, and "
        "quantities accurately. Do not guess or invent details. If something "
        "cannot be identified confidently, explicitly say that you are unsure. "
        "Keep the answer concise and directly relevant. "
        + language_instruction
    )

    messages = [
        {
            "role": "system",
            "content": [{"type": "text", "text": system_instruction}],
        },
        {
            "role": "user",
            "content": [
                {"type": "image", "image": image},
                {"type": "text", "text": question},
            ],
        },
    ]

    inputs = processor.apply_chat_template(
        messages,
        tokenize=True,
        add_generation_prompt=True,
        return_dict=True,
        return_tensors="pt",
    ).to("cuda")

    with torch.inference_mode():
        generated_ids = model.generate(
            **inputs,
            max_new_tokens=96,
            do_sample=False,
        )

    answer_ids = generated_ids[0][inputs["input_ids"].shape[-1]:]
    answer = processor.decode(answer_ids, skip_special_tokens=True)
    return answer.strip()
