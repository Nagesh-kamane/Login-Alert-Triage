# Login Alert Triage

An offline analysis tool that groups failed sign-ins by account, prioritizes sequences followed by a successful login and preserves timestamps for review. The example data contains only fictional accounts.

**Python 3.10+ · Sliding windows · CSV · JSON · unittest**

![Event timeline and alert queue with the selected account history](preview.png)

## Sample findings

The [sample log](login_triage/events.csv) contains **18 events across six accounts**. The rule produces **three alerts**, including two high-priority cases.

| Account | First alert (UTC) | Priority | Evidence |
| --- | --- | --- | --- |
| demo-a | 09:03:30 | High | Three failures followed by a success at 09:04:00 |
| demo-f | 09:19:00 | High | Three failures followed by a success at 09:20:00 |
| demo-c | 09:08:00 | Review | Three failures with exactly five minutes between the first and last |

Download the project and open [index.html](index.html) locally. Select **demo-c** and compare its timeline with **demo-a**. The [JSON report](login_triage/alerts.json) contains the evidence behind the queue.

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

The [analyzer](login_triage/triage.py) reads the bundled CSV and writes the JSON report. The last command rebuilds the offline dashboard. The [seven tests](test_triage.py) cover event ordering, account isolation, resets, escalation, expiry, invalid results and the reference log.

## Interpretation and limits

A successful sign-in after repeated failures can be legitimate. An analyst would review additional evidence such as MFA outcomes and device history before escalating. This AI-assisted practice project takes no account actions. Its synthetic events have no confirmed incident labels, so the sample cannot establish detection accuracy.

## License

Released under the [MIT License](LICENSE).
