#!/usr/bin/env node
import { WORKSPACE } from "./lib/workspace.mjs";

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { recordsFromCsv } from "./lib/csv.mjs";

const workspace = WORKSPACE;
const applications = recordsFromCsv(readFileSync(resolve(workspace, "tracking/applications.csv"), "utf8"));
const counts = applications.reduce((result, application) => {
  result[application.status] = (result[application.status] || 0) + 1;
  return result;
}, {});

console.log("Job GTM status");
console.log(Object.entries(counts).sort().map(([status, count]) => `${status}: ${count}`).join(" | "));
console.log("");
for (const application of applications) {
  const nextAction = application.status === "needs_manual_submission"
    ? "manual browser submission"
    : application.status === "approved"
      ? "submit approved packet"
      : application.status === "submitted"
        ? `follow up ${application.next_follow_up_at || "when due"}`
        : "review";
  console.log(`- ${application.company} — ${application.title}`);
  console.log(`  ${application.status}; next: ${nextAction}`);
  console.log(`  ${application.canonical_url}`);
}
