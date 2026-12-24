// "Use your own React component": choose a file, answer what it does not say, take the folder.
import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, layoutInvariants } from './helpers';

const fixture = (name: string) => ({ name, mimeType: 'text/plain', buffer: readFileSync(`tests/unit/fixtures/own/${name}.txt`) });
const css = { name: 'star-rating.css', mimeType: 'text/css', buffer: Buffer.from('.on { color: gold }') };
const choose = (page: Page, files: ReturnType<typeof fixture>[]) => page.getByTestId('own-file').setInputFiles(files);
const code = (page: Page) => page.getByTestId('own-code');
const saved = async (page: Page, button: string) => {
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByTestId(button).click()]);
  return { name: d.suggestedFilename(), text: readFileSync((await d.path())!, 'latin1') };
};

test('from Components to the folder of an own file @mobile', async ({ page }) => {
  await page.goto('/components');
  await page.getByTestId('own-link').click();
  await choose(page, [fixture('StarRating.tsx'), css]);
  await expect(page.getByTestId('own-found')).toHaveText('value holds a number, onChange reports a change.');
  await expect(page.getByTestId('own-settings').getByRole('checkbox')).toHaveCount(2);
  await expect(page.getByTestId('own-command')).toHaveText('npx shadcn@latest add ./star-rating.json');
  await expect(page.getByTestId('own-folder').getByRole('tab')).toHaveText(['star-rating-field.ts', 'StarRating.tsx', 'star-rating.css', 'react-field.ts', 'react-panel.ts']);
  await layoutInvariants(page);

  // what is chosen on the left is in the file on the right, and in both downloads
  await page.getByTestId('own-label').fill('How was it?');
  await page.getByTestId('own-type').fill('My Stars');
  await page.getByRole('button', { name: 'color' }).click();
  await page.getByRole('checkbox', { name: /size/ }).uncheck();
  await expect(code(page)).toContainText("label: 'How was it?'");
  await expect(code(page)).toContainText('MyStarsField');
  await expect(code(page)).toContainText('max: {');
  await expect(code(page)).not.toContainText('size: {');
  const json = await saved(page, 'own-json');
  expect(json.name).toBe('my-stars.json');
  const item = JSON.parse(json.text);
  expect(item.files.map((f: any) => f.target)).toContain('~/src/formjs/my-stars/my-stars-field.ts');
  expect(item.dependencies).toEqual(['preact@^10.29.5']);
  const zip = await saved(page, 'own-zip');
  expect(zip.name).toBe('my-stars.zip');
  expect(zip.text).toContain('src/formjs/my-stars/StarRating.tsx');

  // the visitor's own file is shown as it came
  await page.getByRole('tab', { name: 'StarRating.tsx' }).click();
  await expect(code(page)).toContainText('export function StarRating');
  await layoutInvariants(page);
});

test('a file that does not say its kind of value: one question', async ({ page }) => {
  await page.goto('/components/your-own');
  await choose(page, [fixture('ColorSwatches.jsx')]);
  await expect(page.getByTestId('own-folder')).toHaveCount(0);
  await page.getByTestId('own-kind').selectOption('text');
  await expect(code(page)).toContainText("kind: 'text'");
  await expect(page.getByRole('tab').first()).toHaveText('color-swatches-field.js');
});

test('a file that needs another one: it is asked for', async ({ page }) => {
  await page.goto('/components/your-own');
  await choose(page, [fixture('StarRating.tsx')]);
  await expect(page.getByTestId('own-missing')).toContainText('./star-rating.css');
  await page.getByTestId('own-more').setInputFiles([css]);
  await expect(page.getByTestId('own-folder').getByRole('tab')).toHaveCount(5);
  await page.getByTestId('own-close').click();
  await choose(page, [css, fixture('StarRating.tsx')]);
  await expect(page.getByTestId('own-folder').getByRole('tab')).toHaveCount(5);
});

test('one from shadcn/ui: one command, and a file of its own after a change', async ({ page }) => {
  await page.goto('/components/your-own');
  await page.getByTestId('own-slider').click();
  await expect(page.getByTestId('own-command')).toHaveText('npx shadcn@latest add https://samabaasi.github.io/formjs/r/shadcn/slider.json');
  await expect(page.getByTestId('own-json')).toHaveCount(0);
  await expect(code(page)).toContainText("from '@/components/ui/slider'");
  await page.getByTestId('own-label').fill('Budget');
  await expect(page.getByTestId('own-command')).toHaveText('npx shadcn@latest add ./slider.json');
  expect(JSON.parse((await saved(page, 'own-json')).text).registryDependencies).toEqual(['slider']);
});

