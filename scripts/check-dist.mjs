// Checks the built site the way a visitor and a crawler get it: `node scripts/check-dist.mjs <origin + base>`.
// Without JavaScript every page must show its own title and text; with it, the live page must replace the text without errors.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const at = (process.argv[2] || 'http://127.0.0.1:4391/formjs').replace(/\/$/, '');
const all = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/[^/]+\/[^/]+\/([^<]*)<\/loc>/g)].map((m) => m[1]);
const sample = [...new Set(['', 'issues/', 'learn/', 'feel/', 'studio/', 'check/', 'components/', 'components/your-own/', ...all.filter((_, i) => i % 12 === 0)])];
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const problems = [];
const titles = new Map();
const off = await browser.newContext({ javaScriptEnabled: false });
const on = await browser.newContext();
await Promise.all([0, 1, 2, 3].map(async (w) => {
  const a = await off.newPage(); const b = await on.newPage();
  let errors = [];
  b.on('pageerror', (e) => errors.push(e.message)); b.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const r of sample.filter((_, i) => i % 4 === w)) {
    await a.goto(`${at}/${r}`);
    const text = (await a.locator('main').innerText()).length; const title = await a.title();
    if (text < 60) problems.push(`${r}: ${text} characters without JavaScript`);
    if (titles.has(title)) problems.push(`${r}: same title as ${titles.get(title)}`);
    titles.set(title, r);
    errors = [];
    await b.goto(`${at}/${r}`);
    await b.waitForFunction(() => !document.querySelector('[data-static], [data-testid=page-static], [data-testid=page-loading], [data-testid=doc-loading]'), null, { timeout: 15000 }).catch(() => problems.push(`${r}: the live page did not appear`));
    if (errors.length) problems.push(`${r}: ${errors[0].slice(0, 160)}`);
    if ((await b.title()) !== title) problems.push(`${r}: the title changed to "${await b.title()}"`);
  }
}));
await browser.close();
console.log(problems.length ? problems.join('\n') : `check-dist: ${sample.length} of ${all.length} pages ok, with and without JavaScript`);
process.exit(problems.length ? 1 : 0);
