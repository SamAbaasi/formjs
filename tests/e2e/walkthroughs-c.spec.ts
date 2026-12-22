import type { Locator, Page } from '@playwright/test';
import { test, expect } from './helpers';
import {
  done, notDone, complete, open, replaceText, preview, studioLabReady, group, entry, feelBox, toggle, submit, schemaOf, labData,
  side, compareReady, sent
} from './walkthrough-helpers';

// Part 7 · Validation (49–52) and Part 8 · Data & AutoFill (53–57): every lesson, done step
// by step in the real UI, the way the step text says.

const pickField = (page: Page, key: string) => page.getByTestId('lab-field-picker').selectOption(key);
const result = (page: Page) => page.getByTestId('lab-submit-result');
const fieldBox = (page: Page, label: string | RegExp) => preview(page).locator('.fjs-form-field', { hasText: label }).first();

/** Dropdown+ (src/formjs/fields/dropdown.ts): open the combobox by its label until the list stays open. */
async function ddOpen(page: Page, label: string) {
  // the preview re-imports shortly after a panel edit, which closes an open list
  await expect(async () => {
    await preview(page).getByRole('combobox', { name: label, exact: true }).click();
    await expect(preview(page).getByTestId('dd-list')).toBeVisible({ timeout: 1000 });
  }).toPass();
}
async function ddPick(page: Page, label: string, option: string, search?: string) {
  await ddOpen(page, label);
  if (search) await preview(page).getByRole('combobox', { name: label, exact: true }).fill(search);
  const item = preview(page).getByRole('option', { name: option, exact: true });
  await expect(item).toBeVisible(); // API options arrive after the mock delay
  await item.click();
}

/**
 * Type into a Form.js text or number field. Form.js debounces typing (300 ms); a re-render in that
 * window (e.g. the first validation of an imported value, just after load) puts the old value back.
 * So type until the lab data has the value.
 */
async function typeIn(page: Page, input: Locator, text: string, key: string, expected: unknown = text) {
  await expect(async () => {
    await input.fill(text);
    await expect.poll(async () => (await labData(page))?.[key], { timeout: 1500 }).toEqual(expected);
  }).toPass();
}

/** After a panel edit the lab re-imports the preview 120 ms later: wait until it shows the edited schema. */
const previewSettled = (page: Page) => expect.poll(() => page.evaluate(() => {
  const lab = (window as any).__fgLab;
  return !!lab && JSON.stringify(lab.getSchema()) === lab.previewed;
})).toBe(true);

/** The i-th item of a panel ListGroup (validation rules, grid columns), opened. */
async function listItem(scope: Locator, i: number) {
  const item = scope.locator('.bio-properties-panel-collapsible-entry').nth(i);
  await item.waitFor();
  if (!(await item.evaluate((e) => e.classList.contains('open')))) await item.locator('.bio-properties-panel-collapsible-entry-header').click();
  return item;
}

