import type { Page } from '@playwright/test';
import { test, expect } from './helpers';
import { done, notDone, complete, open, replaceText, panel, preview, studioLabReady, group, entry, feelBox, toggle, pickOption, submit, labData, schemaOf } from './walkthrough-helpers';

// Part 9 (component deep dives), lessons 58–63: every step done in the real UI, the way the
// step text says.

/** Dropdown+ (src/formjs/fields/dropdown.ts): open the combobox by its label and pick an option. */
async function ddOpen(page: Page, label: string) {
  // the preview re-imports shortly after a panel edit, which closes an open list: open until it stays open
  await expect(async () => {
    await preview(page).getByLabel(label, { exact: true }).click();
    await expect(preview(page).getByTestId('dd-list')).toBeVisible({ timeout: 1000 });
  }).toPass();
}
/** Wait until the preview shows the editor's current schema (no re-import pending). */
async function synced(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const lab = (window as any).__fgLab;
    return !!lab && JSON.stringify(lab.getSchema()) === lab.previewed;
  })).toBe(true);
}
/** Open the list and read its options; a late re-import can close it, so both steps retry together. */
async function ddOptions(page: Page, label: string, expected: string[]) {
  await synced(page);
  await expect(async () => {
    await ddOpen(page, label);
    await expect(preview(page).getByRole('option')).toHaveText(expected, { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
}
async function ddPick(page: Page, label: string, option: string) {
  await ddOpen(page, label);
  const item = preview(page).getByRole('option', { name: option, exact: true });
  await expect(item).toBeVisible(); // API options arrive after the mock delay
  await item.click();
}

const panelHeader = (page: Page, name: string) => panel(page).locator('.bio-properties-panel-group-header', { hasText: name });
const submitResult = (page: Page) => page.getByTestId('lab-submit-result');

test.describe('lesson walkthroughs · part 9', () => {
  test.describe.configure({ timeout: 60_000 });

  test('58 Dropdown+: five data sources', async ({ page }) => {
    await open(page, '58-dropdown-five-data-sources');
    await studioLabReady(page);
    await notDone(page, 0);
    await expect(panelHeader(page, 'Option rules')).toBeVisible(); // Team is selected
    await pickOption(preview(page), page, 'Category', 'Software');
    await ddOptions(page, 'Team', ['Service desk', 'Platform team']);
    await preview(page).getByRole('option', { name: 'Platform team' }).click();
    await done(page, 0);

    await page.getByTestId('lab-field-picker').selectOption('owner');
    await expect(panelHeader(page, 'Static options')).toBeVisible();
    await entry(await group(page, 'Options'), 'Options come from').locator('select').selectOption('binding_value');
    await done(page, 1);
    await expect(panelHeader(page, 'Static options')).toHaveCount(0);
    await expect(panelHeader(page, 'Option rules')).toHaveCount(0);

    await replaceText(page, feelBox(entry(await group(page, 'Options'), 'Options expression')), 'teams[active]');
    await expect.poll(async () => (await schemaOf(page, 'owner')).dropdown_config.binding_expression).toBe('=teams[active]');
    await ddOptions(page, 'Owner team', ['Service desk', 'Field crew']); // not "Old team"
    await preview(page).getByRole('option', { name: 'Field crew' }).click();
    await done(page, 2);

    await expect(preview(page)).toContainText('Choose region first.');
    await ddPick(page, 'Region', 'North');
    await ddPick(page, 'Site', 'North-02');
    await done(page, 3);
    expect((await labData(page)).region).toBe('north');

    await ddPick(page, 'Region', 'South');
    await complete(page);
    expect((await labData(page)).site).toBeNull();
  });

  test('59 Grid', async ({ page }) => {
    await open(page, '59-grid');
    await studioLabReady(page);
    await notDone(page, 0);
    await submit(page);
    await expect(submitResult(page)).toHaveText('Submitted: 1 field with errors');
    await expect(preview(page)).toContainText('At most 12 hours a day');
    await done(page, 0);

    await preview(page).getByLabel('Hours, row 2').fill('8');
    await done(page, 1);
    await expect(preview(page).locator('.fg-grid tfoot .total').last()).toHaveText('11');

    await preview(page).getByTestId('grid-add').click();
    await expect(preview(page).getByLabel('Task, row 3')).toBeVisible(); // at the bottom
    await preview(page).getByLabel('Task, row 3').fill('Report');
    await done(page, 2);

    const columns = await group(page, 'Columns');
    await columns.locator('.bio-properties-panel-collapsible-entry-header', { hasText: 'Day · date' }).click();
    const day = columns.locator('.bio-properties-panel-collapsible-entry', { hasText: 'Day · date' });
    await entry(day, 'Required').locator('input[type=checkbox]').check();
    await done(page, 3);
    await expect(preview(page)).toContainText('Day is required');

    await preview(page).getByLabel('Day, row 3').fill('2026-03-04');
    await submit(page);
    await expect(submitResult(page)).toHaveText('Submitted: no errors');
    await complete(page);
    expect((await labData(page)).work_log).toHaveLength(3);
  });

  test('60 Table', async ({ page }) => {
    await open(page, '60-table');
    await studioLabReady(page);
    await notDone(page, 0);
    const table = preview(page).getByTestId('data-table');
    await expect(table).not.toContainText('V-102'); // closed visits are filtered out
    await preview(page).getByLabel('Select V-101').check();
    await preview(page).getByLabel('Select V-103').check();
    await done(page, 0);

    await preview(page).getByLabel('Show closed visits').check();
    await done(page, 1);
    await expect(table).toContainText('V-102');
    await expect(preview(page)).toContainText('7 rows');

    await entry(await group(page, 'Table'), 'Selection (the value)').locator('select').selectOption('single');
    await done(page, 2);

    await entry(await group(page, 'Table'), 'Rows come from').locator('select').selectOption('api');
    await expect(table).toContainText('AS-0001');
    await preview(page).getByTestId('table-next').click();
    await expect(table).toContainText('AS-0006');
    await preview(page).getByLabel('Select AS-0006').check();
    await done(page, 3);

    await toggle(entry(await group(page, 'Form Logics'), 'Read only'));
    await expect(preview(page).getByTestId('data-table')).toContainText('AS-0001'); // still loads
    await expect(preview(page).getByLabel('Select AS-0001')).toBeDisabled();
    await page.getByTestId('step-4-read').click();
    await complete(page);
  });

  test('61 Dynamic list with limits', async ({ page }) => {
    await open(page, '61-dynamic-list-with-limits');
    await studioLabReady(page);
    await notDone(page, 0);
    const add = preview(page).getByRole('button', { name: /Add new/ });
    const remove = preview(page).locator('.fjs-repeat-row-remove');
    await expect(remove).toHaveCount(0); // 2 rows, minimum 2
    await add.click();
    await add.click();
    await expect(add).toHaveCount(0);
    await expect(preview(page).getByTestId('list-limit')).toContainText('maximum reached');
    await preview(page).getByLabel('Part', { exact: true }).nth(3).fill('Fuse');
    await done(page, 0);

    await entry(await group(page, 'Rows'), 'Maximum rows').locator('input').fill('6');
    await done(page, 1);
    await expect(add).toHaveCount(1);

    for (let i = 0; i < 4 && (await remove.count()) > 0; i++) {
      const n = await remove.count();
      await remove.first().click();
      await expect(remove).not.toHaveCount(n);
    }
    await expect(remove).toHaveCount(0);
    expect((await labData(page)).parts).toHaveLength(2);
    await entry(await group(page, 'Rows'), 'Minimum rows').locator('input').fill('0');
    await done(page, 2);

    await expect(remove).toHaveCount(2);
    await remove.first().click();
    await expect(remove).toHaveCount(1);
    await remove.first().click();
    await complete(page);
    await expect(preview(page).getByTestId('list-limit')).toContainText('0 of 6 rows');
  });

  test('62 HTML with data', async ({ page }) => {
    await open(page, '62-html-with-data');
    await studioLabReady(page);
    await notDone(page, 0);
    const view = preview(page).locator('.fjs-form-field-html');
    await expect(view).toContainText('Planned work');
    await preview(page).getByLabel('Site').fill('North-01');
    await done(page, 0);
    await expect(view).toContainText('The site North-01 is closed');

    const key = () => group(page, 'Content from data').then((g) => entry(g, 'Data key').locator('input'));
    await (await key()).fill('');
    await done(page, 1);
    await expect(view).toHaveText('No notice for this visit.');

    await (await key()).fill('unsafe');
    await done(page, 2);
    await expect(view).toContainText('a link');
    await expect(view.locator('script')).toHaveCount(0);
    await expect(view.locator('[onerror]')).toHaveCount(0);
    await expect(view.locator('a[href]')).toHaveCount(0);

    await submit(page);
    await expect(submitResult(page)).toHaveText('Submitted: no errors');
    expect(await page.evaluate(() => (window as any).__fgLab.submit().data)).toEqual({ site_name: 'North-01' });
    await page.getByTestId('step-3-read').click();
    await complete(page);
  });

  test('63 Image capture and annotation', async ({ page }) => {
    await open(page, '63-image-capture-and-annotation');
    await studioLabReady(page);
    await notDone(page, 0);
    const marks = async () => (await labData(page)).site_marks?.marks || [];
    const svg = preview(page).getByTestId('ann-svg');
    const drag = async (from: [number, number], to: [number, number]) => {
      const b = (await svg.boundingBox())!;
      await page.mouse.move(b.x + b.width * from[0], b.y + b.height * from[1]);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width * ((from[0] + to[0]) / 2), b.y + b.height * ((from[1] + to[1]) / 2), { steps: 4 });
      await page.mouse.move(b.x + b.width * to[0], b.y + b.height * to[1], { steps: 4 });
      await page.mouse.up();
    };
    await expect(preview(page).getByTestId('ann-list')).toContainText('Arrow');
    await preview(page).getByRole('button', { name: 'Box', exact: true }).click();
    await drag([0.58, 0.15], [0.86, 0.46]);
    await done(page, 0);
    const box = (await marks())[1];
    expect(box.x2).toBeGreaterThan(box.x1); // image pixels: the picture is 800 wide
    expect(box.x2).toBeLessThanOrEqual(800);

    await preview(page).getByRole('button', { name: 'Remove mark 1: Arrow' }).click();
    await done(page, 1);
    expect(await marks()).toHaveLength(1);

    await entry(await group(page, 'Annotation'), 'Maximum marks').locator('input').fill('1');
    await done(page, 2);
    await expect(preview(page).getByRole('status').filter({ hasText: 'mark' })).toContainText('maximum 1 reached');
    await preview(page).getByRole('button', { name: 'Box', exact: true }).click();
    await drag([0.1, 0.6], [0.3, 0.8]);
    expect(await marks()).toHaveLength(1);

    await toggle(entry(await group(page, 'Form Logics'), 'Read only'));
    await complete(page);
    await expect(preview(page).getByTestId('ann-tools')).toHaveCount(0);
    await expect(preview(page).getByRole('button', { name: /Remove mark/ })).toHaveCount(0);
    await expect(preview(page).getByTestId('ann-download')).toBeVisible();
  });
});
