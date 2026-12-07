import { openBrowser } from '../discovery/browser.mjs';
import { SCRATCH } from '../lib/workspace.mjs';
export const S = SCRATCH;
export async function clickText(page, text) {
  const box = await page.evaluate((text) => {
    const els=[...document.querySelectorAll('button, span, a, label, p, div')].filter(e=>e.innerText && e.innerText.trim()===text && e.getClientRects().length);
    const e=els.pop(); if(!e) return null; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};
  }, text);
  if (!box) return false;
  await page.mouse.click(box.x, box.y); return true;
}
export async function openEasyApply(page, id) {
  await page.goto(`https://www.linkedin.com/jobs/view/${id}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  await page.getByRole('button', { name: /Easy Apply/ }).first().click();
  for (let i=0;i<10;i++){
    await page.waitForTimeout(2000);
    if (await clickText(page,'Continue applying')) { await page.waitForTimeout(4000); }
    if (await page.locator('h2:has-text("Apply to")').count()) {
      for (let j=0;j<15;j++){ const inf=await modalInfo(page); if (inf && inf.buttons.some(b=>/Next|Submit application|Review/.test(b))) return true; await page.waitForTimeout(1000); }
      return true;
    }
  }
  return false;
}
export async function modalInfo(page) {
  return await page.evaluate(() => {
    const h = [...document.querySelectorAll('h2')].find(x=>/Apply to|application/i.test(x.innerText));
    if (!h) return null;
    let m=h; while (m.parentElement && !(getComputedStyle(m).position==='fixed' || m.getAttribute('role')==='dialog')) m=m.parentElement;
    const labelOf = (e) => { let t=''; if (e.id) t = m.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.innerText||''; if(!t){ const fs=e.closest('fieldset'); t=fs?.querySelector('legend')?.innerText||''; } if(!t){ t=e.closest('label')?.innerText||e.getAttribute('aria-label')||''; } if(!t && (e.type==='radio'||e.type==='checkbox')){ const sib=e.nextElementSibling||e.parentElement; t=(sib?.innerText||'')+' <<'+(e.closest('fieldset')?.querySelector('legend, span')?.innerText||e.parentElement?.parentElement?.previousElementSibling?.innerText||'')+'>>'; } return t.replace(/\s+/g,' ').trim().slice(0,200); };
    const fields=[...m.querySelectorAll('input,select,textarea')].filter(e=>e.type!=='hidden').map(e=>({tag:e.tagName,type:e.type,id:e.id,name:e.name,required:e.required||e.getAttribute('aria-required')==='true',value:(e.value||'').slice(0,60),checked:e.checked,label:labelOf(e),opts:e.tagName==='SELECT'?[...e.options].map(o=>o.text):undefined}));
    const buttons=[...m.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean);
    const errors=[...m.querySelectorAll('[role=alert], .artdeco-inline-feedback--error, [id$="-error"]')].map(e=>e.innerText.trim()).filter(t=>t && !/uploaded successfully/i.test(t));
    return { heading:h.innerText, text:m.innerText.slice(0,6000), fields, buttons, errors };
  });
}
export async function dumpSteps(page, id, maxSteps=8) {
  for (let step=0; step<maxSteps; step++){
    const info = await modalInfo(page);
    console.log(`--- step ${step}: ${info?.heading}\nTEXT: ${info?.text.replace(/\n+/g,' | ').slice(0,700)}`);
    for (const f of info?.fields||[]) console.log('  F', JSON.stringify(f));
    console.log('  BUTTONS', info?.buttons.join(' | '), '\n  ERRORS', info?.errors.join(' || '));
    await page.screenshot({path:`${S}/ea-${id}-${step}.png`});
    if (!info) break;
    if (info.buttons.includes('Submit application') || info.errors.length) break;
    const nextName = ['Next','Review','Continue to next step'].find(n=>info.buttons.includes(n));
    if (!nextName) break;
    await clickText(page, nextName); await page.waitForTimeout(3000);
  }
}
export { openBrowser };
