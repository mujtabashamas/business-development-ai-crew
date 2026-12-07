// Generic Ashby applier. Usage: node ashby-apply.mjs plan.json
import { openBrowser } from '../discovery/browser.mjs';
import { resumePath } from '../lib/workspace.mjs';
import fs from 'node:fs';
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const RESUME = resumePath(plan.resume);
const ctx = await openBrowser(); const page = await ctx.newPage();
const sleep = (ms) => page.waitForTimeout(ms);
const rnd = (a,b) => a + Math.floor(Math.random()*(b-a));
await page.goto(plan.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(rnd(4000,6000));
await page.mouse.wheel(0, 400); await sleep(1200);
fs.mkdirSync(plan.dir, { recursive: true }); fs.writeFileSync(`${plan.dir}/plan-used.json`, JSON.stringify(plan, null, 1));
const log = [];
async function typeInto(loc, value) {
  await loc.scrollIntoViewIfNeeded(); await loc.click(); await sleep(rnd(300,700));
  await loc.fill(''); await page.keyboard.type(value, { delay: rnd(25,55) }); await sleep(rnd(800,1500));
}
for (const f of plan.text || []) {
  const loc = page.getByLabel(f.label, { exact: false }).first();
  if (!(await loc.count())) { log.push(`MISSING text ${f.label}`); continue; }
  await typeInto(loc, f.value); log.push(`text ${f.label} = ${f.value.slice(0,60)}`);
}
// location combobox (optional)
if (plan.locationText) {
  const lbl = page.locator('label').filter({ hasText: /^Location$/ }).first();
  let inp = null;
  if (await lbl.count()) { const forId = await lbl.getAttribute('for'); inp = forId ? page.locator(`[id="${forId}"]`) : null; if (!inp || !(await inp.count()) || (await inp.evaluate(e=>e.tagName))!=='INPUT') inp = lbl.locator('xpath=following::input[1]'); }
  if (!inp || !(await inp.count())) inp = page.locator('input[placeholder="Start typing..."]').first();
  if (await inp.count()) { await inp.scrollIntoViewIfNeeded(); await inp.click(); await page.keyboard.type(plan.locationText, { delay: rnd(40,80) }); await sleep(2500);
    const opt = page.locator('[role=option]').filter({ hasText: new RegExp(plan.locationText, 'i') }).first();
    if (await opt.count()) { const ot=(await opt.innerText()).slice(0,60); await opt.click(); log.push('location picked: '+ot); } else { log.push('location: no option for '+plan.locationText); await page.keyboard.press('Escape'); }
    await sleep(800);
  } else log.push('MISSING location input');
}
// resume
const resume = page.locator('#_systemfield_resume');
await resume.setInputFiles(RESUME); await sleep(rnd(3000,5000)); log.push('resume uploaded');
for (const yn of plan.yesno || []) {
  const lbl = page.locator('label, legend').filter({ hasText: yn.label }).first();
  if (!(await lbl.count())) { log.push(`MISSING yesno ${yn.label}`); continue; }
  const container = lbl.locator('xpath=ancestor::*[.//button[normalize-space()="Yes"]][1]');
  const btn = container.getByRole('button', { name: yn.value, exact: true }).first();
  await btn.scrollIntoViewIfNeeded(); await btn.click(); await sleep(rnd(700,1400)); log.push(`yesno ${yn.label} = ${yn.value}`);
}
for (const cb of plan.checkboxes || []) {
  let loc = page.getByLabel(cb, { exact: true }).first();
  if (!(await loc.count())) loc = page.locator('input[type=checkbox]').filter({ has: page.locator(`xpath=..//*[contains(normalize-space(.), ${JSON.stringify(cb.slice(0,40))})]`) }).first();
  if (!(await loc.count())) loc = page.locator(`label:has-text(${JSON.stringify(cb.slice(0,40))}) input[type=checkbox], label:has-text(${JSON.stringify(cb.slice(0,40))})`).first();
  if (!(await loc.count())) { log.push(`MISSING checkbox ${cb}`); continue; }
  await loc.scrollIntoViewIfNeeded(); await loc.check({ force: true }); await sleep(rnd(500,1000)); log.push(`checkbox ${cb}`);
}
for (const n of plan.nameChecks || []) {
  const r = await page.evaluate((n) => { const el=document.querySelector(`input[name="${n}"]`); if(!el) return 'missing'; if(el.checked) return 'already'; const lab = el.closest('label') || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.parentElement; (lab||el).scrollIntoView({block:'center'}); (lab||el).click(); if(!el.checked){ el.click(); } return el.checked ? 'checked' : 'unchecked'; }, n);
  await sleep(rnd(500,1000)); log.push(`nameCheck ${n} -> ${r}`);
}
for (const r of plan.radioExact || []) { const loc = page.getByRole('radio', { name: r, exact: true }).first(); if (!(await loc.count())) { log.push('MISSING radioExact '+r); continue; } await loc.scrollIntoViewIfNeeded(); await loc.check({ force: true }); await sleep(rnd(500,1000)); log.push('radioExact '+r); }
for (const r of plan.radioIn || []) {
  const entry = page.locator('.ashby-application-form-field-entry, [class*="_fieldEntry_"]').filter({ hasText: r.label }).first();
  if (!(await entry.count())) { log.push('MISSING radioIn '+r.label); continue; }
  const opt = entry.locator('label').filter({ hasText: new RegExp('^\\s*'+r.value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*$') }).first();
  if (!(await opt.count())) { log.push('MISSING radioIn option '+r.label+' -> '+r.value); continue; }
  await opt.scrollIntoViewIfNeeded(); await opt.click(); await sleep(rnd(600,1200)); log.push('radioIn '+r.label.slice(0,40)+' = '+r.value);
}
for (const r of plan.radios || []) {
  const loc = page.getByLabel(r, { exact: false }).first();
  if (!(await loc.count())) { log.push(`MISSING radio ${r}`); continue; }
  await loc.scrollIntoViewIfNeeded(); await loc.check({ force: true }); await sleep(rnd(500,1000)); log.push(`radio ${r}`);
}
await page.keyboard.press('Escape'); await sleep(1500);
await page.screenshot({ path: `${plan.dir}/form-filled.png`, fullPage: true });
async function wiggle(){ for(let i=0;i<(plan.wiggle||12);i++){ await page.mouse.move(rnd(200,1100), rnd(150,800), {steps: rnd(8,20)}); await sleep(rnd(150,400)); } await page.mouse.wheel(0, rnd(-300,300)); await sleep(rnd(500,1000)); }
await wiggle();
if (plan.submit) {
  const btn = page.getByRole('button', { name: /Submit Application/i }).first();
  const apiLog = [];
  page.on('response', async (r) => { if (/ashbyhq\.com\/api/.test(r.url())) { let b=''; try { b=(await r.text()).slice(0,600);} catch{} apiLog.push(`${r.status()} ${r.url().slice(0,80)} ${b}`); } });
  await btn.scrollIntoViewIfNeeded(); await sleep(rnd(1500,2500)); await btn.click();
  let txt=''; let done=false;
  for (let i=0;i<20;i++){ await sleep(3000); txt=(await page.evaluate(()=>document.body.innerText)).replace(/\s+/g,' '); if(/submitted|thank you|received/i.test(txt)){done=true;break;} if(i===6){ const b2=page.getByRole('button',{name:/Submit Application/i}).first(); if(await b2.count()){ await b2.click(); } } }
  log.push('API: '+apiLog.filter(l=>/submit|Application/i.test(l)).join(' || ').slice(0,1500));
  await page.screenshot({ path: `${plan.dir}/confirmation.png`, fullPage: true });
  const ok = /submitted|thank you|application received|we'?ve received/i.test(txt);
  const bad = /flagged|spam|captcha|verify you are human|error/i.test(txt);
  log.push(`RESULT ok=${ok} bad=${bad} :: ${txt.slice(0,400)}`);
}
fs.writeFileSync(`${plan.dir}/notes.txt`, log.join('\n'));
console.log(log.join('\n'));
await ctx.close();