test.describe('lesson walkthroughs · group c', () => {
  test.describe.configure({ timeout: 60_000 });

  test('49 How Form.js validates', async ({ page }) => {
    await open(page, '49-how-formjs-validates');
    await studioLabReady(page);
    await notDone(page, 1);
    await typeIn(page, preview(page).getByLabel('Site code'), 'ab-12', 'site_code');
    await expect(fieldBox(page, 'Site code')).toContainText('Use two capital letters'); // on change, before any submit
    await done(page, 1);
    await done(page, 0);
    await submit(page);
    await expect(fieldBox(page, 'Internal note')).toContainText('Field is required.');
    await done(page, 2);
    await typeIn(page, preview(page).getByLabel('Visitors', { exact: true }), '12', 'visitors', 12);
    await expect(preview(page).getByLabel(/Internal note/)).toHaveCount(0);
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: 1 field with errors'); // only the code
    await done(page, 3);
    await pickField(page, 'site_code');
    await toggle(entry(await group(page, 'General'), 'Disabled'));
    await expect.poll(async () => (await schemaOf(page, 'site_code'))?.disabled).toBe(true);
    await expect(preview(page).getByLabel('Site code')).toBeDisabled();
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: no errors');
    await complete(page);
  });

  test('50 The merge-errors pattern', async ({ page }) => {
    await open(page, '50-the-merge-errors-pattern');
    await studioLabReady(page);
    await notDone(page, 1);
    await submit(page);
    const parts = fieldBox(page, 'Parts used');
    await expect(parts).toContainText('Field is required.');
    await expect(parts).toContainText('At least 1 row');
    await done(page, 1);
    await done(page, 0);
    await preview(page).getByLabel('Visit ends').fill('2026-03-14T08:00');
    await expect(fieldBox(page, 'Visit ends')).toContainText('The visit must end after it starts.');
    await done(page, 2);
    await preview(page).getByLabel('Visit starts').fill('2026-03-14T07:00');
    await expect(fieldBox(page, 'Visit ends')).not.toContainText('The visit must end after it starts.');
    await done(page, 3);
    await parts.getByTestId('grid-add').click();
    await parts.getByLabel('Item, row 1').fill('Filter');
    await parts.getByLabel('Quantity, row 1').fill('2');
    await parts.getByLabel('Quantity, row 1').blur();
    await expect.poll(async () => (await labData(page)).parts).toEqual([{ item: 'Filter', qty: 2 }]);
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: no errors');
    await complete(page);
  });

  test('51 Date & time rules in FEEL', async ({ page }) => {
    await open(page, '51-date-and-time-rules-in-feel');
    await studioLabReady(page);
    await notDone(page, 1);
    const rules = page.getByTestId('fl-validation-rules');
    await rules.getByRole('button', { name: /create/i }).first().click();
    await expect.poll(async () => (await schemaOf(page, 'visit_day'))?.validation_rules).toEqual([{ expression: '=value <= now()', message: '' }]);
    await done(page, 1);
    await done(page, 0);
    const rule = await listItem(rules, 0);
    await replaceText(page, feelBox(entry(rule, 'Must be true')), 'value >= planned_day');
    await done(page, 2);
    await entry(rule, 'Error message').locator('input').fill('Not before the planned day.');
    await expect.poll(async () => (await schemaOf(page, 'visit_day'))?.validation_rules?.[0]?.message).toBe('Not before the planned day.');
    await previewSettled(page);
    await preview(page).getByLabel('Visit day').fill('2026-03-13');
    await expect(fieldBox(page, 'Visit day')).toContainText('Not before the planned day.');
    await done(page, 3);
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: 1 field with errors');
    await done(page, 4);
    await preview(page).getByLabel('Planned day').fill('2026-03-12');
    await expect(fieldBox(page, 'Visit day')).not.toContainText('Not before the planned day.');
    await complete(page);
  });

  test('52 Grid cell validation', async ({ page }) => {
    await open(page, '52-grid-cell-validation');
    await studioLabReady(page);
    await notDone(page, 1);
    const columns = await group(page, 'Columns');
    const doneCol = await listItem(columns, 2);
    await expect(doneCol.locator('.bio-properties-panel-collapsible-entry-header')).toContainText('Done · number');
    await replaceText(page, feelBox(entry(doneCol, 'Valid when')), 'value <= row.planned');
    await entry(doneCol, 'Message').locator('input').fill('Done cannot be more than planned');
    await done(page, 1);
    await done(page, 0);
    await expect.poll(async () => (await schemaOf(page, 'readings'))?.grid_config?.columns?.[2]?.message).toBe('Done cannot be more than planned');
    await previewSettled(page);
    const grid = preview(page).getByTestId('grid');
    await grid.getByLabel('Done, row 1').fill('9');
    await grid.getByLabel('Done, row 1').blur();
    await expect(grid.locator('.fg-cell-error')).toHaveText('Done cannot be more than planned');
    await expect(fieldBox(page, 'Meter readings')).toContainText('1 cell to fix');
    await done(page, 2);
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: 1 field with errors');
    await done(page, 3);
    await grid.getByLabel('Done, row 1').fill('4');
    await grid.getByLabel('Done, row 1').blur();
    await expect(grid.locator('.fg-cell-error')).toHaveCount(0);
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: no errors');
    await complete(page);
  });

  test('53 Data adapters and a mock API', async ({ page }) => {
    await open(page, '53-data-adapters-and-a-mock-api');
    await studioLabReady(page);
    await notDone(page, 1);
    await ddPick(page, 'Team', 'Network');
    await done(page, 1);
    await done(page, 0);
    await expect(fieldBox(page, 'Site')).toContainText('Choose region first.');
    await ddPick(page, 'Region', 'North');
    await ddPick(page, 'Site', 'North-02');
    await done(page, 2);
    await ddPick(page, 'Region', 'South');
    await done(page, 3);
    await pickField(page, 'team');
    await entry(await group(page, 'Options'), 'Endpoint').locator('select').selectOption('/assets');
    await done(page, 4);
    await expect(preview(page).getByRole('combobox', { name: 'Team', exact: true })).toHaveValue('team-2'); // unknown to /assets
    await ddPick(page, 'Team', 'Printer AS-0042', 'AS-0042');
    await done(page, 5);
    await complete(page);
  });

  test('54 What actually gets submitted', async ({ page }) => {
    await open(page, '54-what-actually-gets-submitted');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    await notDone(page, 1);
    await expect(std.getByLabel(/Courier note/)).toBeVisible();
    await expect(ext.getByLabel(/Courier note/)).toHaveCount(0);
    await page.getByTestId('compare-standard-submit').click();
    await page.getByTestId('compare-extended-submit').click();
    for (const s of ['standard', 'extended'] as const) {
      await expect(sent(page, s)).toContainText('"site_address"');
      await expect(sent(page, s)).toContainText('"courier_note"'); // Extended too: only the rule hides it
      await expect(sent(page, s)).not.toContainText('internal_ref');
      await expect(sent(page, s)).not.toContainText('legacy_flag');
    }
    await done(page, 1);
    await done(page, 0);
    // Form.js debounces typing; a re-render just after load can put the old value back: retry
    await expect(async () => {
      await ext.getByLabel(/Site address/).fill('');
      await expect(page.getByTestId('step-2')).toHaveAttribute('data-done', 'true', { timeout: 1500 });
    }).toPass();
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).toContainText('1 field with errors');
    await expect(sent(page, 'extended')).toContainText('"site_address": ""');
    await done(page, 3);
    await ext.getByLabel('Remote', { exact: true }).check();
    await done(page, 4);
    await expect(ext.getByLabel(/Site address/)).toHaveCount(0);
    await expect(std.getByLabel(/Site address/)).toHaveCount(0); // mirrored
    await page.getByTestId('compare-standard-submit').click();
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).not.toContainText('site_address');
    await expect(sent(page, 'extended')).toContainText('"cost_center"');
    await expect(sent(page, 'extended')).not.toContainText('with errors');
    await complete(page);
  });

  test('55 Record AutoFill: watch, map, fill', async ({ page }) => {
    await open(page, '55-record-autofill-watch-map-fill');
    await studioLabReady(page);
    await expect(preview(page).getByLabel('This record')).toHaveValue('Printer offline on floor 2');
    await notDone(page, 1);
    await group(page, 'Form Logics');
    await page.getByTestId('fl-entry-autofill-behavior').locator('select').selectOption('another_record');
    await page.getByTestId('fl-entry-autofill-recordFieldKey').locator('select').selectOption('related_record');
    await page.getByTestId('fl-entry-autofill-fieldName').locator('input').fill('record_status');
    await done(page, 1);
    await done(page, 0);
    // the preview re-imports the edited schema 120 ms later: type the id after that
    await expect.poll(() => page.evaluate(() => (window as any).__fgLab.viewer._getState().schema.components[3].recordAutoFill?.fieldName)).toBe('record_status');
    const related = preview(page).getByLabel('Related record');
    const status = fieldBox(page, 'Status of that record');
    await typeIn(page, related, 'REC-0999', 'related_record');
    await done(page, 2);
    await expect(status).toContainText('Closed');
    await expect(preview(page).getByLabel('Resolution of that record')).toHaveValue('Replaced the toner.');
    await typeIn(page, related, 'REC-1000', 'related_record');
    await done(page, 3);
    await expect(status).not.toContainText('Closed');
    await expect(preview(page).getByLabel('Resolution of that record')).toHaveValue('');
    await typeIn(page, related, 'REC-0999', 'related_record');
    await complete(page);
    await expect(status).toContainText('Closed');
  });

  test('56 Cache, cancel and stale responses', async ({ page }) => {
    await open(page, '56-cache-cancel-and-stale-responses');
    await studioLabReady(page);
    await notDone(page, 1);
    await expect(fieldBox(page, 'Asset')).toContainText('Choose site first.');
    await ddPick(page, 'Site', 'North-01 (main office)');
    await done(page, 1);
    await done(page, 0);
    await ddPick(page, 'Asset', 'Laptop AS-0025', '25');
    await done(page, 2);
    await ddPick(page, 'Site', 'North-02');
    await done(page, 3);
    await ddPick(page, 'Asset', 'Printer AS-0026');
    await complete(page);
  });

  test('57 Files: from selection to upload', async ({ page }) => {
    await open(page, '57-files-from-selection-to-upload');
    await studioLabReady(page);
    await notDone(page, 1);
    await submit(page);
    await expect(fieldBox(page, 'Site photos')).toContainText('Field is required.');
    await done(page, 1);
    await done(page, 0);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEUlEQVR4nGP8z8Dwn4EIwAQAOQUC/2ypRZMAAAAASUVORK5CYII=', 'base64');
    const input = fieldBox(page, 'Site photos').locator('input[type=file]');
    await input.setInputFiles({ name: 'site-plan.png', mimeType: 'image/png', buffer: png });
    await expect(preview(page).getByTestId('file-list')).toContainText('pending: uploads on submit');
    await done(page, 2);
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: no errors');
    await done(page, 3);
    const files = await group(page, 'Files');
    await entry(files, 'Most files').locator('input').fill('1');
    await done(page, 4);
    await previewSettled(page);
    await input.setInputFiles({ name: 'front-door.png', mimeType: 'image/png', buffer: png });
    await expect(preview(page).getByTestId('file-problems')).toContainText('front-door.png: at most 1 file');
    await entry(files, 'Extensions').locator('input').fill('pdf');
    await done(page, 5);
    await submit(page);
    await expect(result(page)).toHaveText('Submitted: no errors'); // the PNG stays: limits are checked when a file is added
    await complete(page);
    expect((await labData(page)).site_photos).toEqual([{ name: 'site-plan.png', size: png.length, type: 'image/png', pending: true }]);
  });
});
