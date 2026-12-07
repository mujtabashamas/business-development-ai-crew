# Setup

## 1. Install
- Claude Code (or Codex), Node.js 20+, Python 3.11+, Google Chrome.
- `npm install` in the repository root.
- Claude Code: install the Claude in Chrome extension and start with `claude --chrome` for logged-in sites.

## 2. Create your workspace
```bash
python3 scripts/init_workspace.py
```
This copies `templates/workspace/` into `workspace/` and never overwrites existing files. To keep the workspace elsewhere (for example its own private repository), set `JOB_GTM_WORKSPACE=/path/to/folder` in your shell profile and pass `--workspace` the same path.

## 3. Fill it in
| File | What goes in it |
|---|---|
| `profile.json` | Name, email, phone, city, links, path to your resume PDF. Scripts fill forms from this. |
| `context/application-facts.md` | Every fact the agent may use in forms: years per skill, salary, notice, work authorisation. |
| `context/candidate-profile.md`, `context/proof-and-links.md` | Positioning and proof points you can defend. |
| `context/private-facts.local.md` | Address, date of birth, passport. Used only where a form requires it. |
| `strategy/targeting.md` | Roles, locations, pay floor, send mode, daily caps. |
| `artifacts/resumes/` | Your resume PDF and `manifest.json` with its sha256. |

Or start the agent and say `set me up`; it interviews you and fills these.

## 4. Check
```bash
node automation/validate-workspace.mjs
python3 scripts/validate.py
npm test
```

## 5. Run
Start the agent in this folder and say `run today's job hunt`.

## Browser automation scripts
Scripts in `automation/` open Chrome with a persistent profile at `workspace/chrome-profile` (override with `PROFILE`). Set `CHROME_PATH` if Chrome is not in a standard location. They run headless; set `HEADED=1` to watch. Log in to the sites yourself in that profile first.
