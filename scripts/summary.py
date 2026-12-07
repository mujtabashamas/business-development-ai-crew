#!/usr/bin/env python3
"""Counts submitted applications by date and by method."""
import collections, csv, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from _workspace import WORKSPACE
rows = [r for r in csv.DictReader(open(WORKSPACE / "tracking/applications.csv")) if r["status"] == "submitted"]
for title, key in (("By date", "applied_at"), ("By method", "source")):
    print(title)
    for k, v in sorted(collections.Counter(r[key] for r in rows).items()):
        print(f"  {k or '-'}: {v}")
print("Total:", len(rows))
