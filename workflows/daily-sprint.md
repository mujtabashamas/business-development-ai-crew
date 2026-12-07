# Daily Job Sprint

One Claude Code session per day, started from this folder (`./resume.sh`). Target: 60–90 minutes wall-clock, 8–15 new applications, zero untruthful answers. Supersedes `daily-agent-run.md`.

## 0. Preflight (2 min)

```bash
node automation/validate-workspace.mjs
node automation/status.mjs
```

The scratch directory is wiped between days: reinstall `playwright-core`, copy `automation/apply/*` and `automation/discovery/*` into it, copy `context/application-facts.md`, and re-copy the Chrome profile (see `automation/discovery/README.md`). The owner's Chrome must be logged into LinkedIn and Gmail.

## 1. Discover (10 min, parallel)

Priority order since 2026-09-30 (owner direction): direct company forms and hidden listings first, LinkedIn second.

- Direct ATS sweep: `python3 automation/discovery/ats-sweep.py OUT.json tracking/applications.csv` reads `automation/discovery/companies.txt` (Greenhouse, Lever, Ashby boards, including Australian, Canadian, UK, MENA and Singapore companies). Add new remote-first companies to that file whenever one is seen.
- Hidden listings: `python3 automation/discovery/hidden-listings.py OUTDIR` pulls the current Hacker News "Who is hiring" thread (remote posts) and the Workable job index. A new HN thread opens on the first weekday of each month; run it that day.
- Countries: search Australia, Canada, New Zealand, UK, Singapore, UAE and Saudi Arabia as well as your own country, Worldwide, EMEA and APAC (set in `workspace/search.json`). Apply where local work rights are not a hard requirement and answer authorization questions truthfully.
- LinkedIn rate limit: run one LinkedIn crawler at a time, at most about 60 searches per day, with 1.5 s between detail fetches. Two parallel crawlers triggered HTTP failures on 2026-09-30. Use `linkedin-daily.mjs` (past 24 h).

- LinkedIn: `automation/discovery/linkedin-search.mjs` for the keyword families in `workspace/search.json` across the regions in `workspace/search.json` (remote, past 24 h on weekdays, past 7 days on Monday), then `linkedin-details.mjs` for full descriptions.
- Boards: `automation/discovery/boards.py` (Remotive, RemoteOK, Himalayas, WeWorkRemotely, Arbeitnow).
- ATS sweep: Greenhouse/Lever/Ashby boards of remote-first companies (list in the 2026-09-29 run), filtered to titles on-lane and locations that are global/remote/EMEA/APAC.
- Web search for new Ashby/Lever/Greenhouse postings with "worldwide", "anywhere", "EMEA", "APAC".

Exclude every URL already in `tracking/applications.csv`.

## 2. Triage (15 min)

Hard filters first: remote from your country possible (explicit worldwide/anywhere/EMEA/APAC/your country, or contractor/EOR language), senior level, stack on the resume, no US/EU-only authorization, no PhD, no assessment-only gigs. Then score with `templates/job-scorecard.md`. Apply at 75+; 65–74 only when the form is low-friction (Easy Apply, no essay). Everything else goes to the review or rejected table in `runs/<date>/shortlist.md` with a one-line reason.

## 3. Apply (30–45 min, three parallel agents)

Batch by form type, one agent per Chrome profile copy (A: LinkedIn Easy Apply, B: Greenhouse/Workable/Deel, C: Ashby/Lever/company sites). Each agent reads the day's `application-facts.md`, uses the drivers in `automation/apply/`, writes `runs/<date>/<slug>/packet.md` plus `form-filled.png` and `confirmation.png`, and returns a JSON row. Rules that never change:

- Answers come only from the facts file and the canonical resume. Unknown required fact → `needs_manual_submission`, never a guess.
- US/EU-only hard requirements → `rejected` at the form.
- Bot checks and CAPTCHAs are respected, not evaded: one normal attempt, then `needs_manual_submission`. Ashby currently blocks headless submissions, so Ashby roles are prepared as paste-ready packets; Greenhouse, Lever, LinkedIn Easy Apply and plain company forms are the automated routes.
- Greenhouse security codes are read from Gmail and never stored.

Merge results with `node automation/append-tracker.mjs batch.json`.

## 4. Follow-ups and inbox (10 min)

- `node automation/status.mjs` lists submissions whose follow-up date has arrived (7 days). Draft one short note per role for the owner to send; do not send outreach automatically.
- Run `automation/discovery/inbox-check.mjs` to search the logged-in Gmail accounts for replies, interview invites, and rejections; update `last_response_at`, `outcome`, and `status` in the tracker.

## 5. Close (5 min)

- Write `runs/<date>/shortlist.md` (applied, review, rejected) and `manual-handoff.md` for anything blocked.
- Append the day's section to `agent-updates/<date>.md`, commit, push.
- Report to the owner: submitted / manual / rejected counts, the manual handoffs, and any answer that used a default (compensation, email) so they can correct it.

## Weekly (Monday)

- Re-run the review table from the previous week: anything now eligible?
- Refresh the ATS company list with new remote-first companies seen during the week.
- Update `context/resume-review-*.md` progress and register any new resume lane PDF in the manifest.