test('says what is wrong with a file, and with a name that is taken', async ({ page }) => {
  await page.goto('/components/your-own');
  const file = (name: string, text: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  await choose(page, [file('notes.css', 'a {}')]);
  await expect(page.getByRole('alert')).toContainText('Choose a component file');
  await choose(page, [file('broken.tsx', 'export function (')]);
  await expect(page.getByTestId('own-why')).toContainText('could not be read as JavaScript');
  await page.getByTestId('own-close').click();
  await choose(page, [file('sum.ts', 'export const sum = 1;')]);
  await expect(page.getByTestId('own-why')).toContainText('No component found in sum.ts');
  await page.getByTestId('own-close').click();
  await choose(page, [file('Any.jsx', 'export const Any = (props) => <Other {...props} />;')]);
  await expect(page.getByTestId('own-why')).toContainText('takes no properties');
  await page.getByTestId('own-close').click();
  await choose(page, [fixture('StarRating.tsx'), css]);
  await page.getByTestId('own-type').fill('number');
  await expect(page.getByRole('alert')).toContainText('has a field “number” already');
  await expect(page.getByTestId('own-folder')).toHaveCount(0);
});

test('icons: another one from the list, or an own .svg file', async ({ page }) => {
  await page.goto('/components/your-own?take=star-rating');
  await page.getByRole('group', { name: 'Icon' }).getByRole('button', { name: 'heart' }).click();
  await expect(code(page)).toContainText('M27 37.5c-7.5');
  const svg = (text: string) => ({ name: 'my.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
  await page.getByTestId('own-svg').setInputFiles(svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><script>alert(1)</script><path d="M3 3h18v18H3z"/></svg>'));
  await expect(code(page)).toContainText('M3 3h18v18H3z');
  await expect(code(page)).not.toContainText('alert');
  await expect(page.locator('.ow-tile path[d="M3 3h18v18H3z"]')).toHaveCount(1);
  await page.getByTestId('own-svg').setInputFiles(svg('no drawing'));
  await expect(page.getByRole('alert')).toContainText('No drawing found');
});

test('a whole form: running, its rules, what it sends, and its command @mobile', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/components');
  const whole = page.getByTestId('own-whole'), send = page.getByTestId('whole-send');
  await page.getByRole('button', { name: 'Report a claim' }).click();
  await send.waitFor();
  await expect(page.getByTestId('whole-command')).toHaveText('npx shadcn@latest add https://samabaasi.github.io/formjs/r/forms/report-a-claim.json');
  // the car is asked about only when it was the car
  await expect(whole.locator('.car-damage')).toHaveCount(0);
  await whole.getByLabel('Step 1').selectOption({ label: 'Car' });
  await whole.getByLabel('Step 2').selectOption({ label: 'Crash' });
  await expect(whole.locator('.car-damage')).toBeVisible();
  await expect(whole.locator('.line-items')).toHaveCount(0);
  await whole.getByLabel('Step 1').selectOption({ label: 'Home' });
  await whole.getByLabel('Step 2').selectOption({ label: 'Water' });
  await expect(whole.locator('.car-damage')).toHaveCount(0);
  await expect(whole.locator('.line-items')).toBeVisible();
  await send.click();
  await expect(page.getByTestId('whole-sent')).toHaveText('3 answers are missing.');
  await layoutInvariants(page);
  // the shortest form, filled in to the end
  await page.getByRole('button', { name: 'Ask for leave' }).click();
  await whole.getByRole('button', { name: 'Family' }).click();
  await whole.getByLabel('First day').fill('2031-01-13'); await whole.getByLabel('Last day').fill('2031-01-15');
  await send.click();
  await expect(page.getByTestId('whole-sent')).toContainText('"kind": "family"');
  await expect(page.getByTestId('whole-sent')).toContainText('"days": 3');
  await layoutInvariants(page);
  expect(errors).toEqual([]);
});

test('all whole forms run, ask for what is missing, and can be read by a screen reader', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/components');
  const row = page.getByRole('group', { name: 'A whole form' }).getByRole('button');
  await expect(row).toHaveCount(10);
  for (const name of await row.allTextContents()) {
    await row.filter({ hasText: name }).click();
    await page.getByTestId('own-whole').getByRole('heading', { name, exact: true }).waitFor();
    await page.getByTestId('whole-send').click();
    await expect(page.getByTestId('whole-sent')).toContainText('missing');
    const { violations } = await new AxeBuilder({ page }).include('[data-testid=own-whole]').analyze();
    expect(violations.map((v) => `${name}: ${v.id} ${v.nodes[0].target}`)).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('a ready one: from the gallery, tried in a form, changed, and back @mobile', async ({ page }) => {
  await page.goto('/components');
  await expect(page.locator('.ow-ready > ul > li')).toHaveCount(12);
  await page.getByRole('button', { name: 'Telecom', exact: true }).click();
  await expect(page.locator('.ow-ready > ul > li').first()).toHaveAttribute('data-testid', 'ready-plan-builder');
  await page.getByRole('button', { name: 'All 111' }).click();
  await expect(page.locator('.ow-ready > ul > li')).toHaveCount(111);
  await layoutInvariants(page);
  await page.getByRole('button', { name: 'Rate', exact: true }).click();
  await expect(page.locator('.ow-ready > ul > li')).toHaveCount(4);
  await page.getByTestId('take-star-rating').click();
  await expect(page).toHaveURL(/take=star-rating$/);
  await expect(page.getByTestId('own-command')).toHaveText('npx shadcn@latest add https://samabaasi.github.io/formjs/r/star-rating.json');
  const form = page.getByTestId('own-try');
  await form.getByRole('button', { name: '4 of 5' }).click();
  await expect(page.getByTestId('own-data')).toHaveText('4');
  // another first value: the form follows and keeps the answer, and the command becomes a file
  await page.getByLabel('First value of max').fill('7');
  await expect(form.locator('.star-rating button')).toHaveCount(7);
  await expect(page.getByTestId('own-data')).toHaveText('4');
  await expect(code(page)).toContainText("max: { kind: 'number', default: 7 }");
  await expect(page.getByTestId('own-command')).toHaveText('npx shadcn@latest add ./star-rating.json');
  await form.getByLabel('Lock the form').check();
  await expect(form.locator('.star-rating button').first()).toBeDisabled();
  await layoutInvariants(page);
  // back, or "All components": the same group is there
  const four = async () => { await expect(page).toHaveURL(/\/components\?show=Rate$/); await expect(page.locator('.ow-ready > ul > li')).toHaveCount(4); };
  await page.goBack();
  await four();
  await page.getByTestId('take-star-rating').click();
  await page.getByTestId('own-close').click();
  await four();
});

test('Components opens with the ready ones; old addresses and the search lead to the right place @mobile', async ({ page }) => {
  await page.goto('/components');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('111 components for your forms');
  await expect(page.locator('.car-damage')).toBeInViewport();
  // a form asked for on the same page, as the search does it
  await page.goto('/components/your-own?form=ask-for-leave');
  await expect(page).toHaveURL(/\/components\?form=ask-for-leave$/);
  await expect(page.getByTestId('own-whole').getByRole('heading', { name: 'Ask for leave' })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').or(page.getByRole('searchbox')).first().fill('Report a claim');
  await page.getByRole('option', { name: /Report a claim/ }).or(page.getByRole('link', { name: /Report a claim/ })).first().click();
  await expect(page).toHaveURL(/form=report-a-claim$/);
  await expect(page.getByTestId('own-whole').getByRole('heading', { name: 'Report a claim' })).toBeVisible();
  // the own component is one step away, and leads back
  await page.goto('/components');
  await page.getByTestId('own-link').click();
  await page.getByTestId('own-all').click();
  await expect(page.getByTestId('own-gallery')).toBeVisible();
});

/** what a reader does with each one, and what the form's data says then */
const DOES: [name: string, act: (form: Locator, page: Page) => Promise<unknown>, data: unknown][] = [
  ['star-rating', (f) => f.getByRole('button', { name: '3 of 5' }).click(), 3],
  ['mood-scale', (f) => f.getByRole('button', { name: '5 of 5, Great' }).click(), 5],
  ['score-scale', (f) => f.getByRole('button', { name: '10' }).click(), 10],
  ['question-table', async (f) => { await f.getByLabel('Delivery: Good').check(); await f.getByLabel('Price: Bad').check(); }, { Delivery: 'Good', Price: 'Bad' }],
  ['yes-no', (f) => f.getByRole('button', { name: 'No' }).click(), false],
  ['on-off-switch', (f) => f.getByRole('switch').click(), true],
  ['button-choice', (f) => f.getByRole('button', { name: 'Large' }).click(), 'large'],
  ['choice-cards', (f) => f.getByRole('button', { name: /Express/ }).click(), 'express'],
  ['chip-choice', async (f) => { await f.getByRole('button', { name: 'Visit' }).click(); await f.getByRole('button', { name: 'Email' }).click(); }, ['visit', 'email']],
  ['ranking-list', async (f) => { await f.getByRole('button', { name: 'Move Speed up' }).click(); await f.getByRole('button', { name: 'Move Speed up' }).click(); }, ['speed', 'price', 'quality']],
  ['two-lists', async (f) => { await f.getByRole('button', { name: 'Legal' }).click(); await f.getByRole('button', { name: 'Support' }).click(); await f.getByRole('button', { name: 'Legal' }).click(); }, ['support']],
  ['color-swatches', (f) => f.getByRole('button', { name: '#f5a524' }).click(), '#f5a524'],
  ['seat-picker', async (f) => { for (const s of ['D1', 'D2', 'D3']) await f.getByRole('button', { name: `Seat ${s}` }).click(); }, ['D2', 'D3']],
  ['number-slider', async (f) => { await f.getByRole('slider').focus(); await f.getByRole('slider').press('End'); }, 100],
  ['range-slider', async (f) => { await f.getByLabel('From').press('ArrowRight'); await f.getByLabel('To').press('ArrowLeft'); }, [1, 99]],
  ['number-stepper', async (f) => { for (let i = 0; i < 3; i++) await f.getByRole('button', { name: 'More' }).click(); await f.getByRole('button', { name: 'Less' }).click(); }, 2],
  ['money-input', async (f) => { await f.getByRole('textbox').fill('1.234,50'); await f.getByRole('textbox').blur(); }, 1234.5],
  ['duration-input', async (f) => { await f.getByLabel('hours').fill('2'); await f.getByLabel('minutes').fill('15'); }, 135],
  ['size-input', async (f) => { await f.getByLabel('width').fill('60'); await f.getByLabel('height').fill('40.5'); }, { width: 60, height: 40.5 }],
  ['share-out', async (f) => { await f.getByLabel('Rent').fill('70'); await f.getByLabel('Food').fill('30'); }, { rent: 70, food: 30 }],
  ['item-amounts', async (f) => { await f.getByRole('button', { name: 'More Tea' }).click(); await f.getByRole('button', { name: 'More Coffee' }).click(); await f.getByRole('button', { name: 'Less Coffee' }).click(); }, { tea: 1 }],
  ['code-boxes', async (f, page) => { await f.getByRole('textbox').click(); await page.keyboard.type('12a34 56789'); }, '123456'],
  ['phone-input', async (f) => { await f.getByLabel('Country code').selectOption('AT'); await f.getByRole('textbox', { name: 'Phone number' }).fill('0664 123 45'); }, '+4366412345'],
  ['tag-input', async (f, page) => { await f.getByRole('textbox').click(); await page.keyboard.type('urgent,call back'); await page.keyboard.press('Enter'); await page.keyboard.type('x,'); await page.keyboard.press('Backspace'); }, ['urgent', 'call back']],
  ['counted-text', (f) => f.getByRole('textbox').fill('Hello'), 'Hello'],
  ['masked-input', async (f, page) => { await f.getByRole('textbox').click(); await page.keyboard.type('ab123456'); }, 'AB-1234-56'],
  ['markdown-input', async (f) => { await f.getByRole('textbox').fill('now'); await f.getByRole('textbox').selectText(); await f.getByRole('button', { name: 'Bold' }).click(); }, '**now**'],
  ['month-calendar', async (f) => { await f.getByRole('button', { name: 'Next month' }).click(); await f.getByRole('button', { name: 'Previous month' }).click(); await f.locator('.today').click(); }, 'TODAY'],
  ['date-range', async (f) => { await f.getByLabel('From', { exact: true }).fill('2026-12-30'); await f.getByLabel('To', { exact: true }).fill('2027-01-02'); await expect(f.getByText('4 days')).toBeVisible(); }, { from: '2026-12-30', to: '2027-01-02' }],
  ['month-picker', async (f) => { await f.getByRole('button', { name: 'Next year' }).click(); await f.getByRole('button', { name: 'Mar' }).click(); }, 'NEXT-03'],
  ['weekday-picker', async (f) => { await f.getByRole('button', { name: 'Fri' }).click(); await f.getByRole('button', { name: 'Mon' }).click(); }, ['monday', 'friday']],
  ['time-slots', async (f) => { await expect(f.getByRole('button', { name: '10:00' })).toBeDisabled(); await f.getByRole('button', { name: '10:30' }).click(); }, '10:30'],
  ['birth-date', async (f) => { await f.getByLabel('Day').fill('29'); await f.getByLabel('Month').selectOption('2'); await f.getByLabel('Year').fill('2023'); await expect(f.getByRole('alert')).toHaveText('This day does not exist.'); await f.getByLabel('Year').fill('2024'); }, '2024-02-29'],
  ['opening-hours', async (f) => { await f.getByRole('checkbox', { name: 'Monday' }).check(); await f.getByRole('checkbox', { name: 'Sunday' }).check(); await f.getByRole('checkbox', { name: 'Sunday' }).uncheck(); await f.getByLabel('Monday to').fill('18:30'); }, { monday: { from: '09:00', to: '18:30' } }],
  ['signature-pad', async (f, page) => { const b = (await f.locator('canvas').boundingBox())!; await page.mouse.move(b.x + 30, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 90, b.y + 70, { steps: 5 }); await page.mouse.up(); }, 'PICTURE'],
  ['read-and-agree', async (f, page) => { await page.getByLabel('First value of text').fill('One more sentence to read. '.repeat(60)); await expect(f.getByRole('checkbox', { name: 'I have read this' })).toBeDisabled(); await f.getByRole('region').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await f.getByRole('checkbox', { name: 'I have read this' }).check(); }, true],
  ['place-input', async (f) => { await f.getByRole('button', { name: 'Use where I am' }).click(); await expect(f.getByLabel('Latitude')).toHaveValue('48.2'); }, { lat: 48.2, lng: 16.3 }],
  ['step-select', async (f) => { await f.getByLabel('Step 1').selectOption('software'); await f.getByLabel('Step 2').selectOption('mail'); }, 'software/mail'],
  ['reason-input', async (f) => { await f.getByLabel('Other', { exact: true }).check(); await f.getByLabel('The other reason').fill('Moved'); }, { reason: 'other', text: 'Moved' }],
  ['row-picker', async (f) => { await f.getByText('Book shop').click(); await f.getByRole('checkbox', { name: /129/ }).last().check(); await expect(f.getByText('2 rows, 153.90 EUR')).toBeVisible(); }, ['r1', 'r3']],
  ['amount-unit', async (f) => { await f.getByLabel('Amount', { exact: true }).fill('12.5'); await f.getByLabel('Unit', { exact: true }).selectOption('l'); }, { amount: 12.5, unit: 'l' }],
  ['percent-input', async (f) => { await f.getByRole('textbox').fill('140'); await expect(f.getByRole('alert')).toBeVisible(); await f.getByRole('textbox').fill('6,5'); }, 6.5],
  ['line-items', async (f, page) => { await f.getByLabel('Item 1', { exact: true }).fill('Chair'); await f.getByLabel('Amount of item 1').fill('2'); await f.getByLabel('Price of item 1').fill('180'); await f.getByRole('button', { name: 'Add a row' }).click(); await page.keyboard.type('Lamp'); await expect(f.getByText('360.00 EUR')).toBeVisible(); }, [{ text: 'Chair', amount: 2, price: 180 }, { text: 'Lamp', amount: 1, price: 0 }]],
  ['mileage-claim', async (f) => { await f.getByLabel('Distance in km').fill('71'); await f.getByLabel('and back').check(); }, { distance: 71, back: true, rate: 0.3, amount: 42.6 }],
  ['body-measures', async (f) => { await f.getByLabel('Height in cm').fill('178'); await f.getByLabel('Weight in kg').fill('74'); }, { heightCm: 178, weightKg: 74, bmi: 23.4 }],
  ['suggest-input', (f) => f.locator('input').first().fill('Fire and smoke'), 'Fire and smoke'],
  ['quick-text', async (f) => { await f.getByRole('textbox').fill('Hello.'); await f.getByRole('button', { name: 'One page is missing' }).click(); await f.getByRole('textbox').pressSequentially(' two'); }, 'Hello. One page is missing: two'],
  ['bulk-values', (f) => f.getByRole('textbox').fill('a1, a2\na1;a3'), ['a1', 'a2', 'a3']],
  ['key-values', async (f) => { await f.getByLabel('Name 1').fill('color'); await f.getByLabel('Value 1').fill('gray'); await f.getByRole('button', { name: 'Add a row' }).click(); await f.getByLabel('Name 2').fill('size'); }, { color: 'gray', size: '' }],
  ['link-input', async (f) => { await f.getByRole('textbox').fill('example.org/offer'); await f.getByRole('textbox').blur(); }, 'https://example.org/offer'],
  ['repeat-input', async (f) => { await f.getByLabel('First time').fill('alex@example.org'); await f.getByLabel('Type it again').fill('alex@example.com'); await f.getByLabel('Type it again').blur(); await expect(f.getByRole('alert')).toBeVisible(); await f.getByLabel('Type it again').fill('alex@example.org'); }, 'alex@example.org'],
  ['due-date', (f) => f.getByLabel('Another day').fill('2031-01-15'), '2031-01-15'],
  ['leave-days', async (f) => { await f.getByLabel('First day').fill('2026-12-28'); await f.getByLabel('Last day').fill('2026-12-31'); await f.getByLabel('only half of it').last().check(); }, { from: '2026-12-28', to: '2026-12-31', halfFirst: false, halfLast: true, days: 3.5 }],
  ['week-hours', async (f) => { await f.getByLabel('Hours on monday').fill('8'); await f.getByLabel('Hours on friday').fill('99'); await expect(f.getByText('20 of 40 hours')).toBeVisible(); }, { monday: 8, friday: 12 }],
  ['period-input', async (f) => { await f.getByLabel('From: month').selectOption('03'); await f.getByLabel('From: year').fill('2021'); await f.getByLabel('until now').check(); }, { from: '2021-03', to: null }],
  ['visit-window', async (f) => { await f.getByRole('group', { name: 'Part of the day' }).getByRole('button').last().click(); await f.getByRole('group', { name: 'Day', exact: true }).getByRole('button').first().click(); }, { date: 'ANY', part: 'evening' }],
  ['decision-buttons', async (f) => { await f.getByRole('button', { name: 'Reject' }).click(); await f.getByLabel('Reason').fill('Short'); await expect(f.getByText('at least 10 characters')).toBeVisible(); await f.getByLabel('Reason').fill('The second quote is missing.'); }, { decision: 'reject', reason: 'The second quote is missing.' }],
  ['yes-details', async (f) => { await f.getByRole('button', { name: 'Yes' }).click(); await f.getByLabel('Please give details').pressSequentially('One claim'); }, { answer: true, details: 'One claim' }],
  ['value-change', async (f) => { await f.getByLabel('New', { exact: true }).fill('7500'); await expect(f.getByText('+2,500 EUR (+50 %)')).toBeVisible(); }, 7500],
  ['risk-matrix', (f) => f.getByRole('button', { name: '8, middle: likelihood 2, impact 4' }).click(), { likelihood: 2, impact: 4, score: 8 }],
  ['quote-compare', async (f) => { await f.getByLabel('Supplier 1').fill('North'); await f.getByLabel('Amount 1 in EUR').fill('4200'); await f.getByLabel('Supplier 2').fill('Blue'); await f.getByLabel('Amount 2 in EUR').fill('3900'); await f.getByLabel('Choose quote 1').check(); await f.getByLabel('Why not the lowest one?').fill('Faster'); }, { quotes: [{ supplier: 'North', amount: 4200 }, { supplier: 'Blue', amount: 3900 }], chosen: 'North', reason: 'Faster' }],
  ['weighted-score', async (f) => { for (const n of ['Price: 4', 'Quality: 5', 'Delivery: 3']) await f.getByRole('button', { name: `${n} of 5` }).click(); }, { scores: { price: 4, quality: 5, delivery: 3 }, total: 4.2 }],
  ['consent-choices', async (f) => { await f.getByRole('button', { name: 'No: I accept the terms' }).click(); await expect(f.getByRole('alert')).toBeVisible(); await f.getByRole('button', { name: 'Yes: I accept the terms' }).click(); await f.getByRole('button', { name: 'No: Send me offers by email' }).click(); }, { answers: { terms: true, offers: false }, at: 'ANY' }],
  ['case-notes', async (f) => { await f.getByLabel('New note').fill('Called.'); await f.getByRole('button', { name: 'Add the note' }).click(); await f.getByLabel('New note').fill('Wrong one'); await f.getByRole('button', { name: 'Add the note' }).click(); await f.getByRole('button', { name: 'Take the note back' }).first().click(); }, [{ at: 'ANY', text: 'Called.' }]],
  ['person-name', async (f) => { await f.getByLabel('Given name').fill('Edda'); await f.getByLabel('Family name').fill('Linden'); }, { given: 'Edda', family: 'Linden' }],
  ['address-fields', async (f) => { await f.getByLabel('Street and number').fill('12 Garden Street'); await f.getByLabel('Postal code').fill('ab1 2cd'); await f.getByLabel('City').fill('Northfield'); }, { street: '12 Garden Street', more: '', postcode: 'AB1 2CD', city: 'Northfield', country: '' }],
  ['country-select', async (f) => { const b = f.locator('input').first(); await b.fill('nl'); await b.blur(); await expect(b).toHaveValue('Netherlands'); }, 'NL'],
  ['contact-person', async (f) => { await f.getByLabel('Name', { exact: true }).fill('Timo Farrow'); await f.getByLabel('Email').fill('sam@example'); await f.getByLabel('Email').blur(); await expect(f.getByRole('alert')).toBeVisible(); await f.getByLabel('Email').fill('sam@example.org'); }, { name: 'Timo Farrow', role: '', phone: '', email: 'sam@example.org' }],
  ['people-list', async (f, page) => { await f.getByRole('button', { name: 'Add a person' }).click(); await page.keyboard.type('Robin'); await f.getByLabel('Date of birth of person 1').fill('2015-03-02'); await f.getByLabel('Who is person 1').selectOption('child'); await f.getByRole('button', { name: 'Add a person' }).click(); }, [{ name: 'Robin', born: '2015-03-02', relation: 'child' }]],
  ['id-document', async (f) => { await f.getByLabel('Number').fill('x123 4567'); await f.getByLabel('Country').selectOption('NL'); await f.getByLabel('Valid until').fill('2020-01-01'); await expect(f.getByRole('alert')).toHaveText('This document has expired.'); await f.getByLabel('Valid until').fill('2090-01-01'); }, { kind: 'passport', number: 'X1234567', country: 'NL', expires: '2090-01-01' }],
  ['iban-input', async (f) => { const b = f.getByRole('textbox'); await b.fill('DE89 3704 0044 0532 0130 01'); await b.blur(); await expect(f.getByRole('alert')).toHaveText('This IBAN has a typing error.'); await b.fill('de89370400440532013000'); await b.blur(); await expect(b).toHaveValue('DE89 3704 0044 0532 0130 00'); }, 'DE89370400440532013000'],
  ['bic-input', (f) => f.getByRole('textbox').fill('abcddeffxxx'), 'ABCDDEFFXXX'],
  ['creditor-reference', (f) => f.getByRole('textbox').fill('rf18 5390 0754 7034'), 'RF18539007547034'],
  ['amount-per', async (f) => { await f.getByLabel('Amount in EUR').fill('100'); await f.getByLabel('How often').selectOption('week'); await expect(f.getByText('5,200 EUR per year')).toBeVisible(); }, { amount: 100, per: 'week', yearly: 5200 }],
  ['loan-terms', async (f) => { await f.getByLabel('Amount in EUR').fill('12000'); await f.getByRole('button', { name: '48 months' }).click(); }, { amount: 12000, months: 48, rate: 6.5, payment: 284.58 }],
  ['owner-shares', async (f, page) => { await f.getByRole('button', { name: 'Add an owner' }).click(); await page.keyboard.type('Edda'); await f.getByLabel('Percent of owner 1').fill('60'); await expect(f.getByText('60 % named, 40 % not named')).toBeVisible(); }, [{ name: 'Edda', share: 60 }]],
  ['tax-residences', async (f) => { await f.getByLabel('Country 1').selectOption('NL'); await f.getByLabel('Why is there no number 1').fill('Applied for'); }, [{ country: 'NL', number: '', reason: 'Applied for' }]],
  ['vat-number', (f) => f.getByRole('textbox').fill('de 123 456 789'), 'DE123456789'],
  ['inspection-list', async (f) => { await f.getByRole('button', { name: 'Brakes: OK' }).click(); await f.getByRole('button', { name: 'Lights: Fault' }).click(); await f.getByLabel('What is wrong: Lights').fill('Rear lamp'); await expect(f.getByText('2 of 3 checked, 1 fault')).toBeVisible(); }, { brakes: { state: 'ok', note: '' }, lights: { state: 'fault', note: 'Rear lamp' } }],
  ['code-scan', (f) => f.getByRole('textbox').fill('9521234543213'), '9521234543213'],
  ['measured-value', async (f) => { await f.getByLabel('Value in bar').fill('3.9'); await expect(f.getByText('Below the range')).toBeVisible(); }, { value: 3.9, ok: false }],
  ['meter-reading', (f) => f.getByRole('textbox').fill('048213'), 48213],
  ['stamp-time', async (f) => { await f.getByRole('button', { name: 'I have arrived' }).click(); await f.getByRole('button', { name: 'Undo' }).click(); await f.getByRole('button', { name: 'I have arrived' }).click(); }, 'ANY'],
  ['work-timer', async (f) => { await f.getByRole('button', { name: 'Start' }).click(); await f.getByRole('button', { name: 'Stop' }).click(); await f.getByLabel('Minutes').fill('45'); }, { minutes: 45, started: 'ANY', stopped: 'ANY' }],
  ['imei-input', async (f) => { const b = f.getByRole('textbox'); await b.fill('490154203237517'); await b.blur(); await expect(f.getByRole('alert')).toBeVisible(); await b.fill('490154203237518'); }, '490154203237518'],
  ['iccid-input', (f) => f.getByRole('textbox').fill('8999 0000 0000 0000 013'), '8999000000000000013'],
  ['vin-input', (f) => f.getByRole('textbox').fill('1m8gdm9axkp042788'), '1M8GDM9AXKP042788'],
  ['gtin-input', (f) => f.getByRole('textbox').fill('9521234543213'), '9521234543213'],
  ['container-number', (f) => f.getByRole('textbox').fill('csqu 305438 3'), 'CSQU3054383'],
  ['search-select', async (f, page) => { await f.getByRole('button', { name: 'Choose' }).click(); await page.keyboard.type('aus'); await expect(f.getByRole('option')).toHaveCount(1); await page.keyboard.press('Enter'); await expect(f.getByRole('button', { name: 'Vienna' })).toBeFocused(); }, 'vie'],
  ['multi-select', async (f, page) => { await f.getByRole('combobox').click(); await page.keyboard.type('leg'); await page.keyboard.press('Enter'); await f.getByRole('option', { name: 'Finance' }).click(); await f.getByRole('option', { name: 'Sales' }).click(); await f.getByRole('button', { name: 'Remove Finance' }).click(); await page.keyboard.press('Escape'); }, ['legal', 'sales']],
  ['user-picker', async (f) => { await f.getByRole('searchbox').fill('finance'); await f.getByRole('button', { name: /Ada Moreau/ }).click(); await expect(f.getByRole('button', { name: 'Change' })).toBeVisible(); }, 'ada'],
  ['date-time', async (f) => { await f.getByRole('button', { name: 'Tomorrow 14:00' }).click(); await expect(f.getByText(/tomorrow$/)).toBeVisible(); await f.getByLabel('Day', { exact: true }).fill('2031-01-15'); await f.getByLabel('Time', { exact: true }).fill('09:30'); }, '2031-01-15T09:30'],
  ['file-upload', async (f) => {
    const file = (name: string, size: number) => ({ name, mimeType: 'text/plain', buffer: Buffer.alloc(size, 'a') });
    await f.getByLabel('Choose files').setInputFiles([file('big.txt', 1_200_000), file('note.txt', 3)]);
    await expect(f.getByRole('alert')).toHaveText('big.txt is larger than 200 kB.');
    await f.getByLabel('Choose files').setInputFiles(file('second.txt', 3)); await f.getByRole('button', { name: 'Remove second.txt' }).click();
  }, [{ name: 'note.txt', size: 3, type: 'text/plain', ref: 'data:text/plain;base64,YWFh' }]],
  ['car-damage', async (f) => { await f.getByRole('button', { name: 'Left front door' }).click(); await f.getByRole('button', { name: 'Dent' }).click(); await f.getByLabel('Note: Left front door').fill('Cart'); await f.getByRole('button', { name: 'Hood' }).press('Enter'); await f.getByRole('button', { name: 'Broken' }).click(); await f.getByRole('button', { name: 'Not damaged: Hood' }).click(); }, [{ part: 'left-front-door', damage: 'dent', note: 'Cart' }]],
  ['cover-picker', (f) => f.getByRole('button', { name: /^Plus 19 EUR a month/ }).click(), { cover: 'Plus', price: 19 }],
  ['plan-builder', async (f) => { await f.getByRole('group', { name: 'Data' }).getByRole('button', { name: '20 GB' }).click(); await f.getByRole('group', { name: 'Minutes' }).getByRole('button', { name: '500' }).click(); await f.getByLabel('Second SIM').check(); await expect(f.getByText('18 EUR a month')).toBeVisible(); }, { data: '20 GB', minutes: '500', extras: ['Second SIM'], price: 18 }],
  ['number-picker', async (f) => { await f.getByLabel('Digits you like').fill('777'); await expect(f.getByRole('group', { name: 'Free numbers' }).getByRole('button')).toHaveCount(1); await f.getByRole('button', { name: '030 155 7777' }).click(); }, '0301557777'],
  ['router-lights', async (f) => { await f.getByRole('button', { name: 'Power: off' }).click(); for (const now of ['off', 'green', 'blinking']) await f.getByRole('button', { name: `Internet: ${now}` }).click(); await expect(f.getByText('Internet red')).toBeVisible(); }, { power: 'on', internet: 'red', wifi: 'off', phone: 'off' }],
  ['tooth-chart', async (f) => { await f.getByRole('button', { name: 'Crown' }).click(); await f.getByRole('button', { name: 'Tooth 24' }).click(); await f.getByRole('button', { name: 'Tooth 11' }).press('Enter'); await f.getByRole('button', { name: 'Tooth 11: Crown' }).press('Enter'); }, { 24: 'crown' }],
  ['outline-marks', async (f) => { const plan = f.locator('.plan svg'), box = (await plan.boundingBox())!; await plan.click({ position: { x: box.width / 4, y: box.height / 2 } }); await f.getByLabel('Kind of mark 1').selectOption('wound'); await f.getByRole('button', { name: 'Mark 1: move' }).press('ArrowUp'); await f.getByLabel('Note for mark 1').fill('Left'); }, [{ x: 'ANY', y: 'ANY', kind: 'wound', note: 'Left' }]],
  ['dose-plan', async (f) => { await f.getByLabel('Medicine 1', { exact: true }).fill('Example'); await f.getByRole('button', { name: 'morning 0' }).click(); await f.getByRole('button', { name: 'morning ½' }).click(); await f.getByRole('button', { name: 'night 0' }).click(); await f.getByLabel('Meal 1').selectOption('after'); await expect(f.getByText('1-0-0-½')).toBeVisible(); }, [{ medicine: 'Example', morning: 1, noon: 0, evening: 0, night: 0.5, meal: 'after' }]],
  ['job-history', async (f) => {
    const job = async (n: number, place: string, from: string) => { await f.getByLabel(`Employer ${n}`).fill(place); await f.getByLabel(`Work ${n}`).fill('Work'); await f.getByLabel(`First month ${n}`).fill(from); };
    await job(1, 'North', '2016-09'); await f.getByLabel('Last month 1').fill('2019-03'); await f.getByRole('button', { name: 'Add a job' }).click(); await job(2, 'Blue', '2019-11'); await f.getByLabel('still there').last().check();
    await expect(f.getByText('free for 7 m')).toBeVisible();
  }, [{ place: 'North', role: 'Work', from: '2016-09', to: '2019-03' }, { place: 'Blue', role: 'Work', from: '2019-11', to: null }]],
  ['skill-levels', async (f) => { await f.getByRole('button', { name: 'English: Teach it' }).click(); await f.getByLabel('Another skill').fill('Welding'); await f.getByRole('button', { name: 'Add', exact: true }).click(); await f.getByRole('button', { name: 'Welding: Use it' }).click(); }, { english: 5, Welding: 3 }],
  ['photo-notes', async (f, page) => { await photo(f); const b = (await f.locator('canvas').boundingBox())!; await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + 80, b.y + 50, { steps: 4 }); await page.mouse.up(); await expect(f.getByRole('button', { name: 'Undo' })).toBeEnabled(); }, 'JPEG'],
  ['photo-input', (f) => photo(f), 'JPEG'],
  ['photo-list', async (f) => { await photo(f); await f.getByLabel('Note for photo 1').fill('Front door'); }, [{ photo: 'JPEG', note: 'Front door' }]],
  ['photo-crop', async (f) => { await photo(f); await f.getByRole('button', { name: 'Corner top left' }).press('ArrowRight'); await f.getByRole('button', { name: 'Turn' }).click(); }, 'JPEG'],
  ['photo-redact', async (f) => { await photo(f); await f.getByRole('button', { name: 'Add a bar' }).click(); await f.getByRole('button', { name: 'Bar 1' }).press('Shift+ArrowRight'); }, 'JPEG'],
  ['before-after', async (f) => { await photo(f, 'Photo before the work'); await photo(f, 'Photo after the work'); await f.getByRole('slider').press('ArrowRight'); }, { before: 'JPEG', after: 'JPEG' }],
  ['two-sides', async (f) => { await photo(f, 'Photo of the front'); await expect(f.getByText('Now turn it over.')).toBeVisible(); await photo(f, 'Photo of the back'); }, { front: 'JPEG', back: 'JPEG' }]
];
/** a small picture as a file, for the components that take photos */
async function photo(f: Locator, label?: string) {
  const file = await f.page().evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 }), g = c.getContext('2d')!; g.fillStyle = '#8ab'; g.fillRect(0, 0, 1600, 1000); g.fillStyle = '#c33'; g.fillRect(200, 200, 500, 300); return c.toDataURL('image/png').split(',')[1]; });
  await (label ? f.getByLabel(label) : f.locator('input[type=file]')).setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(file, 'base64') });
  await f.locator('img, canvas').first().waitFor();
}
/** what a value says, where the moment or the picture itself does not matter */
const plain = (now: unknown, wanted: unknown): unknown => (wanted === 'ANY' ? (now ? 'ANY' : now) : wanted === 'JPEG' ? String(now).slice(0, 23).replace('data:image/jpeg;base64,', 'JPEG') : Array.isArray(wanted) && Array.isArray(now) && now.length === wanted.length ? now.map((x, i) => plain(x, wanted[i]))
  : wanted && now && typeof wanted === 'object' && typeof now === 'object' && !Array.isArray(wanted) ? Object.fromEntries(Object.entries(now).map(([k, x]) => [k, plain(x, (wanted as any)[k])])) : now);
