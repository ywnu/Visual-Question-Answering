"""Ask the running server about a red circle in both languages."""
import argparse
import io
import re
import time

import httpx
from PIL import Image, ImageDraw


def verify(client):
    health = client.get("/health")
    health.raise_for_status()
    report = health.json()
    if not report["model_loaded"] or report["model"] != "Qwen/Qwen2.5-VL-3B-Instruct":
        raise RuntimeError(f"Qwen is not ready: {report}")

    image = Image.new("RGB", (320, 320), "white")
    ImageDraw.Draw(image).ellipse((40, 40, 280, 280), fill="red")
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    cases = [
        ("en", "What color is the circle?", r"\bred\b"),
        ("ar", "ما لون الدائرة؟", "حمر"),
    ]
    for language, question, color_pattern in cases:
        start = time.monotonic()
        response = client.post("/ask", data={"question": question},
                               files={"image": ("circle.png", buf.getvalue(), "image/png")})
        response.raise_for_status()
        result = response.json()
        print(question, result["answer"], result["model"], result["device"],
              round(time.monotonic() - start, 1), flush=True)
        if (result["model"] != report["model"] or result["answer_language"] != language
                or not re.search(color_pattern, result["answer"], re.IGNORECASE)):
            raise RuntimeError(f"Unexpected {language} answer to the red-circle test: {result['answer']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    with httpx.Client(base_url=parser.parse_args().url, timeout=240) as client:
        verify(client)
