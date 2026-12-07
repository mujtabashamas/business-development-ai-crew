#!/usr/bin/env python3
"""Create the private workspace from templates/workspace. Never overwrites existing files.

Usage: python3 scripts/init_workspace.py [--workspace PATH]
Default path: $JOB_GTM_WORKSPACE, else ./workspace (git-ignored).
"""
import argparse, pathlib, shutil, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from _workspace import REPO, WORKSPACE

ap = argparse.ArgumentParser()
ap.add_argument("--workspace", default=str(WORKSPACE))
dest = pathlib.Path(ap.parse_args().workspace).resolve()
src = REPO / "templates" / "workspace"
created = 0
for f in sorted(src.rglob("*")):
    if f.is_dir():
        continue
    rel = f.relative_to(src)
    name = rel.name.replace(".template.md", ".md").replace(".example.json", ".json").replace(".example.yaml", ".yaml")
    target = dest / rel.parent / name
    if target.exists():
        continue
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(f, target)
    created += 1
    print("created", target.relative_to(dest))
print(f"{created} new files in {dest}")
print("Next: fill every [BRACKETED] value, starting with profile.json and context/application-facts.md.")
