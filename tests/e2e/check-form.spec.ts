import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import { test, expect, layoutInvariants } from './helpers';

// The Check page: mistakes with their repairs, why a field is as it is, test cases, plain Form.js. The form is invented.
const FORM = {
  type: 'default', id: 'Repair', schemaVersion: 19, components: [
    { type: 'select', id: 'a', key: 'priority', label: 'Priority', values: [{ label: 'Low', value: 'low' }, { label: 'High', value: 'high' }, { label: 'Critical', value: 'critical' }] },
    { type: 'textfield', id: 'b', key: 'phone', label: 'Phone', conditional: { hide: '=priority not in ("critical")' }, validate: { required: true } },
    { type: 'textfield', id: 'c', key: 'room', label: 'Room', conditional: { hide: '=priority != "urgent"' } },
    { type: 'number', id: 'g', key: 'days', label: 'Days', validate: { min: 9, max: 3 } },
    { type: 'textfield', id: 'd', key: 'name', label: 'Name', validate: { required: true } },
    { type: 'textfield', id: 'f', key: 'note', label: 'Note', requiredExpression: '=priority = "high"' },
    { type: 'button', id: 'e', key: 'go', label: 'Send', action: 'submit' }
  ]
};
/** the same form without mistakes */
const GOOD = { ...FORM, components: FORM.components.filter((c) => c.key !== 'room' && c.key !== 'days').map((c) => (c.key === 'phone' ? { ...c, conditional: { hide: '=priority != "critical"' } } : c)) };
const upload = (page: Page, form: object, name = 'repair.form') => page.getByTestId('form-file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(form)) });
const openCheck = async (page: Page, form: object = FORM) => {
  await page.goto('/check');
  await upload(page, form);
  await expect(page.getByTestId('check-findings')).toBeVisible();
  await expect(page.getByTestId('check-live').getByLabel('Name')).toBeVisible();
};
const picture = async (page: Page) => {
  await expect(page.getByTestId('check-page')).toBeVisible();
  await layoutInvariants(page);
  const axe = await new AxeBuilder({ page }).include('[data-testid=check-page]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
};
const things = (page: Page) => page.getByTestId('check-findings').getByTestId('check-thing');
const live = (page: Page) => page.getByTestId('check-live');
const why = (page: Page) => page.getByTestId('check-why');
const choosePriority = async (page: Page, option: string) => {
  await live(page).locator('.fjs-form-field-select .fjs-input-group').click();
  await live(page).locator('.fjs-dropdownlist-item', { hasText: option }).click();
};

test('mistakes are repaired with one click, and the file comes back; nothing is sent @mobile', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.url()); });
  await page.goto('/check');
  await picture(page);
  await openCheck(page);
  await expect(page.getByTestId('check-findings').getByRole('heading')).toHaveText('3 things to fix');
  await expect(page.getByTestId('check-download')).toHaveCount(0);
  await picture(page);
  // what is typed in stays while the form is repaired
  await live(page).getByLabel('Name').fill('Ada');
  await things(page).filter({ hasText: '=not(priority in ("critical"))' }).getByRole('button', { name: 'Fix it' }).click();
  await expect(page.getByTestId('check-done')).toContainText('Fixed: Hide on Phone');
  await things(page).filter({ hasText: 'Days' }).getByRole('button', { name: 'Swap them' }).click();
  await expect(page.getByTestId('check-done')).toContainText('Done on Days: “Swap them”');
  // "urgent" is no option: the reader says which one was meant
  await things(page).filter({ hasText: 'Room' }).getByRole('button', { name: 'High', exact: true }).click();
  await expect(page.getByTestId('check-done')).toContainText('Fixed: Hide on Room, now with “High”');
  await expect(page.getByTestId('check-findings').getByRole('heading')).toHaveText('Nothing to fix');
  await expect(live(page).getByLabel('Name')).toHaveValue('Ada');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('check-download').click()]);
  expect(file.suggestedFilename()).toBe('repair-fixed.form');
  const out = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
  expect([out.components[1].conditional.hide, out.components[2].conditional.hide, out.components[3].validate]).toEqual(['=not(priority in ("critical"))', '=priority != "high"', { min: 3, max: 9 }]);
  await page.getByTestId('check-undo').click();
  await expect(things(page)).toHaveCount(1);
  await expect(things(page)).toContainText('Room');
  expect(sent).toEqual([]);
});

