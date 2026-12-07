import { openBrowser } from './browser.mjs';
const ctx = await openBrowser(); const page = await ctx.newPage();
await page.goto(process.argv[2], { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.waitForTimeout(6000);
for (const id of process.argv.slice(3)) {
  const l = page.locator('#'+id).first(); await l.scrollIntoViewIfNeeded(); await l.click(); await page.waitForTimeout(800);
  const opts = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].filter(e=>e.offsetParent!==null && !e.closest('.iti')).map(e=>e.innerText.trim()).filter(Boolean));
  console.log(id, JSON.stringify([...new Set(opts)]).slice(0,500)); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
}
await ctx.close();
