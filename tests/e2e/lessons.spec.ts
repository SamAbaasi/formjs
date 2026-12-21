import { readFileSync, existsSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, layoutInvariants, useLessonFixtures } from './helpers';

// The lesson page (/book/<slug>), its four labs and the learning paths (/learn). Fixture
// lessons (tests/e2e/fixtures/lessons.json) test the page itself; the real lessons in
// public/docs/index.json get a smoke test each.
const count = (page: Page) => page.getByTestId('lesson-count');
const step = (page: Page, i: number) => page.getByTestId(`step-${i}`);

test.beforeEach(async ({ page }) => {
  await useLessonFixtures(page);
});

test('studio lab: every check kind passes from the real panel and preview; progress is kept', async ({ page }) => {
  await page.goto('/book/90-fixture-studio?track=fx');
  await expect(page.getByTestId('panel').locator('.bio-properties-panel')).toBeVisible();
  await expect(count(page)).toHaveText('0 of 5 done');
  await layoutInvariants(page);

  await page.getByTestId('lab-field-picker').selectOption('resolution');
  await expect(step(page, 1)).toHaveAttribute('data-done', 'true');
  await expect(step(page, 0)).toHaveAttribute('data-done', 'true'); // the reading step before it

  await page.getByTestId('preview').getByLabel('Low').check();
  await expect(step(page, 2)).toHaveAttribute('data-done', 'true');

  await page.getByTestId('lab-submit').click();
  await expect(page.getByTestId('lab-submit-result')).toHaveText('Submitted: no errors');
  await expect(step(page, 3)).toHaveAttribute('data-done', 'true');

  await page.getByTestId('lab-field-picker').selectOption('approver_note');
  const label = page.getByTestId('panel').getByRole('textbox', { name: 'Field label' });
  if (!(await label.isVisible())) await page.getByTestId('panel').locator('.bio-properties-panel-group-header', { hasText: 'General' }).click();
  await label.fill('Note');
  await expect(page.getByTestId('lesson-complete')).toContainText('Lesson done');
  await expect(page.getByTestId('preview')).toContainText('Note');

  await page.reload();
  await expect(count(page)).toHaveText('5 of 5 done');
  await page.getByTestId('lesson-start-over').click();
  await expect(count(page)).toHaveText('0 of 5 done');
  await expect(page.getByTestId('preview')).toContainText('Approver note');
});

test('studio lab: a later step cannot pass before an earlier one', async ({ page }) => {
  await page.goto('/book/90-fixture-studio');
  await page.getByTestId('preview').getByLabel('Low').check();
  await expect(step(page, 2)).toHaveAttribute('data-done', 'false');
  await page.getByTestId('lab-field-picker').selectOption('resolution');
  await expect(step(page, 2)).toHaveAttribute('data-done', 'true');
});

test('studio lab: "Open in Studio" takes the lesson state to the Studio', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
  await page.goto('/book/90-fixture-studio');
  await expect(page.getByTestId('panel').locator('.bio-properties-panel')).toBeVisible();
  await page.getByTestId('lab-open-studio').click();
  await expect(page).toHaveURL(/\/studio\?sample=handoff&mode=extended/);
  await expect(page.getByTestId('sample-select')).toHaveValue('handoff');
});

test('feel lab: result, expression and lint checks', async ({ page }) => {
  await page.goto('/book/91-fixture-feel');
  await expect(page.getByTestId('feel-result')).toHaveText('false');
  await expect(count(page)).toHaveText('0 of 3 done');
  await page.getByTestId('feel-row-service_line').locator('select').selectOption('Desktop');
  await expect(page.getByTestId('lesson-complete')).toBeVisible();
  await layoutInvariants(page);
});

test('inspector lab: a state check reads the Form Logics evaluators', async ({ page }) => {
  await page.goto('/book/92-fixture-inspector');
  await expect(page.getByTestId('fl-lab-table')).toBeVisible();
  await expect(count(page)).toHaveText('0 of 1 done');
  await page.getByTestId('fl-lab-status-closed').click();
  await expect(page.getByTestId('lesson-complete')).toBeVisible();
});

test('compare lab: both forms share the data; only Extended runs the rule', async ({ page }) => {
  await page.goto('/book/93-fixture-compare');
  await expect(page.getByTestId('compare-standard')).not.toContainText('Resolution details*');
  await expect(page.getByTestId('compare-extended')).toContainText('Resolution details*');
  await page.getByTestId('compare-standard').getByLabel('Low').check();
  await expect(page.getByTestId('compare-extended').getByLabel('Low')).toBeChecked();
  await expect(page.getByTestId('compare-extended')).not.toContainText('Resolution details*');
  await expect(page.getByTestId('lesson-complete')).toBeVisible();
});

test('lesson text: site links open inside the app with the base path', async ({ page }) => {
  await page.goto('/book/90-fixture-studio');
  await page.evaluate(() => { (window as any).__stay = 1; });
  await page.getByTestId('lesson-body').getByRole('link', { name: 'FEEL playground' }).click();
  await expect(page).toHaveURL(/\/feel$/);
  expect(await page.evaluate(() => (window as any).__stay)).toBe(1);
});

test('learning paths list the lessons and start the first open one', async ({ page }) => {
  await page.goto('/learn');
  await expect(page.getByTestId('track-fx')).toContainText('2 lessons');
  await page.getByTestId('track-fx-go').click();
  await expect(page).toHaveURL(/\/book\/90-fixture-studio\?track=fx/);
  await page.goto('/learn/fx');
  await expect(page.getByTestId('track-lesson-90')).toBeVisible();
  await expect(page.getByTestId('track-lesson-93')).toBeVisible();
  await page.getByTestId('track-lesson-93').getByRole('link').click();
  await expect(page.getByTestId('lesson-prev')).toContainText('Fixture: studio lab');
});

// ---------- the real lessons ----------

const indexFile = new URL('../../public/docs/index.json', import.meta.url);
const real = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')).docs.filter((d: any) => d.kind === 'lesson') : [];

test.describe('real lessons', () => {
  test.beforeEach(async ({ page }) => { await page.unrouteAll({ behavior: 'ignoreErrors' }); });
  for (const lesson of real) {
    test(`${lesson.id}: loads, its lab runs, its first checked step is not done yet`, async ({ page }) => {
      await page.goto(lesson.url);
      await expect(page.getByTestId('lesson-body').locator('h1')).toBeVisible();
      const lab = { studio: 'lab-studio', feel: 'lab-feel', inspector: 'lab-inspector', compare: 'lab-compare' }[lesson.lab.type as string]!;
      await expect(page.getByTestId(lab)).toBeVisible();
      if (lesson.lab.type === 'studio') await expect(page.getByTestId('preview').locator('.fjs-form-field').first()).toBeVisible();
      if (lesson.lab.type === 'feel') await expect(page.getByTestId('feel-result')).not.toHaveText('');
      await page.waitForTimeout(600);
      const first = lesson.steps.findIndex((s: any) => s.check);
      if (first >= 0) await expect(step(page, first), 'a step that passes before the reader does anything').toHaveAttribute('data-done', 'false');
      await layoutInvariants(page);
    });
  }
});
