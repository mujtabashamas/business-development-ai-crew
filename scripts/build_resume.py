#!/usr/bin/env python3
"""Usage: build_resume.py <variant>. Builds with-phone and no-phone PDFs. Set CHROME to override."""
import json, os, pathlib, re, shutil, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from _workspace import WORKSPACE
root = WORKSPACE / "resume"
name = sys.argv[1] if len(sys.argv) > 1 else "general"
focus = json.loads((root / "variants.json").read_text())[name]
html = (root / "resume-template.html").read_text().replace("{{FOCUS}}", focus)
mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
chrome = os.environ.get("CHROME") or (mac if os.path.exists(mac) else shutil.which("google-chrome") or shutil.which("chromium"))
if not chrome:
    sys.exit("Chrome not found; set CHROME=/path/to/chrome")
# remove only the phone element, never the whole contact line
no_phone = re.sub(r'<span data-field="phone">.*?</span>', "", html)
for label, body in (("with-phone", html), ("no-phone", no_phone)):
    out = root / "out" / name / label
    out.mkdir(parents=True, exist_ok=True)
    src = out / "resume.html"
    src.write_text(body)
    pdf = out / "Resume.pdf"
    subprocess.run([chrome, "--headless", "--disable-gpu", "--no-pdf-header-footer",
                    f"--print-to-pdf={pdf}", src.as_uri()], check=True, capture_output=True)
    print(pdf)
