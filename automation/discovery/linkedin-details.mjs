import { openBrowser } from './browser.mjs';
import { SCRATCH, loadProfile, loadSearch } from '../lib/workspace.mjs';
import fs from 'node:fs';
const S = SCRATCH;
const ids = [...new Set(JSON.parse(fs.readFileSync(`${S}/li-jobs.json`)).map(j=>j.id))];
const ctx = await openBrowser();
const page = await ctx.newPage();
await page.goto('https://www.linkedin.com/jobs/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const out = {};
for (const id of ids) {
  try {
    const r = await page.evaluate(async (id) => {
      const csrf = decodeURIComponent((document.cookie.match(/JSESSIONID="?([^;"]+)/)||[])[1]||'');
      const h = { 'csrf-token': csrf, 'accept': 'application/vnd.linkedin.normalized+json+2.1', 'x-restli-protocol-version': '2.0.0', 'x-li-lang':'en_US' };
      const res = await fetch(`/voyager/api/jobs/jobPostings/${id}?decorationId=com.linkedin.voyager.deco.jobs.web.shared.WebFullJobPosting-65&topN=1&topNRequestedFlavors=List(TOP_APPLICANT,IN_NETWORK,COMPANY_RECRUIT,SCHOOL_RECRUIT,HIDDEN_GEM,ACTIVELY_HIRING_COMPANY)`, { headers: h });
      if (!res.ok) return { status: res.status };
      const j = await res.json();
      const d = j.data || {};
      const inc = j.included || [];
      const company = inc.find(x => x.$type === 'com.linkedin.voyager.organization.Company')?.name;
      const wp = inc.find(x => x.$type === 'com.linkedin.voyager.jobs.WorkplaceType')?.localizedName;
      const am = d.applyMethod || {};
      const easy = JSON.stringify(am).includes('SimpleOnsiteApply') || JSON.stringify(am).includes('ComplexOnsiteApply');
      const offsite = am['com.linkedin.voyager.jobs.OffsiteApply']?.companyApplyUrl || am.companyApplyUrl;
      return { status: 200, title: d.title, company, location: d.formattedLocation, wp, applies: d.applies, views: d.views, listedAt: d.listedAt, expireAt: d.expireAt, easy, offsite, state: d.jobState, remoteAllowed: d.workRemoteAllowed, desc: (d.description?.text||'').slice(0,6000), salary: d.salaryInsights?.compensationBreakdown?.map(c=>`${c.minSalary}-${c.maxSalary} ${c.currencyCode}/${c.payPeriod}`).join(';') };
    }, id);
    out[id] = r;
    if (r.status !== 200) console.log(id, 'status', r.status);
    await page.waitForTimeout(400);
  } catch (e) { out[id] = { error: e.message.slice(0,150) }; console.log(id, 'ERR', e.message.slice(0,100)); }
}
fs.writeFileSync(`${S}/li-details.json`, JSON.stringify(out, null, 1));
console.log('done', Object.values(out).filter(x=>x.status===200).length, '/', ids.length);
await ctx.close();
