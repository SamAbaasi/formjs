import type { Page } from '@playwright/test';
import { test, expect, rng, layoutInvariants } from './helpers';

// Seeded monkey: random clicks, typing, selects and keys on visible controls for a fixed
// time. Same seed → same run, so any failure can be replayed:  MONKEY_SEED=123 npx playwright test monkey
// After every step it checks the page's invariants; on failure it prints the seed, the step
// and the last actions only.
const MS = Number(process.env.MONKEY_MS || 20_000);
const SEED = Number(process.env.MONKEY_SEED || 20261221);

const TARGETS = [
  { path: '/', name: 'home' },
  { path: '/studio?sample=starter-service-request&mode=extended', name: 'studio-extended', studio: true },
  { path: '/studio?sample=incident-work-step&mode=standard', name: 'studio-standard', studio: true },
  { path: '/logic', name: 'logic' },
  { path: '/docs', name: 'docs' }
];

const WORDS = ['critical', 'low', 'closed', '42', '', '=priority = "critical"', '{"a":1}', 'ünïcødé', 'x'.repeat(80), '-1', '2026-12-21'];

async function invariants(page: Page, studio: boolean) {
  const problems: string[] = await page.evaluate((isStudio) => {
    const out: string[] = [];
    if (!document.querySelector('main')) out.push('main is gone');
    if (!document.querySelector('footer.site')) out.push('footer is gone');
    if (isStudio && location.pathname.startsWith('/studio')) {
      const lab = (window as any).__fgLab;
      if (!document.querySelector('[data-testid=canvas] .fjs-editor-container, [data-testid=canvas] .fjs-container')) out.push('editor is not mounted');
      if (lab?.editor) {
        try { JSON.parse(JSON.stringify(lab.getSchema())); } catch (e) { out.push('schema does not serialise'); }
        const panel = document.querySelector('[data-testid=panel]');
        if (panel && panel.querySelectorAll('.bio-properties-panel-group').length === 0) out.push('properties panel is empty');
      }
    }
    return out;
  }, studio);
  return problems;
}

for (const t of TARGETS) {
  test(`monkey: ${t.name}`, async ({ page }, info) => {
    test.setTimeout(MS + 30_000);
    const seed = SEED + t.name.length * 7919;
    const rand = rng(seed);
    const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
    await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
    await page.goto(t.path);
    await page.waitForLoadState('networkidle');
    const log: string[] = [];
    const end = Date.now() + MS;
    let step = 0;
    page.on('dialog', (d) => d.dismiss());
    page.on('download', () => {});
    page.on('filechooser', () => {}); // listening stops the native file dialog
    page.setDefaultTimeout(2500);

    while (Date.now() < end) {
      step++;
      // stay on the site: if a click left the app, go back to the start page
      if (!page.url().startsWith(info.project.use.baseURL!)) { await page.goto(t.path); log.push('back to start'); }
      const handles = await page.locator('main button:visible, main a[href^="/"]:not([href$=".md"]):not([href$=".txt"]):not([href$=".json"]):visible, main [role=tab]:visible, main input:visible:not([type=file]), main select:visible, main textarea:visible, main [contenteditable=true]:visible, main .fjs-element:visible, main .fjs-palette-field:visible, main .bio-properties-panel-group-header:visible').all();
      if (!handles.length) { await page.goto(t.path); continue; }
      const el = pick(handles);
      const desc = await el.evaluate((e: Element) => `${e.tagName.toLowerCase()}${(e as HTMLElement).dataset.testid ? '[' + (e as HTMLElement).dataset.testid + ']' : ''} "${((e as HTMLElement).innerText || (e as HTMLInputElement).name || '').replace(/\s+/g, ' ').slice(0, 24)}"`).catch(() => 'detached');
      const tag = await el.evaluate((e: Element) => e.tagName.toLowerCase() + ':' + ((e as HTMLInputElement).type || '') + ':' + (e as HTMLElement).isContentEditable).catch(() => '');
      try {
        if (tag.startsWith('select')) {
          const opts = await el.locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
          const v = pick(opts); await el.selectOption(v, { timeout: 600 }); log.push(`select ${desc} = ${v}`);
        } else if (tag.startsWith('textarea') || (tag.startsWith('input') && !/checkbox|radio|button|submit/.test(tag)) || tag.endsWith(':true')) {
          const w = pick(WORDS); await el.fill(w, { timeout: 600 }).catch(async () => { await el.click({ timeout: 600 }); await page.keyboard.type(w); }); log.push(`type ${desc} "${w.slice(0, 20)}"`);
        } else if (rand() < 0.08) {
          const key = pick(['Escape', 'Tab', 'Enter', 'Delete', 'Control+z', 'Meta+z']); await page.keyboard.press(key); log.push(`key ${key}`);
        } else {
          await el.click({ timeout: 600 }); log.push(`click ${desc}`);
        }
      } catch {
        log.push(`(skip) ${desc}`);
      }
      await page.waitForTimeout(40);
      const problems = await invariants(page, !!t.studio).catch((e) => ['page crashed: ' + String(e).slice(0, 80)]);
      if (problems.length) {
        throw new Error(`seed ${seed} step ${step}: ${problems.join('; ')} | last: ${log.slice(-3).join(' → ')}`);
      }
    }
    if (page.url().startsWith(info.project.use.baseURL!)) await layoutInvariants(page);
    expect(step).toBeGreaterThan(10);
  });
}
