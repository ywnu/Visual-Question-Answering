#!/usr/bin/env python3
"""Score Basir predictions with the VQA leave-one-out consensus metric.

This ports the text normalization and per-question scoring loop from
GT-Vision-Lab/VQA's PythonEvaluationTools/vqaEvaluation/vqaEval.py.
VizWiz specifies this VQA-style metric and averages over all 10 choose 9
human-annotator subsets. This offline score is not an EvalAI server result.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = ROOT / "outputs" / "blip_qwen_week12_comparison.csv"
DEFAULT_SUMMARY = ROOT / "outputs" / "vizwiz_consensus_summary.json"
DEFAULT_PER_ITEM = ROOT / "outputs" / "vizwiz_consensus_per_item.csv"

PUNCTUATION = [
    ";", "/", "[", "]", '"', "{", "}", "(", ")", "=", "+", "\\", "_",
    "-", ">", "<", "@", "`", ",", "?", "!",
]
PERIOD_STRIP = re.compile(r"(?<!\d)\.(?!\d)")
COMMA_STRIP = re.compile(r"(\d)(,)(\d)")
MANUAL_MAP = {
    "none": "0", "zero": "0", "one": "1", "two": "2", "three": "3",
    "four": "4", "five": "5", "six": "6", "seven": "7", "eight": "8",
    "nine": "9", "ten": "10",
}
ARTICLES = {"a", "an", "the"}
CONTRACTIONS = {
    "aint": "ain't",
    "arent": "aren't",
    "cant": "can't",
    "couldve": "could've",
    "couldnt": "couldn't",
    "couldn'tve": "couldn't've",
    "couldnt've": "couldn't've",
    "didnt": "didn't",
    "doesnt": "doesn't",
    "dont": "don't",
    "hadnt": "hadn't",
    "hadnt've": "hadn't've",
    "hadn'tve": "hadn't've",
    "hasnt": "hasn't",
    "havent": "haven't",
    "hed": "he'd",
    "hed've": "he'd've",
    "he'dve": "he'd've",
    "hes": "he's",
    "howd": "how'd",
    "howll": "how'll",
    "hows": "how's",
    "Id've": "I'd've",
    "I'dve": "I'd've",
    "Im": "I'm",
    "Ive": "I've",
    "isnt": "isn't",
    "itd": "it'd",
    "itd've": "it'd've",
    "it'dve": "it'd've",
    "itll": "it'll",
    "let's": "let's",
    "maam": "ma'am",
    "mightnt": "mightn't",
    "mightnt've": "mightn't've",
    "mightn'tve": "mightn't've",
    "mightve": "might've",
    "mustnt": "mustn't",
    "mustve": "must've",
    "neednt": "needn't",
    "notve": "not've",
    "oclock": "o'clock",
    "oughtnt": "oughtn't",
    "ow's'at": "'ow's'at",
    "'ows'at": "'ow's'at",
    "'ow'sat": "'ow's'at",
    "shant": "shan't",
    "shed've": "she'd've",
    "she'dve": "she'd've",
    "she's": "she's",
    "shouldve": "should've",
    "shouldnt": "shouldn't",
    "shouldnt've": "shouldn't've",
    "shouldn'tve": "shouldn't've",
    "somebody'd": "somebodyd",
    "somebodyd've": "somebody'd've",
    "somebody'dve": "somebody'd've",
    "somebodyll": "somebody'll",
    "somebodys": "somebody's",
    "someoned": "someone'd",
    "someoned've": "someone'd've",
    "someone'dve": "someone'd've",
    "someonell": "someone'll",
    "someones": "someone's",
    "somethingd": "something'd",
    "somethingd've": "something'd've",
    "something'dve": "something'd've",
    "somethingll": "something'll",
    "thats": "that's",
    "thered": "there'd",
    "thered've": "there'd've",
    "there'dve": "there'd've",
    "therere": "there're",
    "theres": "there's",
    "theyd": "they'd",
    "theyd've": "they'd've",
    "they'dve": "they'd've",
    "theyll": "they'll",
    "theyre": "they're",
    "theyve": "they've",
    "twas": "'twas",
    "wasnt": "wasn't",
    "wed've": "we'd've",
    "we'dve": "we'd've",
    "weve": "we've",
    "werent": "weren't",
    "whatll": "what'll",
    "whatre": "what're",
    "whats": "what's",
    "whatve": "what've",
    "whens": "when's",
    "whered": "where'd",
    "wheres": "where's",
    "whereve": "where've",
    "whod": "who'd",
    "whod've": "who'd've",
    "who'dve": "who'd've",
    "wholl": "who'll",
    "whos": "who's",
    "whove": "who've",
    "whyll": "why'll",
    "whyre": "why're",
    "whys": "why's",
    "wont": "won't",
    "wouldve": "would've",
    "wouldnt": "wouldn't",
    "wouldnt've": "wouldn't've",
    "wouldn'tve": "wouldn't've",
    "yall": "y'all",
    "yall'll": "y'all'll",
    "y'allll": "y'all'll",
    "yall'd've": "y'all'd've",
    "y'alld've": "y'all'd've",
    "y'all'dve": "y'all'd've",
    "youd": "you'd",
    "youd've": "you'd've",
    "you'dve": "you'd've",
    "youll": "you'll",
    "youre": "you're",
    "youve": "you've",
}


def clean_whitespace(text: str) -> str:
    return str(text or "").replace("\n", " ").replace("\t", " ").strip()


def process_punctuation(text: str) -> str:
    """Match the punctuation handling in the reference VQA evaluator."""
    original = text
    output = text
    for punctuation in PUNCTUATION:
        if (
            punctuation + " " in original
            or " " + punctuation in original
            or COMMA_STRIP.search(original) is not None
        ):
            output = output.replace(punctuation, "")
        else:
            output = output.replace(punctuation, " ")
    return PERIOD_STRIP.sub("", output)


def process_digit_article(text: str) -> str:
    words = text.lower().split()
    processed = []
    for word in words:
        word = MANUAL_MAP.get(word, word)
        if word not in ARTICLES:
            processed.append(CONTRACTIONS.get(word, word))
    return " ".join(processed)


def normalize_vqa(text: str) -> str:
    return process_digit_article(process_punctuation(clean_whitespace(text)))


def score_answer(prediction: str, reference_answers: list[str]) -> float:
    """Return the official VQA-style leave-one-annotator-out score (0..1)."""
    if len(reference_answers) != 10:
        raise ValueError(
            f"Expected exactly 10 reference answers, got {len(reference_answers)}"
        )

    references = [clean_whitespace(answer) for answer in reference_answers]
    prediction = clean_whitespace(prediction)

    # The reference evaluator normalizes only when the ten references differ.
    if len(set(references)) > 1:
        references = [normalize_vqa(answer) for answer in references]
        prediction = normalize_vqa(prediction)

    per_annotator_scores = []
    for excluded_index in range(len(references)):
        other_answers = [
            answer
            for index, answer in enumerate(references)
            if index != excluded_index
        ]
        matches = sum(answer == prediction for answer in other_answers)
        per_annotator_scores.append(min(1.0, matches / 3.0))

    return sum(per_annotator_scores) / len(per_annotator_scores)


def simple_exact_match(prediction: str, reference_answers: list[str]) -> int:
    """Preserve the project's earlier lowercase/whitespace Exact Match."""
    normalize = lambda value: " ".join(clean_whitespace(value).lower().split())
    predicted = normalize(prediction)
    return int(any(predicted == normalize(answer) for answer in reference_answers))


