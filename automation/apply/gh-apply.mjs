import { openBrowser, gmailLatest } from '../discovery/browser.mjs';
import { loadProfile, resumePath } from '../lib/workspace.mjs';
const P = loadProfile();
import fs from 'node:fs';
const S = process.env.S, SUBMIT = process.env.SUBMIT === '1';
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const R = plan.runDir; fs.mkdirSync(R, { recursive: true });
const RESUME = resumePath(plan.resume);
const ctx = await openBrowser(); const page = await ctx.newPage();
const w = (ms=1500) => page.waitForTimeout(ms);
await page.goto(plan.url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await w(6000);
async function typeField(sel, val) { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded(); await l.click(); await l.fill(''); await l.type(val, { delay: 20 }); await w(600); }
async function selectOption(inputSel, text) { // react-select style
  const l = page.locator(inputSel).first(); await l.scrollIntoViewIfNeeded(); await l.click(); await w(500);
  await l.type(text, { delay: 25 }); await w(1200);
  const opt = page.locator('[role=option]:not(.iti *)').filter({ visible: true }).filter({ hasText: new RegExp('^'+text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$') }).first();
  if (await opt.count()) await opt.click(); else await page.keyboard.press('Enter');
  await w(600);
  return await l.evaluate(e => e.closest('[class*=control]')?.innerText || e.closest('div')?.parentElement?.innerText || '').catch(()=> '');
}
await typeField('#first_name', P.firstName); await typeField('#last_name', P.lastName);
if (await page.locator('#preferred_name').count()) await typeField('#preferred_name', P.preferredName || P.firstName);
await typeField('#email', plan.email || P.email);
if (await page.locator('#country').count()) console.log('country ->', await selectOption('#country', P.phone.country));
if (await page.locator('#phone').count()) await typeField('#phone', P.phone.display);
// location autocomplete
if (await page.locator('#candidate-location').count()) {
await typeField('#candidate-location', P.city); await w(2500);
const sugg = page.locator('[role=option], [role=listbox] li, ul[class*=autocomplete] li, [class*=suggestion]').filter({ hasText: new RegExp(P.city, 'i') }).first();
if (await sugg.count()) { await sugg.click(); console.log('location suggestion picked'); } else { await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); console.log('location: arrow+enter'); }
await w(800);
console.log('location value:', await page.locator('#candidate-location').inputValue());
} else console.log('no location field');
await page.locator('#resume').setInputFiles(RESUME); await w(4000);
if (plan.coverLetter) {
  const manual = page.locator('button:has-text("Enter manually")').filter({ visible: true }).last();
  if (await manual.count()) { await manual.click(); await w(1000); const ta = page.locator('#cover_letter_text, textarea[id*=cover]').first(); if (await ta.count()) { await ta.fill(plan.coverLetter); console.log('cover letter entered'); } else console.log('NO cover textarea'); }
}
for (const q of plan.questions || []) {
  const sel = `#${q.id}`;
  if (!(await page.locator(sel).count())) { console.log('MISSING', q.id); continue; }
  if (q.type === 'select') { const got = await selectOption(sel, q.value); console.log('Q', q.id, '=>', q.value, '| shows:', got.slice(0,80)); }
  else { await typeField(sel, q.value); console.log('Q', q.id, '=>', q.value.slice(0,60)); }
}
for (const id of plan.checkboxes || []) { const c = page.locator('#'+id.replace(/([^a-zA-Z0-9_-])/g,'\\$1')).first(); if (await c.count()) { await c.scrollIntoViewIfNeeded(); await c.check({ force: true }); console.log('checkbox', id); } else console.log('MISSING checkbox', id); }
for (const [id, val] of Object.entries(plan.eeo || {})) { if (await page.locator('#'+id).count()) { await selectOption('#'+id, val); console.log('EEO', id, val); } }
await page.screenshot({ path: `${R}/form-filled.png`, fullPage: true });
const readCode = async () => { const mail = await gmailLatest(ctx, 'security code', plan.gmailIndex ?? 3).catch(()=>null); const m = mail && (mail.match(/application:\s*\n+\s*([A-Za-z0-9]{8})\s*\n/) || mail.match(/^\s*([A-Za-z0-9]{8})\s*$/m)); return m ? m[1] : null; };
if (SUBMIT) {
  const preCode = await readCode(); console.log('preCode?', !!preCode);
  await page.locator('button:has-text("Submit application")').first().click(); await w(8000);
  let body = await page.evaluate(() => document.body.innerText);
  if (/security code|verification code|verify your email/i.test(body)) {
    console.log('security code requested');
    let code = null;
    for (let attempt = 0; attempt < 8 && !code; attempt++) {
      await w(15000);
      const c = await readCode(); if (c && c !== preCode) code = c;
      console.log('attempt', attempt, 'new code?', !!code);
    }
    if (code) {
      const boxes = page.locator('input[type=text][maxlength="1"], input[autocomplete="one-time-code"], input[name*=security], input[id*=security]');
      const nb = await boxes.count(); console.log('code boxes', nb);
      if (nb > 1) { await boxes.first().click(); await page.keyboard.type(code, { delay: 80 }); }
      else if (nb === 1) { await boxes.first().fill(code); }
      else { const inp = page.locator('input').filter({ visible: true }).last(); await inp.click(); await page.keyboard.type(code, { delay: 80 }); }
      await w(1000);
      await page.locator('button:has-text("Submit application"), button:has-text("Verify")').filter({ visible: true }).first().click(); await w(8000);
    }
    body = await page.evaluate(() => document.body.innerText);
  }
  console.log('after submit url', page.url()); console.log(body.split('\n').filter(s=>s.trim()).slice(0,12).join(' | '));
  await page.screenshot({ path: `${R}/confirmation.png`, fullPage: true });
}
await ctx.close();
