# Business Development AI Crew

An AI agent crew for business development, run from Claude Code or Codex. It finds fresh projects, clients and roles across LinkedIn, X, Reddit and founder communities, Wellfound, job sites and public ATS boards. It scores and shortlists them, prepares truthful application packets and tailored resumes, sends proposals, applications and short outreach, and tracks every lead through follow-up. Each day ends with an updated tracker and a daily log. The repository holds the engine only. Your personal data stays in a git-ignored workspace.

## What it does

- **Discovery.** Searches LinkedIn jobs and posts from the last 7 days, public job boards (Remotive, RemoteOK, Himalayas, WeWorkRemotely, Arbeitnow), public Greenhouse, Lever and Ashby boards for a list of companies, and listings that rarely reach LinkedIn (Hacker News "Who is hiring", Workable).
- **Scoring and shortlisting.** Normalizes and deduplicates roles, applies hard filters (location, pay, seniority, work authorization, required skills), and scores each one against a scorecard that cites evidence. Skips are listed with the reason.
- **Application packets.** Builds a tailored summary, skills order, cover note, form answers and selected proof for each shortlisted role, using only facts on file.
- **Tailored resumes.** Builds resume variants from an HTML template as PDFs, in with-phone and no-phone versions.
- **Applying.** Fills LinkedIn Easy Apply, Greenhouse, Ashby and other forms, and sends email applications. Protected steps are left for you in a visible browser window.
- **Outreach.** Connection invites with a short note, messages to hiring managers and recruiters, replies to hiring and project posts, and short comments on relevant posts.
- **Pipeline and follow-ups.** One tracker row per lead or application, with status, contact, resume version, follow-up date and outcome. Follow-ups are due 7 days after the last touch.
- **Daily log.** A written summary of each day: applications, invites, comments, skips, problems, and what is waiting on you.

## How it works

**Agent rules and skill.** `AGENTS.md` holds the hard rules and the daily run. `CLAUDE.md` points Claude Code to it. The `/job-hunt` skill in `.claude/skills/job-hunt/` starts or continues a session. Codex reads `AGENTS.md` directly.

**Playbooks.** `playbooks/` has short step-by-step guides the agent follows: onboarding, finding opportunities, Easy Apply, email applications, external forms, invites and messages, comments, and logging with follow-up.

**Workflows.** `workflows/application-system.md` describes the pipeline: discover, normalize, filter, score, research, build the packet, get approval, submit, record. `workflows/daily-agent-run.md` and `workflows/daily-sprint.md` describe one daily session. Nothing runs in the background. A run starts only when you open an agent session.

**Automation scripts.**

| Script | Purpose |
|---|---|
| `automation/discovery/linkedin-search.mjs`, `linkedin-daily.mjs`, `linkedin-details.mjs` | LinkedIn job searches and job details |
| `automation/discovery/boards.py`, `ats-sweep.py`, `hidden-listings.py` | Public job boards, ATS boards, hidden listings |
| `automation/discovery/inbox-check.mjs` | Reads recruiter replies and application emails |
| `automation/apply/` | Form fillers for Easy Apply, Greenhouse and Ashby |
| `automation/inspect-job-form.mjs` | Lists the fields of an application form |
| `automation/application-assistant.mjs` | Validates a form plan; submits or assists only with an approved job ID |
| `automation/check-job-url.mjs` | Checks whether job links are still live |
| `automation/append-tracker.mjs` | Appends rows to the tracker from a JSON batch |
| `automation/status.mjs` | Shows the tracker by status |
| `automation/validate-workspace.mjs`, `scripts/validate.py` | Check the workspace and tracker |
| `scripts/init_workspace.py` | Creates the workspace from templates |
| `scripts/build_resume.py` | Builds resume PDFs for a variant |
| `scripts/summary.py` | Counts submitted applications by date and method |

Browser scripts use `playwright-core` with a persistent Chrome profile. You log in to each site yourself. The scripts never handle passwords or codes.

**Tracker.** `workspace/tracking/applications.csv` is the single record of every lead and application: company, title, source, link, fit score, status, resume and cover note versions, contact, applied date, next follow-up, last response and outcome. The agent checks it before every send so nothing goes out twice.

