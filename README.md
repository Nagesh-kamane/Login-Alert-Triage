# Login Alert Triage

[![Triage checks](https://github.com/Nagesh-kamane/Login-Alert-Triage/actions/workflows/triage.yml/badge.svg?branch=main)](https://github.com/Nagesh-kamane/Login-Alert-Triage/actions/workflows/triage.yml)

An offline analysis tool that groups failed sign-ins by account, prioritizes sequences followed by a successful login and preserves timestamps for review. The example data contains only fictional accounts.

**Python 3.10+ · JavaScript · Sliding windows · Playwright · CSV · JSON**

[Download the project ZIP](https://github.com/Nagesh-kamane/Login-Alert-Triage/archive/refs/heads/main.zip) · Extract it and open `index.html` in your browser.

![Event timeline and alert queue with the selected account history](preview.png)

[Mobile preview](mobile.png) · [Demo CSV](login_triage/events.csv) · [Reference report](login_triage/alerts.json)

## Try a review in one minute

1. Open `index.html` in the extracted folder. Keep `fonts/` beside it. No server or account is required.
2. Select **demo-a** in the alert queue. Check the three failed logins and the successful login that followed. Use **View account log** to inspect the full history.
3. Select **Overview**, add a note and mark the alert **Reviewed**. Filter the queue to **Unreviewed** to see what still needs attention.
4. Select **Export JSON**. The report includes the current rule and all matching alerts, regardless of filters. When present, the `reviews` array preserves notes and decisions across rule settings, with the opening event numbered from one in the sorted log.

The charts show counts in 12 equal time intervals. Each account contributes to the interval of its first appearance. Each alert contributes to the interval when it opened. On dense timelines, use the searchable **Event log** to inspect exact times and overlapping events.

## Sample findings

The [sample log](login_triage/events.csv) contains **18 events across six accounts**. The rule produces **three alerts**, including two high-priority cases.

| Account | First alert (UTC) | Priority | Evidence |
| --- | --- | --- | --- |
| demo-a | 09:03:30 | High | Three failures followed by a success at 09:04:00 |
| demo-f | 09:19:00 | High | Three failures followed by a success at 09:20:00 |
| demo-c | 09:08:00 | Review | Three failures with exactly five minutes between the first and last |

Download the project and open [index.html](index.html) locally. Select **demo-c** and compare its timeline with **demo-a**. The [JSON report](login_triage/alerts.json) contains the evidence behind the queue.

## Compare alert thresholds

In the dashboard, change the window from five to three minutes. The sample now has one alert instead of three. Increase the threshold to four failures and no accounts qualify. Choose **Reset rule** to restore the defaults. Each JSON export includes the chosen rule and the matching evidence.

## Analyze a local CSV

Choose **Import CSV** and **Analyze file**. This reads the file in the tab and replaces the demo after validation. The dashboard makes no network requests during analysis. Review notes live in memory. Export them before reloading, closing the tab or loading another dataset. Treat exported reports as sensitive.

The browser accepts up to 2 MB, 5,000 rows of events, 500 accounts and 100 columns. Use single-line account names up to 128 characters. Supply timestamps in the form `YYYY-MM-DDTHH:MM:SSZ` or with an offset such as `+05:30`. Fractional seconds can have up to three digits. Additional columns are ignored. The Python command below can handle larger inputs and finer timestamp precision.


Use a UTF-8 file with unique headers and one result per row. Supply ISO 8601 timestamps with a UTC offset. Valid results are `failure` and `success`. Keep personal identifiers out of shared reports.

```csv
time,user,result
2026-01-12T09:00:00Z,example,failure
2026-01-12T09:01:00Z,example,failure
2026-01-12T09:02:00Z,example,success
```

Save this example as `sample.csv` and run the command below. The two failures followed by a success should produce one high-priority case.

```sh
python login_triage/triage.py sample.csv --failures 2 --minutes 3 --output review.json
```

Omit `--output` to print JSON. The command refuses to overwrite existing files. Custom logs stay local.

## How it works

1. Parse timestamps, normalize them to UTC and sort events chronologically.
2. Keep a separate queue of recent failures for each account. Remove entries older than five minutes.
3. Open a case at three failures. Additional qualifying failures update the active case.
4. Raise priority if a successful sign-in occurs while at least three failures remain in the window. A success clears the account’s failure history.

The boundary is inclusive. A failure exactly five minutes old still counts. At five minutes and one second it expires.

## Run locally

From the repository root, use Python 3.10 or later. No third-party libraries are required.

```sh
python -m unittest -v
python login_triage/triage.py
python build.py
```

The [analyzer](login_triage/triage.py) prints the reference report by default. The build command regenerates the dashboard and reference JSON. The [seven baseline tests](test_triage.py) cover event ordering, account isolation, resets, escalation, expiry, invalid results and the reference log.

[Eight more tests](test_rules.py) cover custom windows, time zone offsets, rolling cases and input validation. The browser implementation and CLI have been compared across all 16 combinations offered by the dashboard.

## Interpretation and limits

A successful sign-in after repeated failures can be legitimate. An analyst would review additional evidence such as MFA outcomes and device history before escalating. This AI-assisted practice project takes no account actions. Its synthetic events have no confirmed incident labels, so the sample cannot establish detection accuracy.

## Optional browser checks

[GitHub Actions](https://github.com/Nagesh-kamane/Login-Alert-Triage/actions/workflows/triage.yml) runs the Python tests, verifies generated files and checks Chromium. Browser tests compare the demo and a second imported dataset against the Python analyzer across all 16 rule combinations. They exercise quoted CSV fields, offsets, equal timestamps, invalid records, independent reviews for repeated alerts, downloads, offline operation and nine viewport widths.

Run these commands in a virtual environment with Python 3.10+ from the repository root. Playwright is only required for this browser test.

```sh
python -m pip install -r requirements-ui.txt
python -m playwright install chromium
python check_ui.py
```

## License

Project code is released under the [MIT License](LICENSE). The bundled typefaces are distributed under the SIL Open Font License. See the notices for [Plus Jakarta Sans](fonts/plusjakartasans-OFL.txt), [Inter](fonts/inter-OFL.txt), [Space Grotesk](fonts/spacegrotesk-OFL.txt) and [IBM Plex Mono](fonts/ibmplexmono-OFL.txt).

