"""Embed the synthetic fixture and regenerate the reference evidence."""

import json
from pathlib import Path
from login_triage.triage import analyze, parse, read_events, LIMIT, WINDOW

rows = list(read_events(Path("login_triage/events.csv")))
summary = analyze(rows)
events = [
    dict(time=t.isoformat(), user=u, result=r)
    for t, u, r in sorted(map(parse, rows), key=lambda row: row[0])
]
if not events:
    raise ValueError("Dashboard needs at least one event")
data = dict(events=events, limit=LIMIT, minutes=int(WINDOW.total_seconds() / 60))
summary["rule"] = dict(failures=data["limit"], minutes=data["minutes"])
Path("login_triage/alerts.json").write_text(
    json.dumps(summary, indent=2) + "\n", encoding="utf8"
)
html = Path("template.html").read_text(encoding="utf8")
for marker, source in [("/*CSS*/", "style.css"), ("/*ENGINE*/", "engine.js"), ("/*APP*/", "app.js")]:
    html = html.replace(marker, Path(source).read_text(encoding="utf8"))
html = html.replace("/*DATA*/null", json.dumps(data).replace("<", r"\u003c"))
Path("index.html").write_text(html, encoding="utf8")
