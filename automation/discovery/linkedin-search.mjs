import { openBrowser } from './browser.mjs';
import { SCRATCH, loadProfile, loadSearch } from '../lib/workspace.mjs';
import fs from 'node:fs';
const S = SCRATCH;
const ctx = await openBrowser();
const page = await ctx.newPage();
// 1. profile
await page.goto(loadProfile().linkedin, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(5000);
const prof = await page.evaluate(() => document.querySelector('main')?.innerText || document.body.innerText);
fs.writeFileSync(`${S}/li-profile.txt`, prof);
await page.screenshot({ path: `${S}/li-profile.png`, fullPage: false });
// 2. job searches
const { keywords: kw } = loadSearch();
const { linkedinGeos: geos } = loadSearch();
const out = [];
const seen = new Set();
for (const g of geos) for (const k of kw) {
  const url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(k)}&geoId=${g.id}&f_WT=2&f_TPR=r604800&sortBy=DD&f_E=4,5,6`;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4000);
    // scroll list
    for (let i=0;i<6;i++){ await page.mouse.wheel(0, 1500); await page.waitForTimeout(700); }
    const cards = await page.evaluate(() => {
      const items = [...document.querySelectorAll('li[data-occludable-job-id], .job-card-container, .jobs-search-results__list-item')];
      return items.map(li => {
        const a = li.querySelector('a[href*="/jobs/view/"]');
        const id = li.getAttribute('data-occludable-job-id') || (a?.href.match(/\/jobs\/view\/(\d+)/)||[])[1];
        const t = li.innerText.split('\n').map(s=>s.trim()).filter(Boolean);
        return { id, title: a?.innerText.trim().split('\n')[0], text: t.slice(0,8).join(' | '), easy: /Easy Apply/i.test(li.innerText) };
      }).filter(x=>x.id);
    });
    let n=0;
    for (const c of cards) { if (!seen.has(c.id)) { seen.add(c.id); out.push({ ...c, kw:k, geo:g.name, url:`https://www.linkedin.com/jobs/view/${c.id}/` }); n++; } }
    console.log(g.name, k, 'cards', cards.length, 'new', n);
  } catch (e) { console.log('ERR', g.name, k, e.message.slice(0,120)); }
}
fs.writeFileSync(`${S}/li-jobs.json`, JSON.stringify(out, null, 1));
console.log('total', out.length);
await ctx.close();
