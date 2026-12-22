// The component pages: every variant runs in the real viewer with the real Properties Panel.
// Each test does what a reader does on the page and checks the data the field writes.
import type { Page } from '@playwright/test';
import { test, expect, layoutInvariants } from './helpers';

const data = (page: Page) => page.evaluate(() => (window as any).__fgLab.getData());
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  await expect(page.getByTestId('component-page')).toBeVisible();
  await page.waitForFunction(() => (window as any).__fgLab?.viewer);
  await expect(page.getByTestId('panel').locator('.bio-properties-panel-header')).toBeVisible();
};
const preview = (page: Page) => page.getByTestId('preview');
const field = (page: Page, label: string) => preview(page).locator('.fjs-form-field').filter({ has: page.locator(`label:text-is("${label}"), label .fjs-label-content:text-is("${label}")`) }).first();
const options = (page: Page) => preview(page).getByRole('option');

test('components index: a card per component, each opens its page @mobile', async ({ page }) => {
  await page.goto('/components');
  await expect(page.getByTestId('components-index')).toBeVisible();
  await expect(page.locator('.cmp-card')).toHaveCount(9);
  await page.getByTestId('component-card-attachment').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Attachment');
  await expect(page.getByTestId('component-prev')).toContainText('Image annotation');
  await layoutInvariants(page);
});

test('dropdown: option rules follow another answer; the panel edits a rule', async ({ page }) => {
  await ready(page, '/components/dropdown');
  await field(page, 'Team').locator('input').click();
  await expect(options(page)).toHaveText(['Field crew', 'Service desk']);
  await options(page).first().click();
  expect((await data(page)).team).toBe('field');
  // a new category hides the chosen option: the value is cleared
  await field(page, 'Category').locator('.fjs-input-group').click();
  await preview(page).locator('.fjs-dropdownlist-item', { hasText: 'Access' }).click();
  await expect.poll(async () => (await data(page)).team).toBeNull();
  await field(page, 'Team').locator('input').click();
  await expect(options(page)).toHaveText(['Access office']);
  // the panel: the rule list has three rules, the third shows one option
  const rules = page.getByTestId('fg-option-rules');
  await rules.locator('.bio-properties-panel-group-header').click();
  await expect(rules.locator('.bio-properties-panel-collapsible-entry')).toHaveCount(3);
});

test('dropdown: several values, search, keyboard and remove', async ({ page }) => {
  await ready(page, '/components/dropdown?v=multi');
  const input = field(page, 'Skills').locator('input');
  await input.click();
  await input.fill('clo');
  await expect(options(page)).toHaveText(['Cloud']);
  await page.keyboard.press('Enter');
  expect((await data(page)).skills).toEqual(['security', 'cloud']);
  await page.keyboard.press('Backspace');
  expect((await data(page)).skills).toEqual(['security']);
  await field(page, 'Skills').getByRole('button', { name: 'Remove Security' }).click();
  expect((await data(page)).skills).toEqual([]);
});

test('dropdown: options from a FEEL expression', async ({ page }) => {
  await ready(page, '/components/dropdown?v=feel');
  await field(page, 'Owner team').locator('input').click();
  await expect(options(page)).toHaveText(['Service desk', 'Field crew']);
  await options(page).nth(1).click();
  expect((await data(page)).owner).toBe('t2');
});

test('dropdown: mock API search, the request log and a failed request', async ({ page }) => {
  await ready(page, '/components/dropdown?v=api');
  await page.getByTestId('cmp-tab-api').click();
  await page.getByTestId('api-delay').selectOption('0');
  await field(page, 'Team').locator('input').click();
  await expect(options(page)).toHaveCount(12);
  await field(page, 'Team').locator('input').fill('field');
  await expect.poll(async () => options(page).count()).toBeLessThan(12);
  await expect(page.getByTestId('api-log')).toContainText('search "field"');
  await page.keyboard.press('Escape');
  await page.getByTestId('api-fail').click();
  await field(page, 'Team').locator('input').click();
  await expect(preview(page).locator('.fg-dd-state.error')).toBeVisible();
  await expect(page.getByTestId('api-log').locator('.st.error')).toHaveCount(1);
  await preview(page).getByRole('button', { name: 'Retry' }).click();
  await expect(options(page)).toHaveCount(12);
});

test('dropdown: cascading clears the child when the parent changes', async ({ page }) => {
  await ready(page, '/components/dropdown?v=cascade');
  await expect(field(page, 'Site').locator('.fg-dd-hint')).toHaveText('Choose region first.');
  await field(page, 'Region').locator('input').click();
  await options(page).filter({ hasText: 'North' }).click();
  await field(page, 'Site').locator('input').click();
  await expect(options(page).first()).toContainText('North');
  await options(page).nth(1).click();
  expect((await data(page)).site).toMatch(/^north-/);
  await field(page, 'Region').locator('input').click();
  await options(page).filter({ hasText: 'South' }).click();
  await expect.poll(async () => (await data(page)).site).toBeNull();
});

