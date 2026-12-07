"""Unit tests for the official-style VizWiz consensus scorer."""
import json
import unittest

from score_vizwiz_consensus import (
    normalize_vqa,
    process_punctuation,
    evaluate_rows,
    score_answer,
)


class VizWizConsensusTests(unittest.TestCase):
    def test_ten_identical_references_score_one(self):
        self.assertEqual(score_answer("laptop", ["laptop"] * 10), 1.0)

    def test_one_matching_annotator_scores_point_three(self):
        self.assertAlmostEqual(score_answer("red", ["red"] + ["blue"] * 9), 0.3)

    def test_two_matching_annotators_score_point_six(self):
        self.assertAlmostEqual(score_answer("red", ["red"] * 2 + ["blue"] * 8), 0.6)

    def test_three_matching_annotators_use_leave_one_out_average(self):
        self.assertAlmostEqual(score_answer("yes", ["yes"] * 3 + ["no"] * 7), 0.9)

    def test_vqa_text_normalization(self):
        references = ["2 cats"] * 9 + ["two cats"]
        self.assertEqual(normalize_vqa("The two cats."), "2 cats")
        self.assertEqual(score_answer("The two cats.", references), 1.0)

    def test_decimal_period_is_preserved(self):
        self.assertEqual(process_punctuation("2.50"), "2.50")


    def test_all_match_counts_follow_leave_one_out_rule(self):
        expected = [0.0, 0.3, 0.6, 0.9, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]
        for matching in range(11):
            with self.subTest(matching=matching):
                references = ["yes"] * matching + ["no"] * (10 - matching)
                self.assertAlmostEqual(score_answer("yes", references), expected[matching])

    def test_failed_empty_call_stays_in_overall_denominator(self):
        references = json.dumps(["yes"] * 10)
        rows = [
            {
                "image": "sample-1.jpg",
                "answerable": "1",
                "reference_answers": references,
                "blip_answer": "yes",
                "blip_status": "ok",
                "qwen_answer": "yes",
                "qwen_status": "success",
            },
            {
                "image": "sample-2.jpg",
                "answerable": "1",
                "reference_answers": references,
                "blip_answer": "",
                "blip_status": "error",
                "qwen_answer": "",
                "qwen_status": "success",
            },
        ]

        summary, items = evaluate_rows(rows)

        self.assertEqual(len(items), 2)
        self.assertEqual(summary["blip"]["overall"]["items"], 2)
        self.assertEqual(summary["blip"]["overall"]["exact_matches"], 1)
        self.assertEqual(summary["blip"]["overall"]["vizwiz_consensus_accuracy_percent"], 50.0)
        self.assertEqual(summary["qwen"]["overall"]["items"], 2)
        self.assertEqual(summary["qwen"]["overall"]["exact_matches"], 1)
        self.assertEqual(summary["qwen"]["overall"]["vizwiz_consensus_accuracy_percent"], 50.0)

    def test_requires_ten_reference_answers(self):
        with self.assertRaises(ValueError):
            score_answer("yes", ["yes"])


if __name__ == "__main__":
    unittest.main()
