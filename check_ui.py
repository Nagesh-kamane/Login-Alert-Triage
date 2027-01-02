"""Run the browser tests against the built, offline HTML from the project root."""

import json
import shutil
from datetime import timedelta
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from login_triage.triage import analyze, read_events


def export(page):
    with page.expect_download() as download:
        page.click("#export")
    return json.loads(download.value.path().read_text(encoding="utf8"))


def compare(page, source):
    for limit in [2, 3, 4, 5]:
        for minutes in [2, 3, 5, 10]:
            page.select_option("#minutes", str(minutes))
            page.select_option("#failures", str(limit))
            expected = analyze(read_events(source), limit, timedelta(minutes=minutes))
            expected["rule"] = dict(failures=limit, minutes=minutes)
            assert page.evaluate("buildReport()") == expected, (source.name, limit, minutes)
            if limit == 3 and minutes == 5:
                assert export(page) == expected
    page.click("#reset")
    print(source.name, "matched Python on all 16 rules")


def upload(page, text):
    page.click("#import")
    page.set_input_files("#file", {
        "name": "example.csv",
        "mimeType": "text/csv",
        "buffer": text.encode("utf8"),
    })
    page.click("#load")


def imports(page):
    for bad in [
        "time,user,result,user\n",
        "time,user,result\n2026-02-30T10:00:00Z,sam,success",
        "time,user,result\n2026-02-01T10:00:00,sam,success",
        "time,user,result\n2026-02-01T10:00:00Z,sam,unknown",
        'time,user,result\n"unclosed',
        "time,user,result\n",
    ]:
        upload(page, bad)
        page.wait_for_selector("#error:not(:empty)")
        page.click("#upload [data-close]")
        assert page.locator(".alert").count() == 3

    # Two cases for the same account, tied timestamps, offsets and quoted fields.
    sample = '''time,user,result,extra
2026-05-02T01:20:00Z,"test, ""A""",success,
2026-05-02T01:01:00Z,"test, ""A""",failure,"line
two"
2026-05-02T06:30:00+05:30,"test, ""A""",failure,
2026-05-02T01:05:00Z,"test, ""A""",failure,
2026-05-02T01:18:00.123Z,"test, ""A""",failure,
2026-05-02T01:18:00.123Z,"test, ""A""",failure,
2026-05-02T01:19:00Z,"test, ""A""",failure,
2026-05-02T01:20:00Z,<img src=x>,failure,
'''
    upload(page, sample)
    page.wait_for_selector("#demo")
    assert not page.locator("img").count()
    with TemporaryDirectory() as temp:
        path = Path(temp) / "custom.csv"
        path.write_text(sample, encoding="utf8")
        compare(page, path)

    assert page.locator(".alert").count() == 2
    assert "01:20:00" in page.inner_text("#detail")
    page.fill("#note", "Confirm MFA")
    page.check("#done")
    page.locator(".alert").last.click()
    assert "01:05:00" in page.inner_text("#detail")
    assert "01:20:00" not in page.inner_text("#detail")
    assert not page.is_checked("#done") and not page.input_value("#note")
    page.select_option("#filter", "done")
    page.locator(".alert").click()
    assert page.input_value("#note") == "Confirm MFA"
    page.select_option("#failures", "5")
    assert not page.locator(".alert").count()
    page.click("#reset")
    assert page.is_checked("#done")
    review, = export(page)["reviews"]
    assert review["reviewed"] and review["note"] == "Confirm MFA"
    page.once("dialog", lambda d: d.accept())
    page.click("#demo")
    assert "reviews" not in export(page)


def check():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(viewport={"width": 1380, "height": 900})
        errors = []
        requests = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("console", lambda msg: print(msg.text) if msg.type == "error" else None)
        page.on("request", lambda req: requests.append(req.url) if req.url.startswith("http") else None)
        page.set_default_timeout(6000)
        page.goto(Path("index.html").resolve().as_uri())
        page.wait_for_selector("#note")
        page.evaluate("document.fonts.ready")
        assert page.evaluate("[...document.fonts].filter(f=>f.status==='loaded').length") == 4
        page.screenshot(path="preview.png", full_page=True)
        for width in [320, 375, 390, 640, 768, 851, 991, 1200, 1440]:
            page.set_viewport_size(dict(width=width, height=844))
            if width == 390:
                page.evaluate("window.scrollTo(0,0)")
                page.screenshot(path="mobile.png", full_page=True)
            for tab in ["#log", "#overview"]:
                page.click(tab)
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (width, tab)
        compare(page, Path("login_triage/events.csv"))
        page.locator(".alert").last.click()
        assert "demo-c" in page.inner_text("#detail")
        page.click("#history")
        assert page.locator(".record").count() == 3
        page.fill("#search", "")
        page.click("#next")
        assert page.locator(".record").count() == 6
        page.select_option("#result", "success")
        assert page.locator(".record").count() == 5
        page.locator(".record").first.click()
        assert "demo-b" in page.inner_text("#detail")
        imports(page)
        assert not requests, requests
        assert not errors, errors
        browser.close()
        print("Offline browser checks passed.")


if __name__ == "__main__":
    check()
