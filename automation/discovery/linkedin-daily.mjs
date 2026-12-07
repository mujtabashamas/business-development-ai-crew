// Daily LinkedIn discovery: remote, posted in the last N seconds (default 24h), across regions.
// Usage: S=<scratch> [TPR=r86400] node linkedin-daily.mjs path/to/applications.csv  → writes $S/li-jobs.json
import { openBrowser } from './browser.mjs';
import { SCRATCH, loadProfile, loadSearch } from '../lib/workspace.mjs';
import fs from 'node:fs';
const S = SCRATCH; const TPR = process.env.TPR || 'r86400';
const tracker = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : '';
const prevFile = `${S}/li-seen.json`;
const seen = new Set(fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile)) : []);
const { keywords: kw } = loadSearch();
const { linkedinGeos: geos } = loadSearch();
const ctx = await openBrowser(); const page = await ctx.newPage(); const out = [];
for (const g of geos) for (const k of kw) {
  const url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(k)}&geoId=${g.id}&f_WT=2&f_TPR=${TPR}&sortBy=DD`;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2500);
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 1500); await page.waitForTimeout(400); }
    const ids = await page.evaluate(() => [...document.querySelectorAll('li[data-occludable-job-id]')].map(li => li.getAttribute('data-occludable-job-id')));
    let n = 0;
    for (const id of ids) if (id && !seen.has(id) && !tracker.includes(`/jobs/view/${id}`)) { seen.add(id); out.push({ id, kw: k, geo: g.name, url: `https://www.linkedin.com/jobs/view/${id}/` }); n++; }
    console.log(g.name, k, ids.length, 'new', n);
    fs.writeFileSync(`${S}/li-jobs.json`, JSON.stringify(out, null, 1));
  } catch (e) { console.log('ERR', g.name, k, e.message.slice(0, 80)); }
}
fs.writeFileSync(prevFile, JSON.stringify([...seen]));
console.log('total new', out.length);
await ctx.close();
