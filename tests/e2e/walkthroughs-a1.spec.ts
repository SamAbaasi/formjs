import { test, expect } from './helpers';
import {
  done, notDone, complete, open, panel, preview, studioLabReady, group, pickOption, submit, labData, side, compareReady, pickSelect, sent
} from './walkthrough-helpers';
import type { Page } from '@playwright/test';

// Writing group a1 (Phase 6): lessons 1–6 (Part 1 · Start here) and 14, done step by step in
// the real UI, the way the step text says.

/** The label entry of the selected field (a templating entry, so a textbox by its name). */
async function setFieldLabel(page: Page, text: string) {
  const label = panel(page).getByRole('textbox', { name: 'Field label' });
  if (!(await label.isVisible())) await group(page, 'General');
  await label.fill(text);
}

test.describe('lesson walkthroughs (group a1)', () => {
  test.describe.configure({ timeout: 60_000 });

  test('01 Editor, viewer and why we extend them', async ({ page }) => {
    await open(page, '01-editor-viewer-and-why-we-extend-them');
    await studioLabReady(page);
    await notDone(page, 0);
    await page.getByTestId('lab-field-picker').selectOption('minutes_spent');
    await done(page, 0);
    await setFieldLabel(page, 'Time spent (minutes)');
    await done(page, 1);
    const minutes = preview(page).getByLabel('Time spent (minutes)');
    await expect(minutes).toBeVisible(); // the viewer imported the editor's schema
    await minutes.fill('30');
    await done(page, 2);
    const resolution = preview(page).locator('.fjs-form-field', { hasText: 'Resolution details' });
    await expect(resolution.locator('.fjs-asterix')).toBeVisible(); // Priority is Critical
    await preview(page).getByLabel('Low', { exact: true }).check();
    await done(page, 3);
    await expect(resolution.locator('.fjs-asterix')).toHaveCount(0);
    await preview(page).getByLabel('Critical', { exact: true }).check();
    await expect(resolution.locator('.fjs-asterix')).toBeVisible();
    await page.getByTestId('lab-show-canvas').click();
    const onCanvas = page.getByTestId('canvas').locator('.fjs-form-field', { hasText: 'Resolution details' });
    await expect(onCanvas).toBeVisible();
    await expect(onCanvas.locator('.fjs-asterix')).toHaveCount(0); // no evaluator in the editor
    await page.getByTestId('step-4-read').click();
    await complete(page);
  });

  test('02 Embed a form: import, data, submit', async ({ page }) => {
    await open(page, '02-embed-a-form-import-data-submit');
    await studioLabReady(page);
    await notDone(page, 1);
    await expect(preview(page).getByRole('textbox', { name: 'Site', exact: true })).toHaveValue('North yard');
    await expect(preview(page).getByLabel('Team reference')).toHaveValue('T-07');
    expect(await labData(page)).toMatchObject({ site: 'North yard', team_ref: 'T-07', visit_id: 'V-1042', outcome: null, notes: '' });
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toHaveText('Submitted: 1 field with errors');
    await done(page, 1);
    await done(page, 0);
    await preview(page).getByLabel('Done', { exact: true }).check();
    await done(page, 2);
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toHaveText('Submitted: no errors');
    await done(page, 3);
    // what was sent: no disabled field, no key that is not a field
    expect(await page.evaluate(() => (window as any).__fgLab.viewer._getSubmitData())).toEqual({ site: 'North yard', outcome: 'done', visitors: null, notes: '' });
    await page.getByTestId('lab-reset').click();
    await complete(page);
    await expect(preview(page).getByLabel('Done', { exact: true })).not.toBeChecked();
  });

  test('03 What the editor writes: schema round-trip', async ({ page }) => {
    await open(page, '03-what-the-editor-writes-schema-round-trip');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    await notDone(page, 1);
    await expect(std.getByLabel('Damage details')).toHaveCount(0); // conditional.hide: both viewers
    await expect(ext.getByLabel('Damage details')).toHaveCount(0);
    await pickSelect(std, page, 'Condition', 'Damaged');
    await done(page, 1);
    await done(page, 0);
    await expect(std.getByLabel('Damage details')).toBeVisible();
    await expect(ext.getByLabel('Damage details')).toBeVisible();
    await expect(ext.locator('.fjs-form-field', { hasText: 'Damage details' }).locator('.fjs-asterix')).toBeVisible();
    await expect(std.locator('.fjs-form-field', { hasText: 'Damage details' }).locator('.fjs-asterix')).toHaveCount(0);
    await page.getByTestId('compare-standard-submit').click();
    await expect(sent(page, 'standard')).toContainText('1 field with errors');
    await done(page, 2);
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).toContainText('2 fields with errors');
    await complete(page);
    await expect(sent(page, 'standard')).toContainText('"condition": "damaged"');
    await expect(sent(page, 'extended')).toContainText('"condition": "damaged"');
  });

  test('04 Modules and dependency injection', async ({ page }) => {
    await open(page, '04-modules-and-dependency-injection');
    const lab = page.getByTestId('lab-build');
    const total = () => lab.getByTestId('preview').getByLabel('Total', { exact: true });
    const quantity = () => lab.getByTestId('preview').getByLabel('Quantity', { exact: true });
    await expect(total()).toHaveValue('7');
    await notDone(page, 1);
    await page.getByTestId('build-view-files').click();
    await page.getByTestId('build-file-1').click();
    await expect(lab.getByTestId('build-code')).toContainText("__init__: ['computeEvaluator']");
    await page.getByTestId('build-file-0').click();
    await expect(lab.getByTestId('build-code')).toContainText("static $inject = ['eventBus', 'form']");
    await expect(lab.getByTestId('build-code')).toContainText("eventBus.on('changed'");
    await page.getByTestId('build-view-preview').click();
    await quantity().fill('4');
    await expect(total()).toHaveValue('14');
    await done(page, 1);
    await done(page, 0);
    await lab.getByTestId('ev-trigger').selectOption('import');
    await done(page, 2);
    await expect(total()).toHaveValue('7'); // a new form; the service ran once, on import.done
    await page.getByTestId('build-view-files').click();
    await page.getByTestId('build-file-0').click();
    await expect(lab.getByTestId('build-code')).toContainText("eventBus.on('import.done'");
    await expect(lab.getByTestId('build-code')).not.toContainText("eventBus.on('changed'");
    await page.getByTestId('build-view-preview').click();
    await quantity().fill('5');
    await complete(page);
    await expect.poll(async () => (await page.evaluate(() => (window as any).__fgLab.getData())).quantity).toBe(5);
    await expect(total()).toHaveValue('7'); // nothing listens to changed
  });

  test('05 Start-up order and service name collisions', async ({ page }) => {
    await open(page, '05-start-up-order-and-service-name-collisions');
    await studioLabReady(page);
    await notDone(page, 1);
    await page.getByTestId('lab-show-canvas').click();
    const inputGroup = page.locator('.fjs-palette .fjs-palette-group', { hasText: 'Input' });
    await expect(inputGroup).toContainText('Date & time');
    await expect(inputGroup).not.toContainText('Date time'); // the built-in entry was replaced
    await page.getByTestId('step-0-read').click();
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await page.getByTestId('lab-field-picker').selectOption('visit_day');
    await done(page, 1);
    await expect(panel(page).locator('.bio-properties-panel-header')).toContainText('Date & time');
    await pickOption(preview(page), page, 'Record status', 'Closed');
    await done(page, 2);
    await expect(preview(page).locator('.fjs-form-field-dropdown')).toHaveClass(/fjs-readonly/); // FieldLock wrapped the new type
    await expect(preview(page).locator('.fjs-form-field-datetime')).toHaveClass(/fjs-readonly/);
    await expect(preview(page).getByLabel('Summary')).toHaveAttribute('readonly', '');
    await pickOption(preview(page), page, 'Record status', 'Open');
    await complete(page);
    await expect(preview(page).locator('.fjs-form-field-dropdown')).not.toHaveClass(/fjs-readonly/);
  });

  test('06 Lifecycle events', async ({ page }) => {
    await open(page, '06-lifecycle-events');
    await studioLabReady(page);
    await notDone(page, 1);
    const site = preview(page).getByRole('textbox', { name: 'Site', exact: true });
    await site.fill('South gate');
    await done(page, 1);
    await done(page, 0);
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toHaveText('Submitted: 1 field with errors');
    await done(page, 2);
    await page.getByTestId('lab-reset').click();
    await expect(site).toHaveValue('North yard');
    await done(page, 3);
    await page.getByTestId('lab-field-picker').selectOption('notes');
    await setFieldLabel(page, 'Visit notes');
    await done(page, 4);
    await expect(preview(page).getByLabel('Visit notes')).toBeVisible(); // re-imported
    await expect(site).toHaveValue('North yard');
    await page.getByTestId('step-5-read').click();
    await complete(page);
    // the Studio's Events tab: the viewer's form.init (heard from a module), import.done and changed
    await page.getByTestId('lab-open-studio').click();
    await expect(page).toHaveURL(/\/studio\?sample=handoff&mode=standard/);
    await page.getByTestId('tab-events').click();
    const events = page.getByTestId('events');
    await expect(events).toContainText('viewer · import.done');
    await expect(events).toContainText('viewer · changed');
    await expect(events).toContainText('viewer · form.init');
  });

  test('14 React inside Preact, one root per field', async ({ page }) => {
    await open(page, '14-react-inside-preact-one-root-per-field');
    await studioLabReady(page);
    await notDone(page, 0);
    await preview(page).getByLabel('Visit day').fill('2026-04-02');
    await done(page, 0);
    await preview(page).getByLabel('Return day').fill('2026-04-09');
    await done(page, 1);
    await preview(page).getByLabel('Plan a return visit').uncheck();
    await done(page, 2);
    await expect(preview(page).getByLabel('Return day')).toHaveCount(0);
    await preview(page).getByLabel('Plan a return visit').check();
    await done(page, 3);
    await expect(preview(page).getByLabel('Return day')).toHaveValue('2026-04-09'); // from the data
    await expect(preview(page).getByLabel('Visit day')).toHaveValue('2026-04-02');
    await page.getByTestId('lab-field-picker').selectOption('return_day');
    await complete(page);
    await page.getByTestId('lab-show-canvas').click();
    await expect(page.getByTestId('canvas').locator('.fjs-form-field-datetime')).toHaveCount(2);
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(preview(page).getByLabel('Return day')).toHaveValue('2026-04-09'); // both mounts at once, each its own
  });
});