test('a click on a field says why it is so, and a button turns it around @mobile', async ({ page }) => {
  await openCheck(page, GOOD);
  await expect(page.getByTestId('check-findings').getByRole('heading')).toHaveText('Nothing to fix');
  // hidden fields have a place in the form
  await live(page).getByRole('button', { name: 'Phone' }).click();
  await expect(why(page)).toContainText('Phone is hidden');
  await expect(why(page)).toContainText('Its Hide rule is true: =priority != "critical".');
  await expect(page.getByTestId('check-send')).toContainText('Cannot be sent yet: Name');
  await picture(page);
  await why(page).getByRole('button', { name: 'Priority is Critical' }).click();
  await expect(why(page)).toContainText('Phone is required');
  await expect(live(page).getByLabel('Phone')).toBeVisible();
  // the answer follows what is filled in
  await live(page).getByLabel('Name').click();
  await page.keyboard.type('Ada');
  await expect(why(page)).toContainText('Name is required');
  await expect(page.getByTestId('check-send')).toContainText('Cannot be sent yet: Phone');
  await live(page).getByLabel('Phone').fill('123');
  await expect(page.getByTestId('check-send')).toContainText('it can be sent');
  await choosePriority(page, 'High');
  await expect(live(page).getByRole('button', { name: 'Phone' })).toBeVisible();
  await expect(page.getByTestId('check-send')).toContainText('Note');
  await live(page).getByLabel('Note').click();
  await expect(why(page)).toContainText('Its Required rule is true: =priority = "high"');
  await live(page).getByRole('button', { name: 'Send' }).click();
  await expect(why(page)).toContainText('does not lock a Submit button');
  await picture(page);
});

test('the clicked field stays where it is while the reason above it closes, and the keyboard works too', async ({ page }) => {
  // a page that can scroll: at its very top there is nothing to scroll back
  await page.setViewportSize({ width: 1280, height: 480 });
  await openCheck(page, GOOD);
  await live(page).getByRole('button', { name: 'Phone' }).click();
  await expect(why(page)).toContainText('Phone');
  const note = live(page).getByLabel('Note');
  await note.scrollIntoViewIfNeeded();
  const before = (await note.boundingBox())!.y;
  await note.click();
  await expect(why(page)).toContainText('Note');
  expect(Math.abs((await note.boundingBox())!.y - before)).toBeLessThan(3);
  await page.keyboard.press('Shift+Tab');
  await expect(why(page)).toContainText('Name');
  await page.keyboard.press('Shift+Tab');
  await expect(live(page).getByRole('button', { name: 'Phone' })).toBeFocused();
  await expect(why(page)).toContainText('Phone is hidden');
});

test('fields in a hidden group and in the rows of a list have their own answer', async ({ page }) => {
  await openCheck(page, { type: 'default', id: 'Rows', components: [
    { type: 'textfield', id: 'n', key: 'name', label: 'Name' },
    { type: 'group', id: 'g', label: 'Delivery', path: 'delivery', conditional: { hide: '=name = null or name = ""' }, components: [{ type: 'textfield', id: 's', key: 'street', label: 'Street' }] },
    { type: 'dynamiclist', id: 'l', label: 'Items', path: 'items', isRepeating: true, allowAddRemove: true, defaultRepetitions: 2, components: [{ type: 'checkbox', id: 'k', key: 'broken', label: 'Broken' }, { type: 'textfield', id: 'w', key: 'reason', label: 'Reason', conditional: { hide: '=this.broken != true' } }] }
  ] });
  await live(page).getByRole('button', { name: 'Delivery' }).click();
  await expect(why(page)).toContainText('Delivery is hidden');
  const reasons = live(page).getByRole('button', { name: 'Reason' });
  await expect(reasons).toHaveCount(2);
  await live(page).getByLabel('Broken').nth(1).check();
  await expect(reasons).toHaveCount(1);
  await reasons.click();
  await expect(why(page)).toContainText('Reason is hidden');
  await live(page).getByLabel('Reason').click();
  await expect(why(page)).toContainText('Reason is free to use');
  // only the picked row is marked
  await expect(live(page).locator('.ck-field.on')).toHaveCount(1);
  await live(page).getByLabel('Name').fill('Ada');
  await live(page).getByLabel('Street').click();
  await expect(why(page)).toContainText('Street');
  await picture(page);
});

