import type { Page } from '@playwright/test';
import { test, expect, rng, layoutInvariants, useLessonFixtures } from './helpers';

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
  { path: '/check', name: 'check', sample: true },
  { path: '/logic', name: 'logic' },
  { path: '/feel?example=E05', name: 'feel' },
  { path: '/docs', name: 'docs' },
  { path: '/articles', name: 'articles' },
  { path: '/articles/07-toggle-or-feel', name: 'article' },
  { path: '/docs/reference/feel-context', name: 'reference-page' },
  { path: '/components', name: 'components' },
  { path: '/components/your-own', name: 'component-own' },
  { path: '/components?form=report-a-claim', name: 'whole-form', inside: '[data-testid=own-whole]' },
  { path: '/components?show=All', name: 'all-ready', inside: '.ow-live' },
  { path: '/components/your-own?take=plan-builder', name: 'component-ready' },
  { path: '/components/dropdown?v=cascade', name: 'component-dropdown' },
  { path: '/components/attachment', name: 'component-attachment' },
  { path: '/components/dynamic-list?v=nested', name: 'component-list' },
  { path: '/components/table', name: 'component-table' },
  { path: '/components/grid', name: 'component-grid' },
  { path: '/components/image-annotation', name: 'component-annotate' },
  { path: '/issues', name: 'issues' },
  { path: '/learn', name: 'learn', fixtures: true },
  { path: '/book/90-fixture-studio?track=fx', name: 'lesson-studio', fixtures: true },
  { path: '/book/91-fixture-feel?track=feel', name: 'lesson-feel', fixtures: true },
  { path: '/book/33-required-static-to-fx?track=fx', name: 'real-lesson-33' },
  { path: '/book/34-disabled-vs-read-only?track=fx', name: 'real-lesson-34' },
  { path: '/book/35-hide-native-vs-custom-rule?track=fx', name: 'real-lesson-35' },
  { path: '/logic', name: 'ask-my-form', ask: true }
] as { path: string; name: string; studio?: boolean; fixtures?: boolean; ask?: boolean; sample?: boolean; inside?: string }[];

const WORDS = ['critical', 'low', 'closed', '42', '', '=priority = "critical"', '{"a":1}', 'ünïcødé', 'x'.repeat(80), '-1', '2026-12-21'];

async function invariants(page: Page, studio: boolean) {
  const problems: string[] = await page.evaluate((isStudio) => {
    const out: string[] = [];
    if (!document.querySelector('main')) out.push('main is gone');
    if (!document.querySelector('footer.site')) out.push('footer is gone');
    if (location.pathname.startsWith('/book/') && document.querySelector('[data-testid=lesson]')) {
      if (!document.querySelector('[data-testid=lesson-steps] li')) out.push('lesson steps are gone');
      if (!document.querySelector('.lesson-lab-body .lab')) out.push('lesson lab is gone');
    }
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
    if (t.fixtures) await useLessonFixtures(page);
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
      if (!page.url().startsWith(info.project.use.baseURL!)) { await page.goto(t.path, { timeout: 15_000 }); log.push('back to start'); }
      if (t.ask) {
        // stay in the panel, with a form open
        if (!(await page.getByTestId('ask').count())) { await page.getByTestId('ask-float').click(); log.push('open Ask'); }
        if (!(await page.getByTestId('ask-tab-form').getAttribute('aria-selected').then((a) => a === 'true'))) await page.getByTestId('ask-tab-form').click();
        if (await page.getByTestId('form-sample').isVisible().catch(() => false)) await page.getByTestId('form-sample').click();
      }
      // the Check page is about an open form
      if (t.sample && await page.getByTestId('form-sample').isVisible().catch(() => false)) await page.getByTestId('form-sample').click().catch(() => {});
      const inside = t.ask ? '.ask button:visible, .ask input:visible:not([type=file]), .ask select:visible, .ask summary:visible, .ask .fr-list li:visible, .ask .fjs-element:visible' : t.inside ? ['button', 'input', 'select', 'textarea', '[role=button]', '[role=slider]', 'summary'].map((x) => `${t.inside} ${x}:visible${x === 'input' ? ':not([type=file])' : ''}`).join(', ') : '';
      const handles = await page.locator(inside || 'main button:visible, main a[href^="/"]:not([href$=".md"]):not([href$=".txt"]):not([href$=".json"]):visible, main [role=tab]:visible, main input:visible:not([type=file]), main select:visible, main textarea:visible, main [contenteditable=true]:visible, main .fjs-element:visible, main .fjs-palette-field:visible, main .bio-properties-panel-group-header:visible').all();
      if (!handles.length) { await page.goto(t.path, { timeout: 15_000 }); log.push('no controls: back to start'); continue; }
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
