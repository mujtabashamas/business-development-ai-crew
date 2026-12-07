# Find fresh jobs (last 7 days)
Search the user's network first, then outside it.

- Posts: `https://www.linkedin.com/search/results/content/?keywords=QUERY&datePosted=%22past-week%22`
  - 1st degree: add `&postedBy=%5B%22first%22%5D`; 2nd: `%22second%22`
  - Newest first: `&sortBy=%22date_posted%22`
- Jobs: `https://www.linkedin.com/jobs/search/?keywords=QUERY&location=COUNTRY&f_TPR=r604800`
  - Easy Apply: `&f_AL=true`; remote: `&f_WT=2`
- Queries: "hiring <role> send CV", "we are hiring <role> <city>", "<role> remote email resume".

For each role note: company, title, location, mode, link, post age, how to apply, contact person.
Skip: older than 7 days, below pay range, hard requirements the user does not meet, already applied.
