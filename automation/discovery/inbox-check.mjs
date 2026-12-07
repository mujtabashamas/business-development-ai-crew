import { openBrowser } from './browser.mjs';
const ctx = await openBrowser(); const page = await ctx.newPage();
const q = 'newer_than:2d (application OR applying OR interview OR "thank you for" OR candidate OR assessment OR "next steps") -from:me';
for (const i of [0,1,2,3]) {
  try {
    await page.goto(`https://mail.google.com/mail/u/${i}/#search/${encodeURIComponent(q)}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(7000);
    const acct = (await page.title()).split(' - ').slice(-2,-1)[0];
    const rows = await page.evaluate(() => [...document.querySelectorAll('div[role=main] tr.zA')].slice(0,40).map(r => r.innerText.replace(/\s+/g,' ').slice(0,190)));
    console.log(`\n== u/${i} ${acct} (${rows.length})`); rows.forEach(r => console.log(' -', r));
  } catch (e) { console.log('u/'+i, 'ERR', e.message.slice(0,80)); }
}
await ctx.close();
