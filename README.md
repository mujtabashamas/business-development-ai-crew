# Job Hunting GTM

An agent system for a job search, run from Claude Code or Codex: find fresh roles, score them, tailor a truthful resume and application packet, apply, send short outreach, and keep a tracker and a daily log. It also holds the resume system and the LinkedIn content system. This is a private repository: the candidate's data lives here too.

What it never does: invent experience, type passwords or one-time codes, solve or bypass CAPTCHAs and bot checks, or send anything in the default `ask` mode before you say yes.

## How it is laid out

| Path | In git? | What it holds |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md` | yes | Rules the agent follows |
| `.claude/skills/job-hunt/` | yes | The `/job-hunt` skill |
| `playbooks/` | yes | Step-by-step guides: onboarding, finding jobs, Easy Apply, email, forms, outreach, logging |
| `workflows/` | yes | The application pipeline and the daily run |
| `automation/discovery/` | yes | Job discovery: LinkedIn, public ATS boards, hidden listings, inbox check |
| `automation/apply/` | yes | Form fillers for LinkedIn Easy Apply, Greenhouse, Ashby and similar |
| `automation/*.mjs` | yes | Tracker, status, URL check and workspace validation |
| `scripts/` | yes | Workspace setup, resume builder, tracker checks |
| `templates/workspace/` | yes | Starter files for a new workspace |
| `tests/` | yes | Tests against a made-up fixture profile |
| `workspace/` | **no** | Your personal data: profile, facts, strategy, tracker, runs, daily log, tailored resumes (`workspace/resume-gtm/`) |
| `marketing/linkedin/` | **no** | LinkedIn post drafts, covers, case-study and services images, and the scripts that build them |

Every script reads the candidate's details from `workspace/profile.json`. `templates/workspace/` holds blank starter files for a new candidate. `workspace/`, `marketing/`, resume PDFs, `.local.md` files and the browser profile are never committed.

## Quick start

```bash
git clone https://github.com/mujtabashamas/job-hunting-crew.git
cd job-hunting-crew
npm install
```

For a new candidate, run `python3 scripts/init_workspace.py` and follow [SETUP.md](SETUP.md).

## Commands (say these to the agent)

| Say | Result |
|---|---|
| set me up | interview, fills the workspace |
| run today's job hunt | search, shortlist, apply, outreach, log |
| apply to this: <link or post> | one application |
| show numbers | `python3 scripts/summary.py` |

## Read before using

LinkedIn's User Agreement prohibits automated tools, and other sites have their own terms. Using an agent on your account can get it restricted. That risk is yours. For the lowest risk, let the agent prepare and you click.
