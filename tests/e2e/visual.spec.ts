import { test, expect, useLessonFixtures } from './helpers';

// Design check: compare each page with its approved screenshot (tests/e2e/visual.spec.ts-snapshots).
// Approve a new design with:  npx playwright test visual --update-snapshots
// Live data (event times) and the blinking caret are masked.
const SHOTS = [
  { name: 'home', path: '/' },
  { name: 'docs', path: '/docs' },
  { name: 'articles', path: '/articles' },
  { name: 'article', path: '/articles/07-toggle-or-feel' },
  { name: 'reference-page', path: '/docs/reference/feel-context' },
  { name: 'components', path: '/components' },
  { name: 'component-own', path: '/components/your-own' },
  { name: 'component-dropdown', path: '/components/dropdown', wait: '[data-testid=panel] .bio-properties-panel-header' },
  { name: 'agents', path: '/agents' },
  { name: 'studio', path: '/studio?sample=starter-service-request&mode=extended', wait: '[data-testid=canvas] .fjs-form-field' },
  { name: 'check', path: '/check' },
  { name: 'logic', path: '/logic' },
  { name: 'feel', path: '/feel?example=E05', wait: '[data-testid=feel-truth]' },
  { name: 'learn', path: '/learn', fixtures: true, wait: '[data-testid=track-fx]' },
  { name: 'lesson', path: '/book/90-fixture-studio?track=fx', fixtures: true, wait: '[data-testid=preview] .fjs-form-field' }
] as { name: string; path: string; wait?: string; fixtures?: boolean }[];

for (const s of SHOTS) {
  test(`visual: ${s.name} @mobile`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
    if (s.fixtures) await useLessonFixtures(page);
    await page.goto(s.path);
    await page.waitForLoadState('networkidle');
    if (s.wait) await page.locator(s.wait).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${s.name}.png`, { fullPage: s.name !== 'studio', mask: [page.locator('.events .t')], caret: 'hide' });
  });
}
