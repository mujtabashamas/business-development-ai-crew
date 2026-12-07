#!/usr/bin/env python3
import csv, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from _workspace import WORKSPACE
rows = list(csv.DictReader(open(WORKSPACE / "tracking/applications.csv")))
errors, ids, urls = [], set(), set()
OK = {"found", "discovered", "review", "packet_ready", "approved", "submitted", "needs_manual_submission", "blocked", "rejected", "skipped", "interview", "offer"}
for n, r in enumerate(rows, 2):
    if r["job_id"] in ids: errors.append(f"line {n}: duplicate job_id")
    ids.add(r["job_id"])
    u = r["canonical_url"]
    if not u.startswith("https://"): errors.append(f"line {n}: canonical_url must be https")
    if u in urls: errors.append(f"line {n}: duplicate canonical_url")
    urls.add(u)
    if r["status"] not in OK: errors.append(f"line {n}: unknown status {r['status']}")
    if r["status"] == "submitted" and not (r["applied_at"] and r["resume_version"]):
        errors.append(f"line {n}: submitted needs applied_at and resume_version")
print("\n".join(errors) or f"PASS ({len(rows)} rows)")
sys.exit(1 if errors else 0)
