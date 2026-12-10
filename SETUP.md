# Setup

This guide takes you from a fresh clone to a first daily run of the Business Development AI Crew.

## 1. Prerequisites

- Claude Code or Codex.
- Node.js 20 or newer (`engines` in `package.json`).
- Python 3.11 or newer. The Python scripts use only the standard library.
- Google Chrome. Browser scripts and the resume builder drive it.
- Claude Code only: install the Claude in Chrome extension and start with `claude --chrome` for logged-in sites.

## 2. Install

```bash
git clone https://github.com/mujtabashamas/business-development-ai-crew.git
cd business-development-ai-crew
npm install
```

`npm install` adds `playwright-core`, which the browser scripts use to control your installed Chrome. It does not download a browser.

## 3. Create your workspace

```bash
python3 scripts/init_workspace.py
```

This copies `templates/workspace/` into `workspace/`. It renames `*.template.md`, `*.example.json` and `*.example.yaml` files and never overwrites existing files. `workspace/` is git-ignored.

To keep the workspace elsewhere, for example in its own private repository, set `JOB_GTM_WORKSPACE=/path/to/folder` in your shell profile and pass the same path to `--workspace`:

```bash
python3 scripts/init_workspace.py --workspace /path/to/folder
```

## 4. Fill it in

| File | What goes in it |
|---|---|
| `profile.json` | Name, email, phone, city, links, path to your resume PDF. Scripts fill forms from this. |
| `config.yaml` | Targeting thresholds, role families, locations, pay floor, and workflow settings such as human approval. |
| `search.json` | Search terms, LinkedIn regions and title filters for the discovery scripts. |
| `context/application-facts.md` | Every fact the agent may use in forms: years per skill, salary, notice period, work authorization. |
| `context/candidate-profile.md`, `context/proof-and-links.md` | Positioning and proof points you can defend. |
| `context/private-facts.local.md` | Address, date of birth, passport. Used only where a form requires it. Never committed. |
| `strategy/targeting.md` | Roles, locations, pay floor, send mode, daily caps. |
| `strategy/resume-lanes.md`, `resume/variants.json`, `resume/resume-template.html` | Resume variants and the template `scripts/build_resume.py` builds from. |
| `artifacts/resumes/` | Your resume PDF and `manifest.json` with its sha256. |
| `tracking/applications.csv` | The tracker. Starts with a header row only. |

Replace every `[BRACKETED]` value. Or start the agent and say `set me up`; it interviews you and fills these files. Anything you do not answer stays marked NOT ON FILE.

The send mode in `strategy/targeting.md` defaults to `ask`: the agent shows every application, message and comment and waits for your yes.

## 5. Environment variables

All are optional.

| Variable | Used by | Purpose |
|---|---|---|
| `JOB_GTM_WORKSPACE` | all scripts | Workspace path. Default: `./workspace`. |
| `PROFILE` | browser scripts | Chrome profile folder. Default: `workspace/chrome-profile`. |
| `CHROME_PATH` | browser scripts | Chrome executable, if not in a standard location. |
| `CHROME` | `scripts/build_resume.py` | Chrome executable for PDF output. |
| `HEADED` | browser scripts | Set to `1` to show the browser window. |
| `S` | discovery scripts | Scratch folder for output. Default: `workspace/scratch/`. |

Secrets never go in the repository. `.env` and `.env.*` files are git-ignored.

## 6. Log in to sites

Browser scripts open Chrome with a persistent profile and run headless by default. Open the profile once in a visible window and log in to LinkedIn, Gmail and any other site yourself:

```bash
HEADED=1 node automation/discovery/linkedin-search.mjs
```

The scripts never type passwords or one-time codes.

## 7. Validate

```bash
npm run validate                 # node automation/validate-workspace.mjs
python3 scripts/validate.py
npm test                         # tests against a fictional fixture workspace
npm run status                   # tracker by status
```

## 8. First run

Start the agent in the repository folder and say:

```
run today's job hunt
```

In Claude Code you can also invoke the skill directly: `/job-hunt run today's job hunt and show me the approval shortlist`.

The agent searches, shortlists, prepares packets, and shows you an approval table before anything is sent. At the end it updates the tracker and the daily log in `workspace/daily-log/`, and runs the validators.

## 9. Daily status log (optional)

If you use the multi-crew status dashboard, `agentic-status/` holds the crew's daily task list (`tasks.md`), the shared logging helper (`log.py`) from the dashboard setup, and the daily logs. The folder is git-ignored and is not part of this repository. Start each day with:

```bash
python3 agentic-status/log.py new
```

## Useful commands

```bash
python3 scripts/build_resume.py <variant>                 # with-phone and no-phone PDFs
python3 scripts/summary.py                               # submitted applications by date and method
node automation/check-job-url.mjs URL [URL ...]          # are these links still live
node automation/inspect-job-form.mjs URL                 # list a form's fields
node automation/application-assistant.mjs PLAN.json      # validate a form plan only
node automation/append-tracker.mjs batch.json            # add tracker rows from JSON
python3 automation/discovery/boards.py out.json          # public job boards
python3 automation/discovery/ats-sweep.py out.json [tracker.csv]  # Greenhouse, Lever, Ashby boards
python3 automation/discovery/hidden-listings.py OUT_DIR   # Hacker News, Workable
```

`application-assistant.mjs` submits only with `--submit-approved=JOB_ID` or `--assist-approved=JOB_ID`. Assisted mode leaves a visible Chrome window open so you can review, complete protected steps and click Submit yourself.
