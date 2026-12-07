import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
process.env.JOB_GTM_WORKSPACE = resolve(here, "fixture-workspace");
process.env.S = resolve(here, "fixture-workspace", "scratch");
const { WORKSPACE, loadProfile, resumePath } = await import("../automation/lib/workspace.mjs");

test("workspace comes from JOB_GTM_WORKSPACE", () => {
  assert.equal(WORKSPACE, resolve(here, "fixture-workspace"));
});

test("profile loads and resume resolves inside the workspace", () => {
  const p = loadProfile();
  assert.equal(p.firstName, "Alex");
  assert.equal(resumePath(), resolve(WORKSPACE, "artifacts/resumes/alex-example-resume.pdf"));
  assert.equal(resumePath("/tmp/other.pdf"), "/tmp/other.pdf");
});