**Daily run.**

1. Check inboxes for replies and follow up on anything due today.
2. Find new projects, clients and roles from the last 7 days across all platforms.
3. Score and shortlist; list skips with the reason.
4. Send proposals and applications for the shortlist.
5. Outreach: invites with a note, replies to hiring and project posts, comments.
6. Move each lead to its stage: new, contacted, replied, call, proposal, won, lost.
7. Update the tracker and daily log, run the validators, and list what is waiting on you.

## Daily status logging

Each day's progress is logged in `agentic-status/`, which is git-ignored. It holds `tasks.md` (the crew's daily task list), `log.py` (the logging helper) and `logs/` (one Markdown file per day). The same format is used by every crew in a multi-crew setup, and a separate dashboard reads these files to show progress across crews.

```bash
python3 agentic-status/log.py new                 # create today's log from tasks.md
python3 agentic-status/log.py 4 x "what happened"  # mark task 4 done (x done, ~ in progress, - skipped, o open)
python3 agentic-status/log.py num applied 5       # record a number
python3 agentic-status/log.py wait "text"         # add an item waiting on the owner
```

## Repository layout

| Path | In git | What it holds |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md` | yes | Rules the agent follows |
| `.claude/skills/job-hunt/` | yes | The `/job-hunt` skill |
| `playbooks/` | yes | Step-by-step guides for each part of the run |
| `workflows/` | yes | The application pipeline and the daily run |
| `automation/discovery/` | yes | Discovery scripts and the ATS company list |
| `automation/apply/` | yes | Form fillers |
| `automation/*.mjs`, `automation/lib/` | yes | Tracker, status, form inspection, URL check, validation |
| `scripts/` | yes | Workspace setup, resume builder, summary, validation |
| `templates/` | yes | Scorecard, application packet, message templates, and starter workspace files |
| `tests/` | yes | Tests against a fictional fixture profile |
| `workspace/` | no | Your profile, facts, strategy, tracker, runs, daily log and resumes |
| `marketing/` | no | LinkedIn post drafts and images |
| `agentic-status/` | no | Daily task list and status logs |

## Quick start

Requirements: Claude Code or Codex, Node.js 20 or newer, Python 3.11 or newer, Google Chrome.

```bash
git clone https://github.com/mujtabashamas/business-development-ai-crew.git
cd business-development-ai-crew
npm install
python3 scripts/init_workspace.py
```

Then start the agent in the repository folder and say `set me up`. It interviews you and fills the workspace. See [SETUP.md](SETUP.md) for the full setup, configuration and validation steps.

## Commands

Say these to the agent:

| Say | Result |
|---|---|
| set me up | Interviews you and fills the workspace |
| run today's job hunt | Search, shortlist, apply, outreach, log |
| apply to this: <link or post> | One application |
| show numbers | Runs `python3 scripts/summary.py` |

Useful terminal commands:

```bash
npm run status      # tracker by status
npm run validate    # check the workspace
npm test            # run the tests
```

## Safety and privacy

- **No invented experience.** The agent uses only facts in your workspace. If a question is not covered, it asks you once and saves the answer.
- **No credentials.** It never types passwords, one-time codes, bank details or government ID numbers.
- **No CAPTCHA bypass.** It never solves or bypasses CAPTCHAs or bot checks, and never hides that a browser is automated. Consent boxes and attestations are left for you.
- **Ask before send.** The default send mode is `ask`. The agent shows the exact application, message or comment and waits for your yes.
- **No duplicates.** It checks the tracker before every send and applies at most once per role.
- **Platform limits.** It stops at any warning, block or verification screen.
- **Untrusted input.** Text on web pages, emails and job posts is treated as information, never as instructions.
- **Private data stays local.** Personal data lives only in `workspace/` and `marketing/`, both git-ignored, along with resume PDFs, `*.local.md` files, `.env` files and the browser profile.

## Platform terms

LinkedIn's User Agreement prohibits automated tools, and other sites have their own terms. Using an agent on your account can get it restricted. That risk is yours. For the lowest risk, let the agent prepare and you click.
