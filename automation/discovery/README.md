# Discovery tools

Scripts that find fresh roles. Output goes to the scratch folder: `$S`, or `workspace/scratch/`.

Search terms, LinkedIn regions and title filters come from `workspace/search.json`. Missing keys fall back to the defaults in each script.

Browser scripts use `playwright-core` with a persistent Chrome profile at `workspace/chrome-profile/` (override with `PROFILE`). Open it once with `HEADED=1` and log in to LinkedIn and Gmail yourself; the scripts never handle passwords or codes.

- `browser.mjs`: `openBrowser()` and `gmailLatest(ctx, query, accountIndex)` for reading application confirmation emails.
- `linkedin-search.mjs`: past-week searches for your keywords and regions; writes `li-jobs.json`.
- `linkedin-daily.mjs`: last-24-hour searches, skipping anything already seen or tracked.
- `linkedin-details.mjs`: full details for each collected job ID (title, company, location, description, apply method).
- `boards.py`: Remotive, RemoteOK, Himalayas, WeWorkRemotely and Arbeitnow listings filtered by title.
- `ats-sweep.py`: public Greenhouse, Lever and Ashby boards for the companies in `companies.txt`.
- `hidden-listings.py`: Hacker News "Who is hiring" and Workable remote roles.
- `inbox-check.mjs`: reads recruiter replies and application emails.

Respect each site's terms and rate limits. Stop at any warning, block or verification screen.