def parse_references(raw: str, row_number: int) -> list[str]:
    try:
        answers = json.loads(raw)
    except json.JSONDecodeError as error:
        raise ValueError(
            f"Row {row_number}: reference_answers is not valid JSON"
        ) from error
    if not isinstance(answers, list) or len(answers) != 10:
        raise ValueError(
            f"Row {row_number}: expected a JSON array of exactly 10 answers"
        )
    return [str(answer) for answer in answers]


def model_status_ok(value: str) -> bool:
    return str(value or "").strip().lower() in {"ok", "success"}


def evaluate_rows(rows: list[dict[str, str]]) -> tuple[dict, list[dict]]:
    scored_rows = []
    for row_number, row in enumerate(rows, start=2):
        references = parse_references(row.get("reference_answers", ""), row_number)
        try:
            answerable = int(row["answerable"])
        except (KeyError, TypeError, ValueError) as error:
            raise ValueError(f"Row {row_number}: answerable must be 0 or 1") from error
        if answerable not in (0, 1):
            raise ValueError(f"Row {row_number}: answerable must be 0 or 1")

        item = {
            "image": row.get("image", ""),
            "answerable": answerable,
        }
        for model in ("blip", "qwen"):
            prediction = row.get(f"{model}_answer", "")
            ok = model_status_ok(row.get(f"{model}_status", ""))
            item[f"{model}_status_ok"] = ok
            item[f"{model}_exact_match"] = (
                simple_exact_match(prediction, references) if ok else 0
            )
            item[f"{model}_vizwiz_score"] = (
                score_answer(prediction, references) if ok else 0.0
            )
        scored_rows.append(item)

    if not scored_rows:
        raise ValueError("No prediction rows were found")

    summary = {
        "sample_size": len(scored_rows),
        "metric": "VQA leave-one-out consensus accuracy",
        "metric_range": "0..1 per item; reported as percentage",
        "note": (
            "Offline calculation on this 100-item validation sample; not an "
            "EvalAI server result, full-validation score, or semantic human review. "
            "Failed/empty model calls remain in the denominator with score zero."
        ),
    }
    for model in ("blip", "qwen"):
        summary[model] = {}
        for group_name, selected in (
            ("overall", scored_rows),
            ("answerable", [item for item in scored_rows if item["answerable"] == 1]),
            ("unanswerable", [item for item in scored_rows if item["answerable"] == 0]),
        ):
            count = len(selected)
            if not count:
                continue
            exact_matches = sum(item[f"{model}_exact_match"] for item in selected)
            consensus = mean(item[f"{model}_vizwiz_score"] for item in selected)
            summary[model][group_name] = {
                "items": count,
                "exact_matches": exact_matches,
                "exact_match_percent": round(100 * exact_matches / count, 2),
                "vizwiz_consensus_accuracy_percent": round(100 * consensus, 2),
            }
    return summary, scored_rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--summary-output", type=Path, default=DEFAULT_SUMMARY)
    parser.add_argument("--per-item-output", type=Path, default=DEFAULT_PER_ITEM)
    args = parser.parse_args()

    if not args.input.is_file():
        raise FileNotFoundError(f"Comparison CSV not found: {args.input}")

    with args.input.open("r", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))

    summary, scored_rows = evaluate_rows(rows)
    args.summary_output.parent.mkdir(parents=True, exist_ok=True)
    args.per_item_output.parent.mkdir(parents=True, exist_ok=True)
    args.summary_output.write_text(
        json.dumps(summary, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    with args.per_item_output.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(scored_rows[0].keys()))
        writer.writeheader()
        writer.writerows(scored_rows)

    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print(f"Saved summary: {args.summary_output}")
    print(f"Saved per-item scores: {args.per_item_output}")


if __name__ == "__main__":
    main()
