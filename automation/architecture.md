# Job Automation Architecture

## Goal

Automate repetitive research and drafting while retaining human control over claims, credentials, application answers, and submissions.

## Execution Model

- Manually initiated daily agent run; no background daemon or unattended scheduler is required.
- One run discovers fresh roles, normalizes and deduplicates them, applies hard filters, scores them, and presents a shortlist.
- The candidate can approve, hold, or reject multiple roles in one review step.
- The agent proceeds with packet generation and permitted submission only for the approved batch.
- The system pauses for CAPTCHAs, attestations, consent, ambiguous questions, missing facts, or unsupported sites.

## Proposed Components

### Source Connectors

- Direct employer career pages and company ATS listings
- Email and job alerts used only to discover canonical employer listings
- Approved job-board feeds or APIs used for discovery
- LinkedIn opportunities used for discovery and, when approved, visible-browser Easy Apply
- Referral and direct-introduction intake

Freelance marketplaces, including Upwork, are out of scope. Do not scrape or automate a platform where its terms prohibit that behavior. Prefer a direct employer career or ATS page; LinkedIn Easy Apply is permitted only for a legitimate, identifiable employer and an approved application packet.

### Normalizer

Convert every listing into one schema:

- source and canonical URL;
- company and title;
- description and requirements;
- location, remote policy, and work authorization;
- compensation and employment type;
- posting and discovery timestamps;
- contact and application system.

### Deduplication

Use canonical URL first, then a normalized company-title-location key. Preserve all source URLs while maintaining one application record.

### Qualification Engine

1. Deterministic hard filters.
2. Weighted fit score.
3. LLM explanation grounded in the listing and candidate profile.
4. Confidence and missing-information flags.

### Application Generator

Generate a structured packet from approved facts. Version every resume, cover note, answer set, and outreach message. Never insert a skill or result solely because it appears in the job description.

### Approval Queue

Provide batch actions for approve, revise, reject, and hold. Submission automation must accept only approved, versioned packets from the active run.

### Submission Assistant

Use browser-assisted form filling after explicit batch approval. Do not bypass CAPTCHAs, anti-bot systems, consent screens, or attestation questions. Record failures and unsupported application systems for manual completion.

Implemented modes:

- Headless validation fills the prepared answers, attaches the registered resume, checks required fields, and captures evidence without clicking Submit.
- Automated submission is an explicit, exact-job-ID gate for forms confirmed to have no protected step.
- Visible assisted submission keeps one browser session open. The agent fills the approved packet; The candidate reviews it, completes CAPTCHA or email verification personally, and clicks Submit; The agent watches for confirmation.
- LinkedIn uses visible assisted submission only. Do not store LinkedIn credentials or session data, bypass anti-automation controls, or click through a new consent, attestation, or ambiguous screening answer without review.
- The resume manifest pins the canonical application PDF by filename, version, and SHA-256.
- Workspace validation checks tracker structure, duplicate canonical URLs, resume integrity, plan references, approval-version equality, and forbidden secret fields.

### Tracker and Follow-Up Engine

Record state changes and schedule permitted follow-ups. Maintain a complete audit trail of what was sent and when.

## Suggested Data Entities

- `job_sources`
- `jobs`
- `companies`
- `contacts`
- `job_scores`
- `application_packets`
- `applications`
- `outreach_messages`
- `follow_ups`
- `interviews`
- `artifacts`
- `automation_runs`

## Recommended Build Sequence

1. Local CSV or SQLite tracker and manual URL intake.
2. Email-alert ingestion, normalization, and deduplication.
3. Rules-based filters and scorecard generation.
4. Tailored packet generation with evidence checks.
5. Approval dashboard.
6. Browser-assisted submission for one ATS at a time.
7. Analytics and follow-up automation.

## Security

- Keep secrets in environment variables or a secrets manager.
- Never commit login sessions, cookies, passwords, API keys, or identity documents.
- Encrypt personal data at rest.
- Use least-privilege OAuth scopes.
- Log automation actions without logging secrets or sensitive form values.
