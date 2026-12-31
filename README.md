# Login Alert Triage

An offline analysis tool that groups failed sign-ins by account, prioritizes sequences followed by a successful login and preserves timestamps for review. The example data contains only fictional accounts.

**Python 3.10+ · Sliding windows · CSV · JSON · unittest**

[Download the project ZIP](https://github.com/Nagesh-kamane/Login-Alert-Triage/archive/refs/heads/main.zip) · Extract it and open `index.html` in your browser.

![Event timeline and alert queue with the selected account history](preview.png)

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

Omit `--output` to print JSON. The command refuses to overwrite existing files. Custom logs stay local. The browser dashboard uses the bundled demo records only.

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

The browser exports a report for each of the 16 threshold combinations and compares it with the Python analyzer. The check also verifies reset and account selection.

Run these commands in a virtual environment with Python 3.10+ from the repository root. Playwright is only required for this browser test.

```sh
python -m pip install playwright
python -m playwright install chromium
python check_ui.py
```

## License

Released under the [MIT License](LICENSE).
