"""Unit tests for the official-style VizWiz consensus scorer."""
import unittest

from score_vizwiz_consensus import (
    normalize_vqa,
    process_punctuation,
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

    def test_requires_ten_reference_answers(self):
        with self.assertRaises(ValueError):
            score_answer("yes", ["yes"])


if __name__ == "__main__":
    unittest.main()