for (const part of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) test(`every ready one can be filled in, locked and read by a screen reader (${part + 1} of 10)`, async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 48.2, longitude: 16.3 });
  expect(DOES).toHaveLength(111);
  for (const [name, act, data] of DOES.filter((_, i) => i % 10 === part)) await test.step(name, async () => {
    await page.goto(`/components/your-own?take=${name}`);
    const form = page.getByTestId('own-try'), shown = page.getByTestId('own-data');
    await form.locator(`.fjs-form-field-${name}`).waitFor();
    await act(form, page);
    const now = new Date(), today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    if (data === 'PICTURE') await expect(shown).toContainText('data:image/png;base64');
    else await expect.poll(async () => plain(JSON.parse((await shown.textContent())!), data), { message: name }).toEqual(data === 'TODAY' ? today : data === 'NEXT-03' ? `${now.getFullYear() + 1}-03` : data);
    const seen = await new AxeBuilder({ page }).include('[data-testid=own-try]').exclude('.fjs-powered-by').analyze();
    expect(seen.violations.filter((v) => ['serious', 'critical'].includes(v.impact!)).map((v) => `${name}: ${v.id} ${v.nodes[0]?.target} ${v.nodes[0]?.failureSummary?.slice(0, 160)}`)).toEqual([]);
    await form.getByLabel('Lock the form').check();
    await expect(form.locator('.fjs-form-field :is(input:not([aria-label^="Pull between"]), select, textarea):enabled')).toHaveCount(0);
  });
});

