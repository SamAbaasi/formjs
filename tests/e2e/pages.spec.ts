import AxeBuilder from '@axe-core/playwright';
import { test, expect, layoutInvariants, expectOnlyChanged, useLessonFixtures } from './helpers';

const PAGES = ['/', '/docs', '/agents', '/check', '/logic', '/feel', '/learn', '/articles', '/articles/07-toggle-or-feel', '/docs/reference/feel-context', '/components', '/components/your-own'];

for (const path of PAGES) {
  test(`page ${path} renders with footer and no layout problems @mobile`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('main')).not.toBeEmpty();
    await expect(page.locator('footer.site')).toContainText('Made with love by Sami');
    await expect(page.locator('footer.site')).toContainText('The zakat of knowledge is spreading it.');
    await expect(page.locator('footer.site')).toContainText('Imam Ali ibn Abi Talib');
    await layoutInvariants(page);
  });
}

test('the star link sits between Ask and For agents and keeps the top bar on one row', async ({ page }) => {
  await page.goto('/');
  const star = page.getByRole('link', { name: 'Star this repo on GitHub' });
  await expect(star).toHaveAttribute('href', 'https://github.com/SamAbaasi/formjs');
  for (const width of [1440, 1240, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 700 });
    const [brand, ask, link, agents] = await Promise.all([page.locator('.topbar .brand'), page.getByTestId('ask-open'), star, page.getByTestId('agent-link')].map((l) => l.boundingBox()));
    expect(ask!.x + ask!.width, `${width}: Ask is left of the star`).toBeLessThanOrEqual(link!.x);
    expect(link!.x + link!.width, `${width}: the star is left of For agents`).toBeLessThanOrEqual(agents!.x);
    expect(Math.abs(brand!.y + brand!.height / 2 - (link!.y + link!.height / 2)), `${width}: same row as the name`).toBeLessThan(8);
  }
  // on a computer the menu is on that row, too
  for (const width of [1440, 1356, 1355, 1271, 1270, 1191, 1190, 1081, 1080, 1024]) {
    await page.setViewportSize({ width, height: 700 });
    expect((await page.locator('.topbar').boundingBox())!.height, `${width}: one row`).toBeLessThan(62);
  }
});

test('main navigation moves between pages without reloading the app', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => ((window as any).__spaMarker = 1));
  for (const [name, testid] of [['Reference', 'docs-index'], ['Articles', 'articles-index'], ['Learn', 'learn'], ['Check', 'check-page'], ['Logic', 'logic'], ['Studio', 'studio']]) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
    await expect(page.getByTestId(testid)).toBeVisible();
  }
  await page.getByTestId('agent-link').click();
  await expect(page.getByTestId('doc-page')).toBeVisible();
  await page.goBack();
  expect(await page.evaluate(() => (window as any).__spaMarker)).toBe(1);
  await expect(page.getByTestId('studio')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('logic')).toBeVisible();
});

test('unknown route shows a not-found page', async ({ page }) => {
  await page.goto('/nope-not-here');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('agent docs: llms.txt, index.json and every Markdown file are served and consistent', async ({ page, request }) => {
  const llms = await request.get('/llms.txt');
  expect(llms.ok()).toBeTruthy();
  const llmsText = await llms.text();
  expect(llmsText).toMatch(/^# Form\.js Field Guide/);
  const index = await (await request.get('/docs/index.json')).json();
  expect(index.count).toBe(index.docs.length);
  const ids = new Set(index.docs.map((d: any) => d.id));
  for (const d of index.docs) {
    expect(d.sources.length, `${d.id} sources`).toBeGreaterThan(0);
    for (const r of d.related || []) expect(ids.has(r), `${d.id} → ${r}`).toBe(true);
    const md = await request.get(d.md);
    expect(md.ok(), d.md).toBeTruthy();
    const text = await md.text();
    expect(text.startsWith('---\n'), `${d.md} keeps its frontmatter`).toBe(true);
    expect(text).toContain(`id: ${d.id}`);
    expect(llmsText).toContain(d.md);
  }
  const full = await (await request.get('/llms-full.txt')).text();
  expect((full.match(/<!-- doc: /g) || []).length).toBe(index.docs.length);
  const search = await (await request.get('/docs/search.json')).json();
  expect(search.chunks.length).toBeGreaterThanOrEqual(index.docs.length);
});

test('a doc page shows its sources and links its Markdown', async ({ page }) => {
  await page.goto('/agents');
  await expect(page.getByTestId('doc-page')).toBeVisible();
  await expect(page.getByTestId('doc-sources')).toContainText('decision');
  const mdLink = page.getByTestId('doc-sources').getByRole('link', { name: '/docs/agents.md' });
  await expect(mdLink).toHaveAttribute('href', /\/docs\/agents\.md$/);
});

test('docs index links open docs; clicking one changes only the page body', async ({ page }) => {
  await page.goto('/docs');
  const first = page.getByTestId('docs-index').locator('.doclist a').first();
  await expectOnlyChanged(page, ['page'], () => first.click());
  await expect(page.getByTestId('doc-page')).toBeVisible();
});

for (const path of ['/', '/docs', '/agents', '/logic', '/feel?example=E05', '/learn', '/book/91-fixture-feel', '/book/92-fixture-inspector', '/articles', '/articles/07-toggle-or-feel', '/docs/reference/feel-context', '/components', '/components/your-own', '/components/dropdown?v=large', '/components/attachment', '/components/datetime', '/components/radio-checklist', '/components/table', '/components/grid', '/components/image-annotation', '/issues']) {
  test(`accessibility: no serious or critical issues on ${path}`, async ({ page }) => {
    await useLessonFixtures(page);
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    if (path === '/components') await page.locator('.car-damage').waitFor();
    else if (path === '/components/your-own') await page.getByTestId('own-page').getByRole('button').first().waitFor();
    else if (path.startsWith('/components/')) await page.getByTestId('preview').locator('.fjs-form-field').first().waitFor();
    // The Properties Panel is form-js's own markup (checked in the Studio test below); our fields are checked.
    const result = await new AxeBuilder({ page }).exclude('[data-testid="panel"]').analyze();
    const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target}`);
    expect(bad, 'axe: ' + bad.join(', ')).toEqual([]);
  });
}

test('accessibility: the Studio shell (outside Form.js internals) has no serious issues', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
  await page.goto('/studio?mode=standard');
  await page.getByTestId('canvas').locator('.fjs-form-field').first().waitFor();
  const result = await new AxeBuilder({ page }).exclude('[data-region="palette"]').exclude('[data-region="canvas"]').exclude('[data-region="panel"]').exclude('[data-testid="preview"]').analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  expect(bad, 'axe: ' + bad.join(', ')).toEqual([]);
});

test('accessibility: a studio lesson (outside Form.js internals) has no serious issues', async ({ page }) => {
  await useLessonFixtures(page);
  await page.goto('/book/90-fixture-studio');
  await page.getByTestId('preview').locator('.fjs-form-field').first().waitFor();
  const result = await new AxeBuilder({ page }).exclude('[data-region="canvas"]').exclude('[data-region="panel"]').exclude('[data-testid="preview"]').analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  expect(bad, 'axe: ' + bad.join(', ')).toEqual([]);
});
