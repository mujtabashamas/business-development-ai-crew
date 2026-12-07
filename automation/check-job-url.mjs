#!/usr/bin/env node
import { WORKSPACE } from "./lib/workspace.mjs";

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { recordsFromCsv } from "./lib/csv.mjs";

const inputs = process.argv.slice(2);
if (!inputs.length) {
  console.error("Usage: node automation/check-job-url.mjs URL [URL ...]");
  process.exit(2);
}

const workspace = WORKSPACE;
const applications = recordsFromCsv(readFileSync(resolve(workspace, "tracking/applications.csv"), "utf8"));

function canonicalize(input) {
  const url = new URL(input);
  url.hash = "";
  for (const parameter of [...url.searchParams.keys()]) {
    if (/^(utm_|gh_src$|lever-|source$|ref$)/i.test(parameter)) url.searchParams.delete(parameter);
  }
  if (url.hostname === "jobs.lever.co") url.pathname = url.pathname.replace(/\/apply\/?$/, "");
  if (url.hostname === "jobs.ashbyhq.com") url.pathname = url.pathname.replace(/\/application\/?$/, "");
  url.pathname = url.pathname.replace(/\/$/, "");
  return url.toString();
}

const knownDirectAtsHosts = new Set([
  "jobs.lever.co",
  "jobs.ashbyhq.com",
  "job-boards.greenhouse.io",
  "boards.greenhouse.io"
]);

const trackedByUrl = new Map(applications.map((application) => [canonicalize(application.canonical_url), application]));
const results = inputs.map((input) => {
  try {
    const canonicalUrl = canonicalize(input);
    const parsed = new URL(canonicalUrl);
    const duplicate = trackedByUrl.get(canonicalUrl);
    return {
      input,
      canonicalUrl,
      https: parsed.protocol === "https:",
      knownDirectAts: knownDirectAtsHosts.has(parsed.hostname),
      duplicate: Boolean(duplicate),
      duplicateJobId: duplicate?.job_id || null,
      duplicateStatus: duplicate?.status || null
    };
  } catch (error) {
    return { input, error: error.message };
  }
});

console.log(JSON.stringify(results, null, 2));
if (results.some((result) => result.error || !result.https)) process.exitCode = 1;
