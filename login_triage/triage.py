"""Analyze a local login CSV and produce a JSON review queue."""

import argparse
import csv
import json
import sys
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path

WINDOW = timedelta(minutes=5)
LIMIT = 3


def parse(row):
    try:
        stamp = datetime.fromisoformat(row["time"].replace("Z", "+00:00"))
        user, result = row["user"].strip(), row["result"]
        if stamp.tzinfo is None or not user or result not in ("success", "failure"):
            raise ValueError()
        return stamp.astimezone(timezone.utc), user, result
    except (AttributeError, TypeError, ValueError, KeyError, OverflowError) as exc:
        raise ValueError(
            "Expected a timestamp with UTC offset, user and success or failure"
        ) from exc


def analyze(rows, limit=LIMIT, window=WINDOW):
    if type(limit) is not int or limit < 1 or window <= timedelta(0):
        raise ValueError("Use a positive failure count and time window")
    events = []
    for number, row in enumerate(rows, 2):
        try:
            events.append(parse(row))
        except ValueError as error:
            raise ValueError(f"Record {number}: {error}") from error
    events.sort(key=lambda e: e[0])
    recent = defaultdict(deque)
    cases = []
    active = {}
    for stamp, user, result in events:
        queue = recent[user]
        while queue and stamp - queue[0] > window:
            queue.popleft()
        if len(queue) < limit:
            active.pop(user, None)
        if result == "failure":
            queue.append(stamp)
            if len(queue) == limit:
                case = dict(
                    user=user,
                    opened=stamp.isoformat(),
                    priority="review",
                    failure_times=[t.isoformat() for t in queue],
                )
                active[user] = case
                cases.append(case)
            elif len(queue) > limit:
                active[user]["failure_times"].append(stamp.isoformat())
        else:
            if user in active:
                active.pop(user).update(
                    priority="high", successful_login=stamp.isoformat()
                )
            queue.clear()
    cases.sort(key=lambda c: (c["priority"] != "high", c["opened"]))
    return dict(events=len(events), accounts=len(recent), alerts=cases)


def read_events(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f, strict=True)
        fields = reader.fieldnames or []
        if not {"time", "user", "result"}.issubset(fields) or len(fields) != len(
            set(fields)
        ):
            raise ValueError("Expected unique headers including time, user, result")
        for row in reader:
            if None in row or None in row.values():
                raise ValueError(f"Incorrect field count at line {reader.line_num}")
            yield row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "csv", type=Path, nargs="?", default=Path(__file__).with_name("events.csv")
    )
    parser.add_argument("--failures", type=int, default=3)
    parser.add_argument("--minutes", type=int, default=5)
    parser.add_argument(
        "-o", "--output", type=Path, help="Write a new JSON file instead of stdout"
    )
    args = parser.parse_args()
    try:
        summary = analyze(
            read_events(args.csv), args.failures, timedelta(minutes=args.minutes)
        )
        summary["rule"] = {"failures": args.failures, "minutes": args.minutes}
        report = json.dumps(summary, indent=2) + "\n"
        if args.output:
            with args.output.open("x", encoding="utf8") as f:
                f.write(report)
        else:
            sys.stdout.write(report)
    except (ValueError, OverflowError, OSError, csv.Error) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
