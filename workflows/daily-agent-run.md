# Daily Agent Job Run

## Start

From the Job GTM workspace, invoke:

`/job-hunt run today's job hunt and show me the approval shortlist`

This starts one active-session workflow. It does not start a background service or schedule future runs.

Run the local preflight first:

`node automation/validate-workspace.mjs`

Review the current queue with:

`node automation/status.mjs`

## Expected flow

1. The agent searches for fresh roles and checks the existing tracker.
2. It normalizes, deduplicates, hard-filters, and scores the roles.
3. It prepares versioned application packets for the strongest roles.
4. It presents one numbered approval table with canonical links and concerns.
5. The candidate approves specific jobs and exact packet versions.
6. The agent submits the approved batch where supported and pauses for protected or ambiguous questions, CAPTCHAs, attestations, and consent.
7. The agent records confirmed submissions and creates manual handoffs for blocked sites.

## Submission modes

- Validation only: `node automation/application-assistant.mjs PLAN.json`
- Automated submit: use only when the form has no CAPTCHA, verification, consent, or anti-automation step. Pass `--submit-approved=JOB_ID`.
- Visible assisted submit: preferred for Lever, Greenhouse, Ashby, or any form that may present a protected step. Pass `--assist-approved=JOB_ID`. The agent fills and validates the approved packet, then a visible Chrome window remains open so the candidate can review, complete protected steps, and click Submit. The process observes the resulting confirmation.

Never place email codes, passwords, cookies, tokens, or CAPTCHA answers in a form-plan JSON file.

Application approval does not include hiring-manager outreach. Approve outreach separately when desired.

## Example approval

`Approve applications 1, 3, and 4 using the listed packet versions. Do not send outreach.`

## Status meanings

- `approved`: Exact packet approved but not yet submitted.
- `submitted`: Submission confirmation was observed and recorded.
- `needs_manual_submission`: Packet is ready, but the agent could not complete the site.
- `blocked`: A material fact or candidate decision is missing.
