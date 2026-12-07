"""Shared helper: where the private workspace lives."""
import os, pathlib
REPO = pathlib.Path(__file__).resolve().parent.parent
WORKSPACE = pathlib.Path(os.environ.get("JOB_GTM_WORKSPACE") or REPO / "workspace").resolve()