test('all rules, found by typing, and shown in the form', async ({ page }) => {
  const big = { type: 'default', id: 'Big', components: Array.from({ length: 12 }, (_, g) => ({ type: 'group', id: `g${g}`, label: `Part ${g + 1}`, components: Array.from({ length: 6 }, (_, i) => ({ type: 'textfield', id: `f${g}_${i}`, key: `k${g}_${i}`, label: `Item ${g + 1}.${i + 1}`, ...(i === 3 ? { conditional: { hide: `=k${g}_0 = "x"` } } : {}) })) })) };
  await page.goto('/check');
  await upload(page, big);
  await page.getByTestId('check-rules').click();
  const list = page.getByTestId('check-rules-list');
  await expect(list.getByRole('heading')).toHaveText('12 rules');
  await page.getByTestId('check-filter').fill('item 7.4');
  await expect(list.locator('li')).toHaveCount(1);
  await list.getByRole('button', { name: 'Show Item 7.4 in the form' }).click();
  await expect(why(page)).toContainText('Item 7.4 is free to use');
  await expect(why(page)).toBeInViewport();
  await picture(page);
  await page.getByTestId('check-back').click();
  await expect(page.getByTestId('check-findings')).toBeVisible();
});

test('test cases: run one in the form, download them as a test file', async ({ page }) => {
  await openCheck(page);
  await page.getByTestId('check-tests').click();
  const cases = page.getByTestId('check-cases');
  await expect(cases.locator('li').first()).toContainText('Phone is');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('check-vitest').click()]);
  expect(file.suggestedFilename()).toBe('repair.test.mjs');
  expect(fs.readFileSync((await file.path())!, 'utf8')).toContain('readFileSync("repair.form"');
  const [json] = await Promise.all([page.waitForEvent('download'), page.getByTestId('check-json').click()]);
  expect(JSON.parse(fs.readFileSync((await json.path())!, 'utf8'))[0]).toMatchObject({ field: 'phone', rule: 'conditional.hide' });
  await picture(page);
  await cases.getByRole('button', { name: 'Run: Note is required when Priority is High' }).click();
  await expect(why(page)).toContainText('Note is required');
  await expect(live(page)).toContainText('High');
});

test('plain Form.js: what it does not know, and a way without it @mobile', async ({ page }) => {
  await openCheck(page);
  await page.getByTestId('check-plain').click();
  await expect(page.getByTestId('check-plain-text')).toContainText('Required by a rule');
  await picture(page);
  await page.getByTestId('check-plain-text').getByRole('button', { name: /^Read more/ }).click();
  await expect(page).toHaveURL(/\/issues\/required-only-sometimes$/);
  // the form is still open on the way back
  await page.goBack();
  await expect(page.getByTestId('form-name')).toHaveText('repair.form');
});

test('a form that Form.js refuses says so, and works after the repair', async ({ page }) => {
  await page.goto('/check');
  await upload(page, { type: 'default', id: 'Twice', components: [{ type: 'textfield', id: 'a', key: 'x', label: 'One' }, { type: 'textfield', id: 'a', key: 'y', label: 'Two' }] });
  await expect(things(page)).toContainText('is used twice');
  await things(page).getByRole('button', { name: 'Give it a new id' }).click();
  await expect(page.getByTestId('check-findings').getByRole('heading')).toHaveText('Nothing to fix');
  await expect(live(page).getByLabel('Two')).toBeVisible();
  await expect(page.getByTestId('check-refused')).toHaveCount(0);
});

