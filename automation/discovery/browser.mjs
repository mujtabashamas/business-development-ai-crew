import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { loadProfile, ws } from '../lib/workspace.mjs';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/opt/google/chrome/chrome',
  '/usr/bin/google-chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);
const chromePath = () => CHROME_CANDIDATES.find((p) => existsSync(p));
export async function openBrowser(opts={}) {
  const profile = process.env.PROFILE || ws('chrome-profile');
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: chromePath(),
    headless: process.env.HEADED ? false : true,
    viewport: { width: 1366, height: 900 },
    args: ['--no-first-run','--no-default-browser-check'],
    acceptDownloads: true,
    ...opts,
  });
  return ctx;
}
// Read the newest Gmail message matching a subject fragment; returns text.
// Account index defaults to profile.gmailAccountIndex (Gmail's /u/N/ number), else 0.
export async function gmailLatest(ctx, query, accountIndex = loadProfile().gmailAccountIndex ?? 0) {
  const page = await ctx.newPage();
  await page.goto(`https://mail.google.com/mail/u/${accountIndex}/#search/${encodeURIComponent(query)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const row = page.locator('tr.zA').first();
  if (!(await row.count())) { await page.close(); return null; }
  await row.click(); await page.waitForTimeout(3000);
  // Gmail groups same-subject mails into a thread; expand all and take the newest (last) message body
  try { const exp = page.locator('[aria-label="Expand all"]'); if (await exp.count()) { await exp.first().click(); await page.waitForTimeout(1500); } } catch {}
  const text = await page.evaluate(() => { const b = [...document.querySelectorAll('.a3s')].filter(e => e.innerText.trim()); return b.length ? b[b.length-1].innerText : document.body.innerText; });
  await page.close();
  return text;
}
