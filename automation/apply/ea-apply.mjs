import { openBrowser, openEasyApply, modalInfo, clickText, S } from './ea-lib.mjs';
import fs from 'node:fs';
import { basename } from 'node:path';
import { loadProfile, resumePath, runDir } from '../lib/workspace.mjs';
const P = loadProfile();
const RESUME = resumePath();
const RESUME_NAME = basename(RESUME);
const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const id = process.argv[2]; const slug = process.argv[3]; const answersPath = process.argv[4];
const answers = answersPath ? JSON.parse(fs.readFileSync(answersPath,'utf8')) : {};
const outDir = runDir(slug);
const ctx = await openBrowser(); const page = await ctx.newPage();
if (!(await openEasyApply(page,id))) { console.log('FAILED to open modal'); await page.screenshot({path:`${outDir}/open-failed.png`}); await ctx.close(); process.exit(1); }
const log=[];
async function fillStep(info){
  for (const f of info.fields){
    const label=f.label.toLowerCase();
    if (f.tag==='SELECT' && label.startsWith('email')) { await page.selectOption(`#${CSS_escape(f.id)}`, {label:P.linkedinEmail || P.email}); log.push('Email='+(P.linkedinEmail || P.email)); continue; }
    if (f.tag==='SELECT' && label.startsWith('phone country')) { const pc = `${P.phone.country} (${P.phone.countryCode})`; if (f.value!==P.phone.isoCode) { await page.selectOption(`#${CSS_escape(f.id)}`, {label:pc}); } log.push('Phone country='+pc); continue; }
    if (f.type==='tel' || label.startsWith('phone')) { await page.fill(`#${CSS_escape(f.id)}`, P.phone.national); log.push('Phone=set'); continue; }
    // custom answers by label substring
    const key = Object.keys(answers).filter(k=>k!=='__clicks').find(k=>label.includes(k.toLowerCase()));
    if (key!==undefined){
      const v=answers[key];
      if (f.tag==='SELECT') { await page.selectOption(`#${CSS_escape(f.id)}`, {label:v}); }
      else if (f.type==='radio') { const want = String(v).toLowerCase(); const lab = (await page.locator(`label[for="${f.id}"]`).innerText().catch(()=>'')).toLowerCase(); if (lab===want || lab.startsWith(want)) await page.check(`#${CSS_escape(f.id)}`); }
      else if (f.type==='checkbox') { if (v===true) await page.check(`#${CSS_escape(f.id)}`); }
      else { await page.fill(`#${CSS_escape(f.id)}`, String(v)); }
      log.push(`${f.label}=${v}`); continue;
    }
    if (f.required && !f.value && f.type!=='radio' && f.type!=='checkbox') { console.log('UNANSWERED REQUIRED:', JSON.stringify(f)); return false; }
  }
  return true;
}
function CSS_escape(s){ return s.replace(/([^a-zA-Z0-9_-])/g,'\\$1'); }
let uploaded=false;
for (let step=0; step<10; step++){
  const info = await modalInfo(page);
  if (!info) { console.log('modal gone at step',step); break; }
  console.log(`--- step ${step}: buttons ${info.buttons.join('|')}\nTEXT: ${info.text.replace(/\n+/g,' | ').slice(0,3000)}`);
  for (const t of (answers.__clicks||[])) { if (info.text.includes(t)) { const ok = await clickText(page, t); if (ok) { log.push('clicked option: '+t); await page.waitForTimeout(400); } } }
  if (info.buttons.includes('Upload resume') && new RegExp(escRe(RESUME_NAME)).test(info.text)) { uploaded=true; log.push('Resume selected: '+RESUME_NAME+' (already on LinkedIn, default selection)'); }
  if (!uploaded && info.buttons.includes('Upload resume')) {
    let fi = page.locator('input[type=file]');
    console.log('file inputs before', await fi.count());
    if (await fi.count()) { await fi.last().setInputFiles(RESUME); }
    else {
      const fcP = page.waitForEvent('filechooser',{timeout:15000}).catch(()=>null);
      await clickText(page,'Upload resume'); await page.waitForTimeout(1500);
      const fc = await fcP;
      if (fc) await fc.setFiles(RESUME);
      else { fi = page.locator('input[type=file]'); console.log('file inputs after click', await fi.count()); if (await fi.count()) await fi.last().setInputFiles(RESUME); else { await page.screenshot({path:`${outDir}/upload-failed.png`}); throw new Error('no file input'); } }
    }
    await page.waitForTimeout(6000); uploaded=true;
    const rt = await modalInfo(page); console.log('after upload, modal mentions canonical file:', new RegExp(escRe(RESUME_NAME)).test(rt.text), '| errors:', rt.errors.join('|')); log.push('Resume uploaded: '+RESUME_NAME);
  }
  const ok = await fillStep(await modalInfo(page));
  if (!ok) { await page.screenshot({path:`${outDir}/blocked-step${step}.png`}); console.log('BLOCKED'); await clickText(page,'Dismiss'); fs.writeFileSync(`${outDir}/notes.txt`, 'BLOCKED at step '+step+'\n'+log.join('\n')); await ctx.close(); process.exit(2); }
  await page.waitForTimeout(1500);
  const info2 = await modalInfo(page);
  if (info2.buttons.includes('Submit application')) {
    await page.screenshot({path:`${outDir}/form-filled.png`, fullPage:false});
    const modalText = info2.text;
    fs.writeFileSync(`${outDir}/review-text.txt`, modalText);
    if (process.env.DRY) { console.log('DRY RUN, not submitting'); break; }
    await clickText(page,'Submit application'); await page.waitForTimeout(6000);
    await page.screenshot({path:`${outDir}/confirmation.png`});
    const after = await page.evaluate(()=>document.body.innerText.match(/[^\n]*(application was sent|Application submitted|applied|Your application)[^\n]*/i)?.[0] || '');
    console.log('AFTER SUBMIT:', after);
    const post = await modalInfo(page);
    console.log('POST MODAL:', post?.text.slice(0,300).replace(/\n+/g,' | '));
    log.push('Submitted at '+new Date().toLocaleString('en-GB',{timeZone:'Asia/Karachi'})+' PKT; confirmation: '+(after||post?.heading||'see screenshot'));
    break;
  }
  const nextName = ['Next','Review','Continue to next step'].find(n=>info2.buttons.includes(n));
  if (!nextName) { console.log('no next button'); break; }
  await clickText(page,nextName); await page.waitForTimeout(3000);
  const chk = await modalInfo(page);
  if (chk?.errors.length) { console.log('ERRORS', chk.errors); await page.screenshot({path:`${outDir}/errors-step${step}.png`}); fs.writeFileSync(`${outDir}/notes.txt`,'ERRORS '+chk.errors.join('|')+'\n'+log.join('\n')); await ctx.close(); process.exit(3); }
}
fs.writeFileSync(`${outDir}/notes.txt`, log.join('\n'));
console.log(log.join('\n'));
await ctx.close();
