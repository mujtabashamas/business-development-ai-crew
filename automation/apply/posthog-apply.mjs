import { openBrowser } from '../discovery/browser.mjs';
import { resumePath } from '../lib/workspace.mjs';
import fs from 'node:fs';
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const RESUME = resumePath(plan.resume);
const ctx = await openBrowser(); const page = await ctx.newPage();
const sleep = (ms) => page.waitForTimeout(ms); const rnd = (a,b) => a + Math.floor(Math.random()*(b-a));
await page.goto(plan.url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await sleep(8000);
fs.mkdirSync(plan.dir, { recursive: true }); const log = [];
for (const [id, value] of Object.entries(plan.fields)) {
  const loc = page.locator(`[id="${id}"]`).first();
  if (!(await loc.count())) { log.push('MISSING '+id); continue; }
  await loc.scrollIntoViewIfNeeded(); await loc.click(); await sleep(rnd(300,600)); await loc.fill(''); await page.keyboard.type(value, { delay: rnd(15,35) }); await sleep(rnd(500,900));
  log.push(`${id} = ${value.slice(0,50)}`);
}
const file = page.locator('input[type=file][name="Resume/CV"]').first();
await file.setInputFiles(RESUME); await sleep(3000); log.push('resume uploaded');
await sleep(1000); await page.screenshot({ path: `${plan.dir}/form-filled.png`, fullPage: true });
if (plan.submit) {
  const btn = page.locator('form button[type=submit], form button:has-text("Submit")').last();
  await btn.scrollIntoViewIfNeeded(); await sleep(1500); await btn.click();
  let txt='';
  for (let i=0;i<12;i++){ await sleep(3000); txt=(await page.evaluate(()=>document.body.innerText)).replace(/\s+/g,' '); if(/thanks|thank you|submitted|received|success/i.test(txt)) break; }
  await page.screenshot({ path: `${plan.dir}/confirmation.png`, fullPage: true });
  const i = txt.search(/thanks|thank you|submitted|received|success/i);
  log.push('RESULT: '+(i>=0 ? txt.slice(Math.max(0,i-200), i+300) : 'no success text; url '+page.url()));
}
fs.writeFileSync(`${plan.dir}/notes.txt`, log.join('\n')); console.log(log.join('\n'));
await ctx.close();
