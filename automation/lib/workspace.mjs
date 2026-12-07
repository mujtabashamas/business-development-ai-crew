// Resolves the private workspace and the candidate profile.
// Workspace: $JOB_GTM_WORKSPACE, or <repo>/workspace. Nothing personal lives in this repository.
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const WORKSPACE = resolve(process.env.JOB_GTM_WORKSPACE || resolve(REPO, "workspace"));

export const ws = (...parts) => resolve(WORKSPACE, ...parts);

let cached;
export function loadProfile() {
  if (cached) return cached;
  const path = ws("profile.json");
  if (!existsSync(path)) {
    throw new Error(`No profile at ${path}. Run: python3 scripts/init_workspace.py`);
  }
  cached = JSON.parse(readFileSync(path, "utf8"));
  return cached;
}

// Absolute path of the resume to upload. A plan may override it.
export function resumePath(override) {
  const p = override || loadProfile().resume;
  if (!p) throw new Error("profile.json has no resume path");
  return isAbsolute(p) ? p : ws(p);
}

export function runDir(slug, date = process.env.RUN_DATE || new Date().toISOString().slice(0, 10)) {
  const dir = ws("runs", date, slug);
  mkdirSync(dir, { recursive: true });
  return dir;
}

// Scratch folder for discovery output and debug screenshots: $S, or <workspace>/scratch.
export const SCRATCH = (() => {
  const dir = resolve(process.env.S || resolve(WORKSPACE, "scratch"));
  mkdirSync(dir, { recursive: true });
  return dir;
})();

// Search settings: <workspace>/search.json { "keywords": [...], "linkedinGeos": [{ "name", "id" }] }.
export function loadSearch() {
  const path = ws("search.json");
  const s = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  return {
    keywords: s.keywords?.length ? s.keywords : ["Software Engineer"],
    linkedinGeos: s.linkedinGeos?.length ? s.linkedinGeos : [{ name: "Worldwide", id: "92000000" }],
  };
}
