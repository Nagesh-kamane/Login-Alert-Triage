"""Offline triage of synthetic login history. No account actions are taken."""

from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
import csv
import json

WINDOW = timedelta(minutes=5)
LIMIT = 3


def parse(row):
    stamp = datetime.fromisoformat(row["time"].replace("Z", "+00:00"))
    user, result = row["user"].strip(), row["result"]
    if stamp.tzinfo is None or not user or result not in {"success", "failure"}:
        raise ValueError("Expected a time with UTC offset, user and success or failure")
    return stamp.astimezone(timezone.utc), user, result


def analyze(rows):
    events = sorted(map(parse, rows), key=lambda e: e[0])
    recent = defaultdict(deque)
    cases = []
    active = {}
    for stamp, user, result in events:
        window = recent[user]
        while window and stamp - window[0] > WINDOW:
            window.popleft()
        if len(window) < LIMIT:
            active.pop(user, None)
        if result == "failure":
            window.append(stamp)
            if len(window) >= LIMIT:
                if user not in active:
                    active[user] = dict(
                        user=user, opened=stamp.isoformat(), priority="review"
                    )
                    cases.append(active[user])
                active[user]["failure_times"] = [t.isoformat() for t in window]
        else:
            if user in active:
                case = active.pop(user)
                case.update(priority="high", successful_login=stamp.isoformat())
            window.clear()
    cases.sort(key=lambda c: (c["priority"] != "high", c["opened"]))
    return {"events": len(events), "accounts": len(recent), "alerts": cases}


if __name__ == "__main__":
    folder = Path(__file__).parent
    with (folder / "events.csv").open(encoding="utf-8", newline="") as f:
        summary = analyze(csv.DictReader(f))
    (folder / "alerts.json").write_text(
        json.dumps(summary, indent=2) + "\n", encoding="utf-8"
    )
    print(
        f"{summary['events']} events, {len(summary['alerts'])} alerts. See alerts.json"
    )
