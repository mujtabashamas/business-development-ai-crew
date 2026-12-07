# Application System

## Pipeline

The pipeline runs only when the candidate manually starts an agent session (Claude Code or Codex). It does not require a background daemon or unattended scheduler.

### 1. Discover

Collect jobs from approved alerts, company career pages, professional networks, curated job boards, referrals, and recruiter messages. LinkedIn may be used for discovery and Easy Apply. Store the original URL and source.

### 2. Normalize and Deduplicate

Extract company, title, location, work mode, compensation, description, posting date, source, and application URL. Merge reposts of the same role. When both LinkedIn and a direct employer listing exist, retain both URLs but prefer the direct application.

### 3. Apply Hard Filters

Reject roles that fail seniority, location, work authorization, compensation, employment-type, legitimacy, or required-skill constraints.

### 4. Score

Use `../templates/job-scorecard.md`. The score must cite specific evidence from the job description and candidate profile.

### 5. Research

For shortlisted roles, review the company product, funding or commercial stage, leadership, recent announcements, technical environment, and likely business problem behind the hire.

### 6. Build the Application Packet

Use `../templates/application-packet.md` to produce:

- recommended resume version;
- tailored summary and reordered skills;
- concise cover note;
- application answers;
- selected project proof;
- hiring-manager outreach note;
- concerns and facts requiring confirmation.

### 7. Human Approval

The candidate reviews the shortlist, claims, resume, answers, and outreach. They may approve multiple application packets as one batch. No external action occurs before approval.

### 8. Submit and Record

After batch approval, the agent may assist with or automate submission for the approved roles during the active session, subject to site capabilities and platform rules. This includes LinkedIn Easy Apply through a visible browser when appropriate. Stop for login, CAPTCHAs, attestations, consent, ambiguous screening questions, final protected controls, or any fact requiring candidate confirmation. Record the submission date, exact artifacts used, source, contact, application URL, and next follow-up date in `workspace/tracking/applications.csv`.

### 9. Follow Up

- Direct application: find a relevant hiring manager and send a short, specific note when appropriate.
- Referral path: request a referral before applying when a credible relationship exists.
- Follow-up: one useful follow-up after 4-7 business days unless the company specifies otherwise.
- Stop after rejection, role closure, opt-out, or two unanswered touches.

## Daily Operating Rhythm

1. The candidate manually starts the daily agent run.
2. Ingest and deduplicate new roles.
3. Hard-filter and score them.
4. Prepare versioned packets for the strongest roles.
5. Review the shortlist and exact packet versions, then approve, hold, or reject roles in a batch.
6. Submit the approved applications during the active run where technically and contractually permitted.
7. Send separately approved due follow-ups.
8. Update response and interview metrics.

## Metrics

- Qualified roles found
- Roles approved
- Applications submitted
- Hiring-manager messages sent
- Positive replies
- Recruiter screens
- Technical interviews
- Final interviews
- Offers
- Time from discovery to submission
- Conversion by source, role family, resume version, and company stage
