#!/usr/bin/env python3
"""
Audit differences between original and Week 12 answer-count rules.

Usage:
  python week12/audit_answer_counts.py
  python week12/audit_answer_counts.py --input data/train.json

This script only reads local VizWiz annotations; it does not alter
training data, prepared outputs, or the fixed 100-case evaluation sample.
"""
import argparse
import json
from pathlib import Path

EXPECTED = 10


def original_count(answers):
    """src/data_preparation.py: counts all answer dictionaries, including blank texts."""
    if not isinstance(answers, list):
        return 0
    return sum(isinstance(a, dict) for a in answers)


def week12_count(answers):
    """week12/data_preparation.py: removes empty/whitespace-only answer texts."""
    if not isinstance(answers, list):
        return 0
    return sum(
        bool(str(a.get("answer") or "").strip())
        for a in answers
        if isinstance(a, dict)
    )


def run(path):
    with path.open(encoding="utf-8") as handle:
        records = json.load(handle)
    if not isinstance(records, list):
        raise ValueError("Expected a JSON array of VizWiz annotation records.")

    disagreements = []
    old_unexpected = []
    week12_unexpected = []

    for index, record in enumerate(records):
        if not isinstance(record, dict):
            raise ValueError(f"Item {index} is not a JSON object.")
        answers = record.get("answers")
        old_n = original_count(answers)
        week_n = week12_count(answers)
        if old_n != week_n:
            disagreements.append((index, record.get("image"), old_n, week_n))
        if old_n > 0 and old_n != EXPECTED:
            old_unexpected.append(index)
        if week_n > 0 and week_n != EXPECTED:
            week12_unexpected.append(index)

    print(f"Total input records: {len(records)}")
    print(f"Original script: unexpected counts = {len(old_unexpected)}")
    print(f"Week 12 script: unexpected counts = {len(week12_unexpected)}")
    print(f"Rows where counting rules differ = {len(disagreements)}")
    print("\nAffected rows (index, image filename, original count, Week12 count):")
    for row in disagreements:
        print(*row, sep=" | ")
    print(
        "\nNote: these are raw input counts. The full preparation pipeline also "
        "applies cleaning/deduplication before reporting its integrity totals."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("data/train.json"),
        help="Path to local VizWiz training annotations (default data/train.json)",
    )
    args = parser.parse_args()
    run(args.input)
