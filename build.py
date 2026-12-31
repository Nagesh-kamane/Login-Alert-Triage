"""Regenerate the offline dashboard from the project files."""

import json
from pathlib import Path


def read(name):
    return Path(name).read_text(encoding="utf8")


def encode(obj):
    return json.dumps(obj).replace("<", r"\u003c")


html = read("template.html")
import csv
from login_triage.triage import analyze, LIMIT, WINDOW

with open("login_triage/events.csv", newline="", encoding="utf8") as f:
    events = list(csv.DictReader(f))
events.sort(key=lambda e: e["time"])
data = dict(
    events=events,
    summary=analyze(events),
    limit=LIMIT,
    minutes=WINDOW.total_seconds() / 60,
)
html = html.replace("/*DATA*/null", encode(data))
Path("index.html").write_text(html, encoding="utf8")
