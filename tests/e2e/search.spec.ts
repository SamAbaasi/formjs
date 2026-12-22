// Site search: opens with "/" and ⌘K, finds pages, moves with the keyboard, opens a result.
import { test, expect } from './helpers';

test('site search: "/" opens it, a query finds pages, Enter opens the section @mobile', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('/');
  const dialog = page.getByTestId('site-search');
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('site-search-input')).toBeFocused();
  await page.getByTestId('site-search-input').fill('FieldLock');
  const hits = page.getByTestId('site-search-hit');
  await expect(hits.first()).toBeVisible();
  await expect(hits.first()).toContainText('FieldLock');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/fieldlock|field-lock/i);
});

test('site search: components are found; no match says so; Esc closes and gives focus back', async ({ page }) => {
  await page.goto('/learn');
  await page.getByTestId('site-search-open').click();
  await page.getByTestId('site-search-input').fill('grid csv');
  await expect(page.getByTestId('site-search-hit').first()).toContainText('Grid');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.getByTestId('site-search-hit').first().click();
  await expect(page).toHaveURL(/\/components\/grid$/);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await page.getByTestId('site-search-input').fill('zzqxv');
  await expect(page.getByTestId('site-search-empty')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('site-search')).toHaveCount(0);
  await expect(page.getByTestId('site-search-open')).toBeFocused();
});

test('site search: "/" in a text field types, it does not open the search', async ({ page }) => {
  await page.goto('/issues');
  await page.getByTestId('issues-search').click();
  await page.keyboard.type('a/b');
  await expect(page.getByTestId('issues-search')).toHaveValue('a/b');
  await expect(page.getByTestId('site-search')).toHaveCount(0);
});

test('accessibility: the open search dialog with results has no serious issues', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.goto('/');
  await page.getByTestId('site-search-open').click();
  await page.getByTestId('site-search-input').fill('dropdown');
  await page.getByTestId('site-search-hit').first().waitFor();
  const result = await new AxeBuilder({ page }).include('[data-testid="site-search"]').analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target}`);
  expect(bad, 'axe: ' + bad.join(', ')).toEqual([]);
});
