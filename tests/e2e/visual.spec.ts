import { test, expect } from './helpers';

// Design check: compare each page with its approved screenshot (tests/e2e/visual.spec.ts-snapshots).
// Approve a new design with:  npx playwright test visual --update-snapshots
// Live data (event times) and the blinking caret are masked.
const SHOTS = [
  { name: 'home', path: '/' },
  { name: 'docs', path: '/docs' },
  { name: 'agents', path: '/agents' },
  { name: 'studio', path: '/studio?sample=starter-service-request&mode=extended', wait: '[data-testid=canvas] .fjs-form-field' },
  { name: 'logic', path: '/logic' }
];

for (const s of SHOTS) {
  test(`visual: ${s.name} @mobile`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
    await page.goto(s.path);
    await page.waitForLoadState('networkidle');
    if (s.wait) await page.locator(s.wait).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${s.name}.png`, { fullPage: s.name !== 'studio', mask: [page.locator('.events .t')], caret: 'hide' });
  });
}
