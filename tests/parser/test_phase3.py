import pathlib
import sys
import unittest

SERVER = pathlib.Path(__file__).resolve().parents[2] / "server"
sys.path.insert(0, str(SERVER))

from phase3_pipeline import analyze  # noqa: E402


EXAMPLES = pathlib.Path(__file__).resolve().parent


class Phase3PipelineTests(unittest.TestCase):
    def test_complete_example_runs_all_phases_and_generates_valid_python(self):
        source = (EXAMPLES / "t1_grades_ok.sift").read_text(encoding="utf-8")
        result = analyze(source)

        self.assertEqual(result["status"], "ok")
        self.assertEqual(result["phase"], "complete")
        self.assertTrue(result["semantic"]["symbols"])
        self.assertIn('students["score"] >= 60', result["python"])
        self.assertIn("else:", result["python"])
        compile(result["python"], "<generated-sift>", "exec")

    def test_nested_program_generates_nested_branches_and_assignments(self):
        source = (EXAMPLES / "t3_nested_ok.sift").read_text(encoding="utf-8")
        result = analyze(source)

        self.assertEqual(result["status"], "ok")
        self.assertIn("if (total > 0):", result["python"])
        self.assertIn("if (total > 1000):", result["python"])
        self.assertIn("total = (total + 1)", result["python"])
        compile(result["python"], "<generated-sift>", "exec")

    def test_semantic_errors_stop_code_generation(self):
        source = """analysis Bad
let amount = 1
amount = "text"
end"""
        result = analyze(source)

        self.assertEqual(result["phase"], "semantic")
        self.assertEqual(result["status"], "semantic_error")
        self.assertIsNone(result["python"])
        self.assertIn("Type mismatch", result["semantic"]["errors"][0]["message"])

    def test_keep_reports_unknown_column(self):
        source = """analysis Bad
load data from "data.csv" with (amount number)
keep data where missing > 1
end"""
        result = analyze(source)

        self.assertEqual(result["status"], "semantic_error")
        self.assertIn("Column 'missing' does not exist", result["semantic"]["errors"][0]["message"])

    def test_parser_error_prevents_semantic_analysis_and_generation(self):
        source = (EXAMPLES / "t5_missing_then_error.sift").read_text(encoding="utf-8")
        result = analyze(source)

        self.assertEqual(result["phase"], "parser")
        self.assertEqual(result["status"], "syntax_error")
        self.assertIsNone(result["semantic"])
        self.assertIsNone(result["python"])


if __name__ == "__main__":
    unittest.main()
