#!/usr/bin/env node
import { WORKSPACE } from "./lib/workspace.mjs";

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { recordsFromCsv } from "./lib/csv.mjs";

const workspace = WORKSPACE;
const errors = [];
const warnings = [];
const requiredFiles = [
  "AGENTS.md",
  "context/candidate-profile.md",
  "context/proof-and-links.md",
  "strategy/targeting.md",
  "strategy/daily-search-playbook.md",
  "strategy/resume-lanes.md",
  "tracking/applications.csv",
  "artifacts/resumes/manifest.json"
];

for (const relativePath of requiredFiles) {
  if (!existsSync(join(workspace, relativePath))) errors.push(`Missing required file: ${relativePath}`);
}

const manifestPath = join(workspace, "artifacts/resumes/manifest.json");
let manifest;
if (existsSync(manifestPath)) {
  manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const canonical = manifest.resumes?.find((resume) => resume.file === manifest.canonicalResume);
  if (!canonical) {
    errors.push("Resume manifest canonicalResume does not match a registered resume");
  } else {
    const resumePath = join(dirname(manifestPath), canonical.file);
    if (!existsSync(resumePath)) {
      errors.push(`Canonical resume is missing: ${canonical.file}`);
    } else {
      const digest = createHash("sha256").update(readFileSync(resumePath)).digest("hex");
      if (digest !== canonical.sha256) errors.push(`Canonical resume checksum mismatch: ${canonical.file}`);
      if (statSync(resumePath).size < 10_000) warnings.push(`Canonical resume is unexpectedly small: ${canonical.file}`);
    }
  }
}

let applications = [];
const trackerPath = join(workspace, "tracking/applications.csv");
if (existsSync(trackerPath)) {
  applications = recordsFromCsv(readFileSync(trackerPath, "utf8"));
  const allowedStatuses = new Set(["discovered", "review", "packet_ready", "approved", "submitted", "needs_manual_submission", "blocked", "rejected", "interview", "offer"]);
  const ids = new Set();
  const urls = new Set();
  for (const application of applications) {
    if (!application.job_id) errors.push("Tracker row is missing job_id");
    if (ids.has(application.job_id)) errors.push(`Duplicate tracker job_id: ${application.job_id}`);
    ids.add(application.job_id);
    if (!allowedStatuses.has(application.status)) errors.push(`Unsupported status for ${application.job_id}: ${application.status}`);
    if (!/^https:\/\//.test(application.canonical_url)) errors.push(`Non-HTTPS canonical URL for ${application.job_id}`);
    if (urls.has(application.canonical_url)) errors.push(`Duplicate canonical URL: ${application.canonical_url}`);
    urls.add(application.canonical_url);
    if (application.status === "submitted" && (!application.applied_at || !application.resume_version || !application.cover_note_version)) {
      errors.push(`Submitted row lacks applied_at or exact artifact versions: ${application.job_id}`);
    }
  }
}

const formPlans = [];
const runsRoot = join(workspace, "runs");
if (existsSync(runsRoot)) {
  for (const runName of readdirSync(runsRoot)) {
    const formPlanDirectory = join(runsRoot, runName, "form-plans");
    if (!existsSync(formPlanDirectory)) continue;
    for (const filename of readdirSync(formPlanDirectory).filter((name) => name.endsWith(".json"))) {
      const path = join(formPlanDirectory, filename);
      const plan = JSON.parse(readFileSync(path, "utf8"));
      formPlans.push({ path, plan });
    }
  }
}

const trackerIds = new Set(applications.map((application) => application.job_id));
for (const { path, plan } of formPlans) {
  const label = path.slice(workspace.length + 1);
  for (const key of ["jobId", "packetVersion", "url", "resume", "screenshot", "fields"]) {
    if (plan[key] === undefined || plan[key] === null) errors.push(`${label} is missing ${key}`);
  }
  if (plan.url && !/^https:\/\//.test(plan.url)) errors.push(`${label} has a non-HTTPS URL`);
  if (plan.jobId && !trackerIds.has(plan.jobId)) warnings.push(`${label} jobId is absent from the tracker`);
  if (plan.resume) {
    const resumePath = resolve(dirname(path), plan.resume);
    if (!existsSync(resumePath)) errors.push(`${label} references a missing resume`);
    if (manifest?.canonicalResume && !resumePath.endsWith(manifest.canonicalResume)) warnings.push(`${label} does not reference the canonical resume`);
  }
  if (plan.allowSubmit && plan.approvedPacketVersion !== plan.packetVersion) {
    errors.push(`${label} allows submission without an exact approved packet version`);
  }
  const serialized = JSON.stringify(plan).toLowerCase();
  for (const forbidden of ["password", "sessiontoken", "api_key", "apikey", "securitycode", "security_code", "cookie"]) {
    if (serialized.includes(`\"${forbidden}\"`)) errors.push(`${label} appears to contain a forbidden secret field: ${forbidden}`);
  }
}

const result = {
  ok: errors.length === 0,
  applications: applications.length,
  formPlans: formPlans.length,
  canonicalResume: manifest?.canonicalResume || null,
  errors,
  warnings
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(result.ok ? "Workspace validation: PASS" : "Workspace validation: FAIL");
  console.log(`Applications: ${result.applications}`);
  console.log(`Form plans: ${result.formPlans}`);
  console.log(`Canonical resume: ${result.canonicalResume || "missing"}`);
  for (const warning of warnings) console.log(`WARNING: ${warning}`);
  for (const error of errors) console.error(`ERROR: ${error}`);
}

process.exitCode = result.ok ? 0 : 1;
