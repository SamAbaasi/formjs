// Common issues: the list (search by error text, filter by area) and one issue page.
// Reads the real index, so it checks whatever issues are published.
import { readFileSync } from 'node:fs';
import { test, expect, layoutInvariants } from './helpers';

const index = JSON.parse(readFileSync(new URL('../../public/docs/index.json', import.meta.url), 'utf8')).docs as any[];
const issues = index.filter((d) => d.kind === 'issue').sort((a, b) => a.order - b.order);
const slug = (d: any) => d.id.replace(/^issue\//, '');

test('issues: every published issue is listed; area filter and search narrow the list @mobile', async ({ page }) => {
  test.skip(!issues.length, 'no issues published yet');
  await page.goto('/issues');
  const cards = page.locator('.issue-card');
  await expect(cards).toHaveCount(issues.length);
  const area = issues[0].area as string;
  const areaId = area.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  await page.getByTestId(`area-${areaId}`).click();
  await expect(cards).toHaveCount(issues.filter((d) => d.area === area).length);
  await page.getByTestId('area-all').click();
  // a word from the first issue's symptom finds it
  const word = (issues[0].symptom as string).split(/\W+/).filter((w) => w.length > 5)[0];
  await page.getByTestId('issues-search').fill(word);
  await expect(page.getByTestId(`issue-${slug(issues[0])}`)).toBeVisible();
  await page.getByTestId('issues-search').fill('zzzz-no-such-error');
  await expect(page.getByTestId('issues-empty')).toBeVisible();
  await page.getByTestId('issues-empty').getByRole('button', { name: 'Show all' }).click();
  await expect(cards).toHaveCount(issues.length);
  await layoutInvariants(page);
});

test('issue page: symptom, the three sections, sources and next', async ({ page }) => {
  test.skip(!issues.length, 'no issues published yet');
  await page.goto('/issues');
  await page.getByTestId(`issue-${slug(issues[0])}`).click();
  await expect(page.getByTestId('issue-page')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(issues[0].title);
  await expect(page.getByTestId('issue-symptom')).toContainText(issues[0].symptom.slice(0, 20));
  for (const h of ['What you see', 'Why it happens', 'The fix']) await expect(page.locator('.prose h2', { hasText: h })).toBeVisible();
  await expect(page.getByTestId('doc-sources').locator('li')).toHaveCount(issues[0].sources.length);
  if (issues.length > 1) {
    await page.getByTestId('issue-next').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(issues[1].title);
  }
});

for (const d of issues) {
  test(`issue smoke: ${slug(d)}`, async ({ page }) => {
    await page.goto(d.url);
    await expect(page.getByTestId('issue-page').locator('.prose h2').first()).toBeVisible();
  });
}
