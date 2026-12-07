#!/usr/bin/env node
// Append application rows from a JSON array (agent batch output) to <workspace>/tracking/applications.csv.
// Usage: node automation/append-tracker.mjs batch.json
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { basename } from "node:path";
import { ws, loadProfile } from "./lib/workspace.mjs";
const trackerPath = ws("tracking/applications.csv");
const defaultResume = basename(loadProfile().resume || "");
const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const header = readFileSync(trackerPath, "utf8").split("\n")[0].split(",");
const existing = readFileSync(trackerPath, "utf8");
const q = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const today = new Date().toISOString().slice(0, 10);
let added = 0;
const lines = [];
for (const r of rows) {
  if (existing.includes(r.url)) { console.log("skip (url already tracked)", r.url); continue; }
  const rec = {
    job_id: r.job_id, company: r.company, title: r.title, location: r.location || "Remote", work_mode: "remote",
    employment_type: r.employment_type || "full_time", compensation: r.compensation || "Not published", source: r.source || (r.easy_apply ? "LinkedIn Easy Apply" : ""),
    canonical_url: r.url, posted_at: r.posted_at || "", discovered_at: today, fit_score: r.score, status: r.status,
    resume_version: r.resume_version || defaultResume, cover_note_version: `${today}-v1`, contact_name: "", contact_url: "",
    applied_at: r.status === "submitted" ? (r.applied_at || today) : "", next_follow_up_at: r.status === "submitted" ? new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) : "",
    last_response_at: "", outcome: "", rejection_reason: r.status === "submitted" ? "" : (r.blocker || ""), notes: `${r.answers_summary || ""}${r.blocker ? " | blocker: " + r.blocker : ""} | packet ${r.packet_path || ""}`.trim(),
  };
  lines.push(header.map((h) => q(rec[h])).join(","));
  added += 1;
}
if (lines.length) writeFileSync(trackerPath, existing.replace(/\n?$/, "\n") + lines.join("\n") + "\n");
console.log(`appended ${added} rows`);
