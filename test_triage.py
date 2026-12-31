import csv
import unittest
from pathlib import Path
from login_triage.triage import analyze


def event(seconds, result="failure", user="test"):
    return dict(
        time=f"2026-01-01T00:{seconds // 60:02}:{seconds % 60:02}Z",
        user=user,
        result=result,
    )


class TriageTests(unittest.TestCase):
    def test_fixture(self):
        with Path("login_triage/events.csv").open(encoding="utf-8") as f:
            data = analyze(csv.DictReader(f))
        self.assertEqual((data["events"], data["accounts"]), (18, 6))
        self.assertEqual(
            [a["priority"] for a in data["alerts"]], ["high", "high", "review"]
        )

    def test_inclusive_window_and_sort(self):
        self.assertEqual(len(analyze([event(300), event(0), event(80)])["alerts"]), 1)
        self.assertFalse(analyze([event(301), event(0), event(80)])["alerts"])

    def test_accounts_are_separate(self):
        self.assertFalse(
            analyze([event(1), event(2), event(3, user="other")])["alerts"]
        )

    def test_reset(self):
        rows = [event(1), event(2), event(3, "success"), event(4)]
        self.assertFalse(analyze(rows)["alerts"])

    def test_group_and_escalate(self):
        rows = [event(i) for i in range(5)] + [event(6, "success")]
        alerts = analyze(rows)["alerts"]
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0]["priority"], "high")

    def test_expired(self):
        rows = [event(i) for i in range(3)] + [event(304, "success")]
        self.assertEqual(analyze(rows)["alerts"][0]["priority"], "review")

    def test_bad_result(self):
        with self.assertRaises(ValueError):
            analyze([event(0, "unknown")])


if __name__ == "__main__":
    unittest.main()
