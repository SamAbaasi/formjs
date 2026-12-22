import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { test, expect } from './helpers';
import {
  done, notDone, complete, open, replaceText, panel, preview, studioLabReady, group, entry, feelBox, toggle, submit, schemaOf, buildView
} from './walkthrough-helpers';

// Part 3 · The Properties Panel (lessons 15–25), every step done in the real UI.
test.describe('lesson walkthroughs a2', () => {
  test.describe.configure({ timeout: 60_000 });

  const pick = (page: Page, value: string) => page.getByTestId('lab-field-picker').selectOption(value);
  const headers = (page: Page) => panel(page).locator('.bio-properties-panel-group-header-title');
  const addItem = (g: Locator) => g.locator('.bio-properties-panel-add-entry').first().click();
  /** A Dropdown+ in the preview: open it by its control. */
  const dropdown = (page: Page, n: number) => preview(page).locator('.fjs-form-field-dropdown').nth(n);
  const ddOptions = (page: Page, n: number) => dropdown(page, n).getByTestId('dd-list').getByRole('option');
  async function choose(page: Page, n: number, option: string) {
    await dropdown(page, n).locator('.fg-dd-control').click();
    await ddOptions(page, n).filter({ hasText: new RegExp(`^${option}$`) }).click();
  }

  test('15 The provider contract', async ({ page }) => {
    await open(page, '15-the-provider-contract');
    await studioLabReady(page);
    await notDone(page, 1);
    await expect(headers(page).first()).toHaveText('General');
    await expect(headers(page).nth(1)).toHaveText('Form Logics');
    await pick(page, 'team');
    await done(page, 1);
    await done(page, 0);
    await expect(headers(page)).toContainText(['General', 'Options', 'Static options', 'Option rules', 'Form Logics']);
    await pick(page, 'f_intro');
    await done(page, 2);
    const logics = await group(page, 'Form Logics');
    await expect(logics).toContainText('Hide if');
    await expect(logics).not.toContainText('Disabled');
    await pick(page, 'site_name');
    await replaceText(page, feelBox(entry(await group(page, 'General'), 'Field label')), 'Site'); // a templating entry
    await done(page, 3);
    await replaceText(page, feelBox(entry(await group(page, 'Form Logics'), 'Hide if')), 'visit_type = "install"');
    await done(page, 4);
    for (let i = 0; i < 6 && (await page.getByTestId('step-5').getAttribute('data-done')) !== 'true'; i++) {
      await page.getByTestId('lab-undo').click();
      await page.waitForTimeout(250);
    }
    await complete(page);
    expect((await schemaOf(page, 'site_name')).label).toBe('Site');
  });

  test('16 Priority and ordering (corrected)', async ({ page }) => {
    await open(page, '16-priority-and-ordering-corrected');
    await studioLabReady(page);
    await notDone(page, 1);
    await expect(headers(page).first()).toHaveText('General');
    await expect(headers(page).nth(1)).toHaveText('Form Logics');
    await pick(page, 'team');
    await done(page, 1);
    await expect(headers(page)).toContainText(['General', 'Options', 'Static options', 'Option rules', 'Form Logics']);
    await pick(page, 'visit_type');
    await done(page, 2);
    await expect(headers(page)).toContainText(['General', 'Form Logics', 'Options source', 'Static options', 'Option rules']);
    await addItem(await group(page, 'Static options'));
    await done(page, 3);
    await addItem(await group(page, 'Option rules'));
    await done(page, 4);
    await complete(page);
    await expect(panel(page).getByTestId('fg-option-rules').locator('.fg-visible-option', { hasText: 'Value 4' })).toBeVisible();
    await expect(headers(page)).toContainText(['Option rules', 'Rule matching']);
  });

  test('17 Add an entry to a built-in group', async ({ page }) => {
    await open(page, '17-add-an-entry-to-a-built-in-group');
    const total = preview(page).getByLabel('Total', { exact: true });
    await expect(total).toHaveValue('7');
    await notDone(page, 1);
    await buildView(page, 'canvas');
    // the editor's element wrapper takes the click, not the field inside it
    const canvasField = (label: string) => page.getByTestId('canvas').locator('.fjs-element[data-field-type="number"]')
      .filter({ has: page.locator('.fjs-form-field-label', { hasText: new RegExp(`^${label}$`) }) });
    await canvasField('Total').click();
    const compute = panel(page).getByTestId('build-entry-compute');
    await group(page, 'General');
    await expect(compute).toBeVisible();
    await replaceText(page, compute.locator('[contenteditable=true]').first(), 'quantity * price + 1');
    await done(page, 1);
    await done(page, 0);
    await buildView(page, 'preview');
    await expect(total).toHaveValue('8'); // the new rule ran when the lab imported the changed schema
    await preview(page).getByLabel('Quantity', { exact: true }).fill('3');
    await expect(total).toHaveValue('11.5');
    await done(page, 2);
    await buildView(page, 'canvas');
    await canvasField('Quantity').click();
    await done(page, 3);
    await complete(page);
    await group(page, 'General');
    await expect(compute).toBeVisible();
    await expect(compute.locator('[contenteditable=true]').first()).toHaveText('');
  });

  test('18 Replace or remove a default entry', async ({ page }) => {
    await open(page, '18-replace-or-remove-a-default-entry');
    await studioLabReady(page);
    await notDone(page, 1);
    await expect(headers(page)).not.toContainText(['Validation']);
    await expect(headers(page)).not.toContainText(['Condition']);
    await expect(await group(page, 'General')).not.toContainText('Disabled');
    await toggle(entry(await group(page, 'Form Logics'), 'Required'));
    await done(page, 1);
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toContainText('1 field with errors');
    await done(page, 2);
    await pick(page, 'site_name');
    await done(page, 3);
    const validation = await group(page, 'Validation');
    await expect(validation).toContainText('Maximum length');
    await expect(validation).not.toContainText('Required');
    await replaceText(page, feelBox(entry(await group(page, 'Form Logics'), 'Hide if')), 'not(visit_confirmed)');
    await done(page, 4);
    await expect(preview(page).getByLabel('Site name')).toHaveCount(0);
    await preview(page).getByLabel('Visit confirmed').check();
    await done(page, 5);
    await complete(page);
    await expect(preview(page).getByLabel('Site name')).toBeVisible();
  });

  test('19 Show entries conditionally: 3 patterns', async ({ page }) => {
    await open(page, '19-show-entries-conditionally-3-patterns');
    await studioLabReady(page);
    await notDone(page, 1);
    const source = async () => entry(await group(page, 'Options'), 'Options come from').locator('select');
    await (await source()).selectOption('binding_value');
    await done(page, 1);
    await expect(panel(page)).toContainText('Options expression');
    await expect(headers(page)).not.toContainText(['Static options']);
    await (await source()).selectOption('manual');
    await done(page, 2);
    await expect(headers(page)).toContainText(['Static options', 'Option rules']);
    expect((await schemaOf(page, 'team')).dropdown_config.static_values).toHaveLength(3);
    await pick(page, 'photos');
    await done(page, 3);
    const files = await group(page, 'Files');
    await expect(files.locator('.bio-properties-panel-entry')).toHaveCount(3);
    await entry(files, 'File types').locator('select').selectOption('whitelist');
    await done(page, 4);
    await entry(files, 'Extensions').locator('input').fill('pdf, jpg');
    await done(page, 5);
    await complete(page);
  });

  test('20 The entry toolkit', async ({ page }) => {
    await open(page, '20-the-entry-toolkit');
    await studioLabReady(page);
    await expect(preview(page).getByRole('cell', { name: 'V-101' })).toBeVisible();
    await notDone(page, 1);
    const table = async () => group(page, 'Table');
    await entry(await table(), 'Selection').locator('select').selectOption('single');
    await done(page, 1);
    await done(page, 0);
    await replaceText(page, feelBox(entry(await table(), 'Show a row when')), 'row.status = "open"');
    await done(page, 2);
    await expect(preview(page).getByRole('cell', { name: 'V-102' })).toHaveCount(0);
    await entry(await table(), 'Rows per page').locator('input').fill('2');
    await done(page, 3);
    const searchable = entry(await table(), 'Searchable').locator('input[type=checkbox]');
    await searchable.click(); // uncheck() reads the box before the panel has re-rendered it
    await expect(searchable).not.toBeChecked();
    await done(page, 4);
    await expect(preview(page).getByTestId('table-search')).toHaveCount(0);
    await preview(page).getByRole('radio', { name: 'Select V-103' }).check();
    await done(page, 5);
    await complete(page);
  });

  test('21 One shared "Form Logics" group', async ({ page }) => {
    await open(page, '21-one-shared-form-logics-group');
    await studioLabReady(page);
    await notDone(page, 1);
    const logics = () => group(page, 'Form Logics');
    for (const label of ['Disabled', 'Read only', 'Required', 'Persistent', 'Show latest value', 'Hide if', 'Binding', 'Latest binding', 'Record auto-fill']) {
      await expect(await logics()).toContainText(label);
    }
    await pick(page, 'f_access');
    await done(page, 1);
    await expect(await logics()).toContainText('Persistent');
    await expect(await logics()).not.toContainText('Disabled');
    await pick(page, 'f_intro');
    await done(page, 2);
    await expect(await logics()).not.toContainText('Persistent');
    await pick(page, 'site_name');
    await entry(await logics(), 'Record auto-fill').locator('select').selectOption('current_record');
    await done(page, 3);
    await expect(await logics()).toContainText('Auto-fill only if');
    await entry(await logics(), 'Record field').locator('input').fill('record_title');
    await done(page, 4);
    await expect(preview(page).getByLabel('Site name')).toHaveValue('Printer offline on floor 2');
    await done(page, 5);
    await complete(page);
  });

  test('22 Cascading config with async data', async ({ page }) => {
    await open(page, '22-cascading-config-with-async-data');
    await studioLabReady(page);
    await notDone(page, 1);
    const options = () => group(page, 'Options');
    await entry(await options(), 'Options come from').locator('select').selectOption('api');
    await done(page, 1);
    await expect(headers(page)).not.toContainText(['Parent filters']);
    await entry(await options(), 'Endpoint').locator('select').selectOption('/sites');
    await done(page, 2);
    const filters = await group(page, 'Parent filters');
    await addItem(filters);
    await entry(filters, 'Parent field').locator('select').selectOption('region');
    await done(page, 3);
    await expect(dropdown(page, 1)).toContainText('Choose region first.');
    await choose(page, 0, 'North');
    await dropdown(page, 1).locator('.fg-dd-control').click();
    await expect(ddOptions(page, 1)).toHaveCount(6);
    await ddOptions(page, 1).filter({ hasText: /^North-02$/ }).click();
    await done(page, 4);
    await choose(page, 0, 'South');
    await done(page, 5);
    await complete(page);
    await expect(dropdown(page, 1).locator('input')).toHaveValue('');
  });

  test('23 A searchable select in the panel', async ({ page }) => {
    await open(page, '23-a-searchable-select-in-the-panel');
    await studioLabReady(page);
    await notDone(page, 1);
    await expect(dropdown(page, 0).locator('input')).toHaveAttribute('readonly', '');
    await entry(await group(page, 'Options'), 'Searchable').locator('input').check();
    await done(page, 1);
    const input = dropdown(page, 0).locator('input');
    await expect(input).not.toHaveAttribute('readonly', '');
    await dropdown(page, 0).locator('.fg-dd-control').click();
    await expect(ddOptions(page, 0)).toHaveCount(12);
    await input.fill('net');
    await expect(ddOptions(page, 0)).toHaveText(['Network']);
    await input.press('Enter');
    await done(page, 2);
    await expect(input).toHaveValue('Network');
    await pick(page, 'asset');
    await done(page, 3);
    await entry(await group(page, 'Options'), 'Large-list picker').locator('input').check();
    await done(page, 4);
    await dropdown(page, 1).locator('.fg-dd-control').click();
    const dialog = page.getByTestId('dd-dialog');
    await dialog.getByTestId('dd-dialog-search').fill('AS-0042');
    await expect(dialog.getByRole('option')).toHaveCount(1);
    await dialog.getByRole('option', { name: /AS-0042/ }).click();
    await done(page, 5);
    await complete(page);
  });

  test('24 List editors: rules you add and remove', async ({ page }) => {
    await open(page, '24-list-editors-rules-you-add-and-remove');
    await studioLabReady(page);
    await notDone(page, 1);
    const rules = panel(page).getByTestId('fg-option-rules');
    await expect(rules).toContainText('Create');
    await addItem(await group(page, 'Option rules'));
    await done(page, 1);
    await replaceText(page, feelBox(entry(rules, 'When')), 'site_kind = "office"');
    await done(page, 2);
    await expect(preview(page).getByLabel('Install')).toHaveCount(0);
    await rules.locator('.fg-visible-option', { hasText: 'Inspection' }).locator('input').check();
    await rules.locator('.fg-visible-option', { hasText: 'Repair' }).locator('input').check();
    await done(page, 3);
    await expect(preview(page).getByLabel('Repair')).toBeVisible();
    await expect(preview(page).getByLabel('Install')).toHaveCount(0);
    await rules.locator('.bio-properties-panel-remove-entry').first().click();
    await done(page, 4);
    await expect(preview(page).getByLabel('Install')).toBeVisible();
    await page.getByTestId('lab-undo').click();
    await done(page, 5);
    await complete(page);
    expect((await schemaOf(page, 'visit_type')).radio_config.conditional_rules[0].visible_options).toEqual(['inspection', 'repair']);
  });

  test('25 Excel import & export of options', async ({ page }) => {
    await open(page, '25-excel-import-and-export-of-options');
    await studioLabReady(page);
    await notDone(page, 1);
    await expect(preview(page).getByTestId('grid-import')).toHaveCount(0);
    await entry(await group(page, 'Grid'), 'CSV import and export').locator('input').check();
    await done(page, 1);
    await expect(preview(page).getByTestId('grid-import')).toBeVisible();
    await preview(page).getByTestId('grid-add').click();
    await preview(page).getByLabel('Item, row 1').fill('Cable');
    await preview(page).getByLabel('Quantity, row 1').fill('3');
    await done(page, 2);
    const download = page.waitForEvent('download');
    await preview(page).getByTestId('grid-export').click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('parts.csv');
    const csv = readFileSync(await file.path());
    expect(csv.toString('utf8').replace(/^\uFEFF/, '')).toBe('Item,Quantity\r\nCable,3');
    await preview(page).getByTestId('grid-file').setInputFiles({ name: 'parts.csv', mimeType: 'text/csv', buffer: csv });
    await done(page, 4);
    await done(page, 3);
    await complete(page);
    await expect(preview(page).getByLabel('Quantity, row 2')).toHaveValue('3');
  });
});
