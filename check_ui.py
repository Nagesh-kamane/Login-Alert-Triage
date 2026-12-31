"""Run an end-to-end test from the repository root with Playwright and Chromium."""

import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


def check():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=shutil.which("chromium"))
        p = b.new_page(viewport={"width": 1220, "height": 915})
        errors = []
        p.on("pageerror", lambda err: errors.append(str(err)))
        p.set_default_timeout(8000)
        p.set_content(Path("index.html").read_text(encoding="utf8"))
        import json

        for limit in [2, 3, 4, 5]:
            for minutes in [2, 3, 5, 10]:
                p.select_option("#minutes", str(minutes))
                p.select_option("#failures", str(limit))
                expected = json.loads(
                    subprocess.check_output(
                        [
                            sys.executable,
                            "-B",
                            "login_triage/triage.py",
                            "--failures",
                            str(limit),
                            "--minutes",
                            str(minutes),
                        ]
                    )
                )
                with p.expect_download() as dl:
                    p.click("#export")
                assert json.loads(dl.value.path().read_text()) == expected, (
                    limit,
                    minutes,
                )
        p.click("#reset")
        assert p.locator(".alert").count() == 3
        p.locator(".alert").last.click()
        assert "demo-c" in p.inner_text("#detail")
        p.set_viewport_size(dict(width=375, height=790))
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print("16 rule combinations matched")

        b.close()
        assert not errors, errors
        print("Browser checks passed.")


if __name__ == "__main__":
    check()