test('a card, a notice and a badge show something: a folder without questions, and the choice between several files', async ({ page }) => {
  await page.goto('/components/your-own');
  await choose(page, [fixture('card.tsx')]);
  await expect(page.getByTestId('own-found')).toHaveText('Card shows something and takes no answer, so nothing from it goes into the form’s data.');
  await expect(page.getByTestId('own-settings').getByRole('checkbox')).toHaveCount(2);
  await expect(page.getByTestId('own-folder').getByRole('tab')).toHaveText(['card-field.tsx', 'card.tsx', 'react-field.ts', 'react-panel.ts']);
  await expect(code(page)).toContainText('<CardContent>{text}</CardContent>');
  await layoutInvariants(page);
  // it was meant as an input after all: then the page asks for the rest
  await page.getByText('Not right?').click();
  await page.getByTestId('own-kind').selectOption('text');
  await expect(page.getByTestId('own-value')).toBeVisible();
  await expect(page.getByTestId('own-folder')).toHaveCount(0);

  // three files at once: one folder at a time, only with the files of that component
  await page.getByTestId('own-close').click();
  await choose(page, [fixture('alert.tsx'), fixture('badge.tsx'), fixture('StarRating.tsx'), css]);
  await page.getByTestId('own-main').selectOption('Badge');
  await expect(page.getByTestId('own-folder').getByRole('tab')).toHaveText(['badge-field.tsx', 'badge.tsx', 'react-field.ts', 'react-panel.ts']);
  await page.getByTestId('own-main').selectOption('StarRating');
  await expect(page.getByTestId('own-folder').getByRole('tab')).toHaveText(['star-rating-field.ts', 'StarRating.tsx', 'star-rating.css', 'react-field.ts', 'react-panel.ts']);
});
