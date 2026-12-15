#!/usr/bin/env python3
"""Run Stage14 browser tests in headless Chrome/Edge and save JSON results.

Serves the REPO ROOT over a temporary local HTTP server (so /experiments/... absolute
paths and the Rapier ESM/WASM load), then dumps the DOM after a virtual-time budget and
extracts the JSON written by tests/browser/browser_tests.js.

This is a QA harness, NOT an official HyperFrames render.
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

HERE = os.path.dirname(os.path.abspath(__file__))
EXP = os.path.dirname(HERE)
REPO_ROOT = os.path.abspath(os.path.join(EXP, "..", ".."))
URL_PATH = "/experiments/MechanicalPhysicsInteraction01/tests/browser/physics_browser.html"
OUT_JSON = os.path.join(EXP, "tests", "browser_test_results.json")
OUT_LOG = os.path.join(EXP, "logs", "browser_tests.log")

CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def find_browser():
    for p in CANDIDATES:
        if p and os.path.exists(p):
            return p
    for name in ("chrome", "msedge", "chromium"):
        p = shutil.which(name)
        if p:
            return p
    return None


def serve(port_holder):
    handler = functools.partial(SimpleHTTPRequestHandler, directory=REPO_ROOT)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port_holder.append(srv.server_address[1])
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv


def main():
    browser = find_browser()
    os.makedirs(os.path.dirname(OUT_LOG), exist_ok=True)
    if not browser:
        msg = "No Chrome/Edge executable found."
        open(OUT_LOG, "w", encoding="utf-8").write(msg + "\n")
        print(msg)
        return 2

    port_holder = []
    srv = serve(port_holder)
    port = port_holder[0]
    url = f"http://127.0.0.1:{port}{URL_PATH}"
    profile = os.path.join(EXP, "logs", ".chrome-profile")
    cmd = [
        browser,
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--no-first-run",
        "--user-data-dir=" + profile,
        "--virtual-time-budget=20000",
        "--dump-dom",
        url,
    ]
    try:
        proc = subprocess.run(cmd, capture_output=True, timeout=120)
        dom = proc.stdout.decode("utf-8", errors="replace")
        err = proc.stderr.decode("utf-8", errors="replace")
    except subprocess.TimeoutExpired:
        dom, err = "", "chrome timed out after 120s"
    finally:
        srv.shutdown()

    m = re.search(r'<pre id="result">([\s\S]*?)</pre>', dom)
    if not m:
        log = ["BROWSER RUN FAILED: result node not found", "STDERR tail:", err[-3000:], "DOM tail:", dom[-2000:]]
        open(OUT_LOG, "w", encoding="utf-8").write("\n".join(log))
        print("\n".join(log)[:3000])
        return 1

    raw = html.unescape(m.group(1)).strip()
    try:
        data = json.loads(raw)
    except Exception as e:
        open(OUT_LOG, "w", encoding="utf-8").write("JSON parse error: %s\n%s" % (e, raw[:4000]))
        print("JSON parse error", e)
        return 1

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    lines = [
        f"Stage14 browser tests: {data.get('passed')}/{data.get('total')} passed, {data.get('failed')} failed",
        data.get("userAgent", ""),
    ]
    for r in data.get("results", []):
        if not r["ok"]:
            lines.append(f"FAIL [{r['group']}] {r['name']}: {r.get('error')}")
    open(OUT_LOG, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print("\n".join(lines))
    return 0 if data.get("failed") == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