test('the example, another form, and files that are no form', async ({ page }) => {
  await page.goto('/check');
  await upload(page, { a: 1 }, 'x.json');
  await expect(page.getByTestId('form-why')).toContainText('not a Form.js form');
  await page.getByTestId('form-sample').click();
  await expect(page.getByTestId('check-findings').getByRole('heading')).toHaveText('3 things to fix');
  await page.getByTestId('form-close').click();
  await expect(page.getByTestId('form-open')).toBeVisible();
});

test('Ask answers in short and leads to the field on the Check page @mobile', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  const say = async (t: string) => { await page.getByTestId('ask-input').fill(t); await page.getByTestId('ask-input').press('Enter'); };
  const last = page.locator('.ask-turn:last-child');
  // no form yet
  await say('check my form');
  await expect(last.getByTestId('ask-say')).toContainText('Open your form on the Check page');
  await last.getByTestId('ask-see-check').click();
  await expect(page).toHaveURL(/\/check$/);
  await expect(page.getByTestId('ask')).toHaveCount(0);
  await upload(page, FORM);
  await expect(page.getByTestId('check-findings')).toBeVisible();
  // the form is open in Ask, too; the page is open already
  await page.getByTestId('ask-open').click();
  await say('why is the room hidden?');
  await expect(last.getByTestId('ask-see-check')).toHaveText('See it on my form');
  await last.getByTestId('ask-see-check').click();
  await expect(why(page)).toContainText('Room is hidden');
  await expect(why(page)).toBeInViewport();
  await page.goto('/feel');
  await page.getByTestId('ask-open').click();
  await page.getByTestId('ask-tab-form').click();
  await upload(page, FORM);
  await page.getByTestId('ask-tab-ask').click();
  await say('Analyze this form and tell me why the Submit button is disabled');
  await expect(last.getByTestId('ask-say')).toContainText('Name: Field is required');
  await last.getByTestId('ask-see-check').click();
  await expect(why(page)).toContainText('does not lock a Submit button');
});

test('a rule that is added in Ask is in the form of the page at once', async ({ page }) => {
  await openCheck(page, GOOD);
  await page.getByTestId('ask-open').click();
  await page.getByTestId('ask-input').fill('hide the note when priority is low');
  await page.getByTestId('ask-input').press('Enter');
  await page.getByTestId('ask-to-form').click();
  await page.getByTestId('form-add').click();
  await page.getByTestId('form-check-open').click();
  await expect(page.getByTestId('check-done')).toContainText('Hide Note when Priority is Low');
  await choosePriority(page, 'Low');
  await expect(live(page).getByRole('button', { name: 'Note' })).toBeVisible();
});

test('voice: the note says where the sound goes, and turns it off again', async ({ page }) => {
  // a speech service that listens and hears nothing
  await page.addInitScript(() => {
    localStorage.setItem('fg-speech', JSON.stringify({ service: true }));
    class Fake extends EventTarget { onstart?: () => void; onend?: () => void; start() { setTimeout(() => { this.onstart?.(); this.dispatchEvent(new Event('start')); }, 20); } stop() { this.onend?.(); this.dispatchEvent(new Event('end')); } abort() { this.stop(); } }
    (window as any).SpeechRecognition = (window as any).webkitSpeechRecognition = Fake;
  });
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await page.getByTestId('ask-mic').click();
  await page.getByTestId('ask-voice-off').click();
  await expect(page.getByTestId('ask')).toContainText('Voice is off. The button asks you again next time.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('fg-speech')!).service)).toBe(false);
  await page.getByTestId('ask-mic').click();
  await expect(page.getByRole('button', { name: 'Turn on voice' })).toBeVisible();
});

test('"Read more" opens the page about the mistake, and the old address with a number leads there too', async ({ page }) => {
  await openCheck(page);
  await things(page).filter({ hasText: 'Days' }).getByRole('button', { name: /^Read more/ }).click();
  await expect(page).toHaveURL(/\/issues\/wrong-validation-settings$/);
  const title = await page.getByRole('heading', { level: 1 }).textContent();
  expect(title).not.toContain('Not found');
  await page.goto('/issues/52-wrong-validation-settings');
  await expect(page).toHaveURL(/\/issues\/wrong-validation-settings$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!);
});
