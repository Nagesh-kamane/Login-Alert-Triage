import unittest
from datetime import timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from login_triage.triage import analyze, read_events
from test_triage import event


class Rules(unittest.TestCase):
    def test_rollover(self):
        events = [event(x) for x in [0, 50, 100, 150, 200, 250, 300, 350]]
        cases = analyze(events)["alerts"]
        self.assertEqual(len(cases), 1)
        self.assertEqual(len(cases[0]["failure_times"]), 8)

    def test_two_cases(self):
        rows = [event(x) for x in [1, 2, 400, 401]] + [event(402, "success")]
        cases = analyze(rows, 2)["alerts"]
        self.assertEqual([c["priority"] for c in cases], ["high", "review"])

    def test_window(self):
        rows = [event(0), event(60), event(61, "success")]
        self.assertEqual(
            analyze(rows, 2, timedelta(minutes=1))["alerts"][0]["priority"], "review"
        )
        self.assertEqual(
            analyze(rows, 2, timedelta(minutes=2))["alerts"][0]["priority"], "high"
        )

    def test_offsets(self):
        row = dict(time="2026-01-01T05:30:01+05:30", user="test", result="failure")
        self.assertEqual(
            analyze([row, event(0)], 2)["alerts"][0]["opened"],
            "2026-01-01T00:00:01+00:00",
        )

    def test_empty(self):
        self.assertEqual(analyze([]), dict(events=0, accounts=0, alerts=[]))

    def test_invalid_settings(self):
        with self.assertRaises(ValueError):
            analyze([], 0)
        with self.assertRaises(ValueError):
            analyze([], 3, timedelta(0))

    def test_invalid_row(self):
        with self.assertRaisesRegex(ValueError, "Record 3"):
            analyze([event(1), {}])

    def test_invalid_header(self):
        with TemporaryDirectory() as d:
            p = Path(d) / "bad.csv"
            p.write_text("time,user,result,user\n")
            with self.assertRaises(ValueError):
                list(read_events(p))