test('dropdown: the large-list picker pages on scroll', async ({ page }) => {
  await ready(page, '/components/dropdown?v=large');
  await field(page, 'Assets').locator('.fg-dd-control').click();
  const dialog = page.getByTestId('dd-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('option')).toHaveCount(25);
  await dialog.getByRole('option').nth(0).click();
  await dialog.getByRole('option').nth(2).click();
  await dialog.getByTestId('dd-list').evaluate((el) => { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll')); });
  await expect(dialog.getByRole('option')).toHaveCount(50);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();
  await expect(field(page, 'Assets').locator('.fg-dd-chip')).toHaveCount(2);
});

test('dropdown: a read-only field loads the labels of its stored ids', async ({ page }) => {
  await ready(page, '/components/dropdown?v=readonly');
  await expect(field(page, 'Site').locator('input')).toHaveValue(/^North-02/);
  await expect(field(page, 'Assets').locator('.fg-dd-chip')).toHaveCount(2);
  await expect(field(page, 'Assets').locator('.fg-dd-chip').first()).toContainText('AS-0007');
  await expect(field(page, 'Assets').getByRole('button', { name: /Remove/ })).toHaveCount(0);
});

test('date & time: three stored formats; a FEEL rule blocks a past date', async ({ page }) => {
  await ready(page, '/components/datetime');
  await field(page, 'Visit day').locator('input').fill('2026-05-04');
  await field(page, 'Visit time').locator('input').fill('08:15');
  await field(page, 'Visit at').locator('input').fill('2026-05-04T08:15');
  const d = await data(page);
  expect([d.visit_day, d.visit_time, d.visit_at]).toEqual(['2026-05-04', '08:15:00', '2026-05-04 08:15:00']);
  await page.getByTestId('variant-rules').click();
  await page.waitForFunction(() => (window as any).__fgLab?.viewer);
  await field(page, 'Due date').locator('input').fill('2020-01-01');
  await page.getByTestId('cmp-submit').click();
  await expect(preview(page)).toContainText('The due date cannot be in the past.');
});

test('radio and checklist: rules, no match, merge mode', async ({ page }) => {
  await ready(page, '/components/radio-checklist');
  await expect(field(page, 'Urgency').getByRole('radio')).toHaveCount(3);
  await field(page, 'Category').locator('.fjs-input-group').click();
  await preview(page).locator('.fjs-dropdownlist-item', { hasText: 'Access' }).click();
  await expect(page.getByTestId('options-note')).toBeVisible();
  await page.getByTestId('variant-checklist').click();
  await page.waitForFunction(() => (window as any).__fgLab?.viewer);
  await expect(preview(page).getByRole('checkbox', { name: /Called the user|Remote session/ })).toHaveCount(2);
  await preview(page).getByRole('checkbox', { name: 'Hardware' }).check();
  await expect(preview(page).getByRole('checkbox', { name: 'Photo taken' })).toBeVisible();
});

test('dynamic list: add stops at the maximum, remove at the minimum', async ({ page }) => {
  await ready(page, '/components/dynamic-list');
  const add = preview(page).locator('.fjs-repeat-render-add');
  const remove = preview(page).locator('.fjs-repeat-row-remove');
  await expect(remove).toHaveCount(0); // 2 rows, minimum 2
  await add.click();
  await add.click();
  await expect(add).toHaveCount(0); // 4 rows, maximum 4
  await expect(page.getByTestId('list-limit')).toContainText('maximum reached');
  expect((await data(page)).parts).toHaveLength(4);
  await remove.first().click();
  await remove.first().click();
  await expect(remove).toHaveCount(0);
  expect((await data(page)).parts).toHaveLength(2);
});

test('html: content from data; unsafe content does not run', async ({ page }) => {
  await ready(page, '/components/html');
  await expect(preview(page).locator('h3')).toHaveText('Planned work');
  await page.getByTestId('variant-sanitised').click();
  await page.waitForFunction(() => (window as any).__fgLab?.viewer);
  await expect(preview(page)).toContainText('Hello');
  await expect(preview(page).locator('script')).toHaveCount(0);
  await expect(preview(page).locator('[onerror]')).toHaveCount(0);
  await expect(preview(page).locator('a[href^="javascript"]')).toHaveCount(0);
});

test('attachment: limits, pending files and upload at submit', async ({ page }) => {
  await ready(page, '/components/attachment');
  await page.getByTestId('cmp-submit').click();
  await expect(preview(page).locator('.fjs-form-field-error')).toBeVisible(); // required
  await field(page, 'Evidence').locator('input[type=file]').setInputFiles([
    { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') },
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }
  ]);
  await expect(page.getByTestId('file-problems')).toContainText('notes.txt');
  await expect(page.getByTestId('file-list').locator('li.pending')).toHaveCount(1);
  await page.getByTestId('cmp-submit').click();
  await expect(page.getByTestId('cmp-tabpanel')).toContainText('"uploaded"');
  await expect.poll(async () => (await data(page)).evidence?.[0]?.ref).toMatch(/^file-/);
  await expect(page.getByTestId('file-list').locator('li.stored')).toHaveCount(1);
  await page.getByTestId('variant-stored').click();
  await page.waitForFunction(() => (window as any).__fgLab?.viewer);
  await expect(page.getByTestId('file-list').locator('li')).toHaveCount(2);
  await expect(preview(page).getByRole('button', { name: /Remove/ })).toHaveCount(0);
});

test('table+: a FEEL row filter, search, paging and selection', async ({ page }) => {
  await ready(page, '/components/table');
  const table = preview(page).getByTestId('data-table');
  await expect(table.locator('tbody tr')).toHaveCount(4); // 5 open rows, 4 per page
  await expect(preview(page).locator('.fg-table-foot')).toContainText('5 rows');
  await preview(page).getByRole('checkbox', { name: 'Show closed visits' }).check();
  await expect(preview(page).locator('.fg-table-foot')).toContainText('7 rows');
  await preview(page).getByTestId('table-next').click();
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await preview(page).getByTestId('table-search').fill('south');
  await expect(table.locator('tbody tr')).toHaveCount(2);
  await table.getByRole('checkbox', { name: 'Select V-103' }).check();
  expect((await data(page)).visits_done).toEqual(['V-103']);
});

test('table+: API pages are requests; read-only still loads and marks the value', async ({ page }) => {
  await ready(page, '/components/table?v=api');
  await page.getByTestId('cmp-tab-api').click();
  await page.getByTestId('api-delay').selectOption('0');
  const table = preview(page).getByTestId('data-table');
  await expect(table.locator('tbody tr')).toHaveCount(6);
  await preview(page).getByTestId('table-next').click();
  await expect(table.locator('tbody tr').first()).toContainText('AS-0007');
  await expect(page.getByTestId('api-log')).toContainText('page 1');
  await table.getByRole('radio').first().check();
  expect((await data(page)).asset).toBe('AS-0007');
  await page.getByTestId('variant-readonly').click();
  await page.waitForFunction(() => (window as any).__fgLab?.viewer);
  await expect(preview(page).getByTestId('data-table').locator('tr.selected')).toContainText('AS-0003');
  await expect(preview(page).getByTestId('data-table').getByRole('radio').first()).toBeDisabled();
});

test('grid: a FEEL cell rule blocks submit; totals; add and remove rows', async ({ page }) => {
  await ready(page, '/components/grid');
  const grid = preview(page).getByTestId('grid');
  const hours2 = grid.getByRole('spinbutton', { name: 'Hours, row 2' });
  await page.getByTestId('cmp-submit').click();
  await expect(grid.locator('.fg-cell-error')).toHaveText('At most 12 hours a day');
  await expect(preview(page).locator('.fjs-form-field-error')).toContainText('1 cell to fix');
  await expect(grid.locator('td.total').last()).toHaveText('17');
  await hours2.fill('8');
  await hours2.blur();
  await expect(grid.locator('.fg-cell-error')).toHaveCount(0);
  await expect(grid.locator('td.total').last()).toHaveText('11');
  await preview(page).getByTestId('grid-add').click();
  await expect(grid.locator('tbody tr')).toHaveCount(3);
  await page.getByTestId('cmp-submit').click();
  await expect(grid.locator('.fg-cell-error')).toHaveText('Task is required'); // the new row's task
  await grid.getByRole('button', { name: 'Remove row 3' }).click();
  await page.getByTestId('cmp-submit').click();
  await expect(page.getByTestId('cmp-tabpanel')).toContainText('"errors": {}');
  expect((await data(page)).work_log[1].hours).toBe(8);
});

test('grid: CSV export guards formulas; import reads it back', async ({ page }) => {
  await ready(page, '/components/grid?v=csv');
  const download = page.waitForEvent('download');
  await preview(page).getByTestId('grid-export').click();
  const file = await download;
  const text = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
  expect(text).toContain("'=1+1");
  await preview(page).getByTestId('grid-file').setInputFiles({ name: 'parts.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
  await expect(preview(page).getByTestId('grid').locator('tbody tr')).toHaveCount(4);
  expect((await data(page)).parts[3].part).toBe('=1+1');
  expect((await data(page)).parts[2].qty).toBe(12);
});

test('image annotation: draw, text, undo and redo; marks are data in image pixels', async ({ page }) => {
  await ready(page, '/components/image-annotation');
  const svg = preview(page).getByTestId('ann-svg');
  await expect(svg.locator('line')).toHaveCount(1); // the arrow from the data
  await preview(page).getByRole('button', { name: 'Box' }).click();
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.4, { steps: 4 });
  await page.mouse.up();
  await expect(svg.locator('rect')).toHaveCount(1);
  const marks = (await data(page)).site_marks.marks;
  expect(marks[1]).toMatchObject({ tool: 'rect', x1: 480, y1: 100, x2: 600, y2: 200 });
  await preview(page).getByRole('button', { name: 'Text', exact: true }).click();
  await preview(page).getByTestId('ann-label').fill('Leak');
  await svg.click({ position: { x: box.width * 0.1, y: box.height * 0.9 } });
  await expect(preview(page).getByTestId('ann-list')).toContainText('Text "Leak"');
  await preview(page).getByTestId('ann-undo').click();
  await expect(preview(page).getByTestId('ann-list').locator('li')).toHaveCount(2);
  await preview(page).getByTestId('ann-redo').click();
  await expect(preview(page).getByTestId('ann-list').locator('li')).toHaveCount(3);
  await preview(page).getByRole('button', { name: 'Remove mark 1: Arrow' }).click();
  expect((await data(page)).site_marks.marks.map((m: any) => m.tool)).toEqual(['rect', 'text']);
  const download = page.waitForEvent('download');
  await preview(page).getByTestId('ann-download').click();
  expect((await download).suggestedFilename()).toBe('image-marked.png');
});

test('image annotation: upload a picture; read-only has no tools', async ({ page }) => {
  await ready(page, '/components/image-annotation?v=upload');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEUlEQVR4nGP8z8Dwn4EIwAQAOQUC/2ypRZMAAAAASUVORK5CYII=', 'base64');
  await preview(page).getByTestId('ann-file').setInputFiles({ name: 'site.png', mimeType: 'image/png', buffer: png });
  await expect(preview(page).locator('.fg-ann-stage img')).toHaveAttribute('alt', 'Picture: site.png');
  expect((await data(page)).photo_marks).toEqual({ image: { name: 'site.png', width: 4, height: 2 }, marks: [] });
  const tools = preview(page).getByTestId('ann-tools');
  await expect(tools.getByRole('button', { name: 'Box' })).toBeVisible(); // tools: arrow, box, text only
  await expect(tools.getByRole('button', { name: 'Pen' })).toHaveCount(0);
  await page.getByTestId('variant-readonly').click();
  await page.waitForFunction(() => (window as any).__fgLab?.viewer);
  await expect(preview(page).getByTestId('ann-svg').locator('rect')).toHaveCount(1);
  await expect(preview(page).getByTestId('ann-tools')).toHaveCount(0);
  await expect(preview(page).getByTestId('ann-list')).toContainText('Text "Rack B: no power"');
});

test('dynamic list: a read-only form offers no Add and no Remove', async ({ page }) => {
  await ready(page, '/components/dynamic-list');
  await preview(page).locator('.fjs-repeat-render-add').first().click();
  await expect(preview(page).locator('.fjs-repeat-row-remove').first()).toBeVisible();
  await page.evaluate(() => (window as any).__fgLab.viewer.setProperty('readOnly', true));
  await expect(preview(page).locator('.fjs-repeat-row-remove')).toHaveCount(0);
  await expect(preview(page).locator('.fjs-repeat-render-add')).toHaveCount(0);
});

test('component page: source files and Open in Studio', async ({ page }) => {
  await ready(page, '/components/dynamic-list');
  await page.getByTestId('cmp-tab-source').click();
  await expect(page.getByTestId('cmp-tabpanel').locator('figure.codeblock')).toBeVisible();
  await page.getByTestId('cmp-tabpanel').getByRole('button', { name: 'panel.ts' }).click();
  await expect(page.getByTestId('cmp-tabpanel')).toContainText('src/formjs/fields/panel.ts');
  await page.getByTestId('cmp-studio').click();
  await expect(page).toHaveURL(/\/studio\?sample=handoff/);
  await page.waitForFunction(() => (window as any).__fgLab?.getSchema?.().components?.some((c: any) => c.type === 'dynamiclist'));
});

test('component page on a phone: no sideways scroll @mobile', async ({ page }) => {
  await ready(page, '/components/dropdown?v=cascade');
  await field(page, 'Region').locator('input').click();
  await expect(options(page)).toHaveCount(4);
  await layoutInvariants(page);
});
