import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import { test, expect, layoutInvariants } from './helpers';

// "Add a rule" in Ask: a file goes in, a checked rule is added, the file comes out.
const FORM = {
  type: 'default', id: 'Trip', schemaVersion: 19, components: [
    { type: 'select', id: 'a', key: 'travel_kind', label: 'Kind of trip', values: [{ label: 'By train', value: 'T' }, { label: 'By plane', value: 'P' }, { label: 'Other', value: 'O' }] },
    { type: 'textfield', id: 'b', key: 'flight', label: 'Flight number', conditional: { hide: '=travel_kind == "T"' } },
    { type: 'checkbox', id: 'c', key: 'visa', label: 'Needs a visa' },
    { type: 'textarea', id: 'd', key: 'why', label: 'Reason' }
  ]
};
const upload = (page: Page, name: string, body: string) => page.getByTestId('form-file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
const openTab = async (page: Page, path = '/') => {
  await page.goto(path);
  await page.getByTestId('ask-open').click();
  await page.getByTestId('ask-tab-form').click();
};
/** the searchable field list: a part of the name, then Enter */
const choose = async (page: Page, id: string, text: string) => { await page.getByTestId(id).fill(text); await page.keyboard.press('Enter'); };
const picture = async (page: Page) => {
  await layoutInvariants(page);
  const axe = await new AxeBuilder({ page }).include('[data-testid=ask]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
};

test('open a form, add a rule by hand, take the file back; nothing is sent @mobile', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET' || (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('http://localhost') && !/^(data|blob):/.test(r.url()))) sent.push(r.url()); });
  await openTab(page);
  await picture(page);
  await upload(page, 'trip.form', JSON.stringify(FORM, null, 2));
  await expect(page.getByTestId('form-name')).toHaveText('trip.form');

  await page.getByTestId('form-by-hand').click();
  await choose(page, 'fr-target', 'why');
  await expect(page.getByTestId('form-missing')).toContainText('depends on');
  await choose(page, 'fr-field-0', 'travel_kind');
  await page.getByTestId('fr-value-0').selectOption({ label: 'By plane' });
  await expect(page.getByTestId('form-result').locator('tbody tr')).toHaveText(['Kind of trip: By planeshown', 'Kind of trip: By trainhidden', 'Kind of trip is emptyhidden']);
  // the same rule, in a real form beside it: it starts with a case in which the rule does something
  const now = page.getByTestId('form-now');
  await expect(now).toHaveText('Reason is shown now');
  await page.getByRole('button', { name: 'Try: Kind of trip: By train' }).click();
  await expect(now).toHaveText('Reason is hidden now');
  await expect(page.getByTestId('form-live').getByLabel('Reason')).toHaveCount(0);
  await page.getByRole('button', { name: 'Try: Kind of trip: By plane' }).click();
  await expect(now).toHaveText('Reason is shown now');
  await expect(page.getByTestId('form-live').getByLabel('Reason')).toBeVisible();
  // the case that is marked is the one in the form, also after a change in the form itself
  const cases = page.locator('.fr-try button[aria-pressed=true]');
  await expect(cases).toHaveText('By plane');
  await page.getByTestId('form-live').locator('.fjs-input-group').first().click();
  await page.getByTestId('form-live').locator('.fjs-dropdownlist-item', { hasText: 'By train' }).click();
  await expect(cases).toHaveText('By train');
  await page.getByTestId('fr-more').click();
  await choose(page, 'fr-field-1', 'visa');
  await page.getByTestId('fr-join').selectOption('or');
  await expect(page.getByTestId('form-result')).toContainText('Show Reason only when Kind of trip is By plane or Needs a visa is checked');
  await picture(page);
  await page.getByTestId('form-add').click();
  await expect(page.getByTestId('form-done')).toContainText('Show Reason only when');

  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('form-download').click()]);
  expect(file.suggestedFilename()).toBe('trip-with-rules.form');
  const out = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
  expect(out.components[1].conditional.hide).toBe('=travel_kind == "T"');
  expect(out.components[3].conditional.hide).toBe('=not(travel_kind = "P" or visa = true)');
  expect({ ...out, components: out.components.map(({ conditional, ...c }: any) => c) }).toEqual({ ...FORM, components: FORM.components.map(({ conditional, ...c }: any) => c) });
  await page.getByTestId('form-undo').click();
  await expect(page.getByTestId('form-done')).toHaveCount(0);
  expect(sent).toEqual([]);
});

test('a typed sentence fills the rule in; the form then runs in the Studio', async ({ page }) => {
  await openTab(page, '/feel');
  await upload(page, 'trip.form', JSON.stringify(FORM));
  await page.getByTestId('form-typed').fill('lock the reason when kind of trip is other');
  await page.getByTestId('form-read').click();
  await expect(page.getByTestId('fr-effect')).toHaveValue('lock');
  await expect(page.getByTestId('form-result')).toContainText('Lock Reason when Kind of trip is Other');
  await page.getByRole('button', { name: 'Try: Kind of trip: Other' }).click();
  await expect(page.getByTestId('form-now')).toHaveText('Reason is locked (read only) now');
  await expect(page.getByTestId('form-live').getByLabel('Reason')).toHaveAttribute('readonly', '');
  await page.getByTestId('form-add').click();
  await page.getByTestId('form-typed').fill('make it nice');
  await page.getByTestId('form-read').click();
  await expect(page.getByTestId('form-not-read')).toBeVisible();
  await page.getByTestId('form-studio').click();
  await expect(page).toHaveURL(/\/studio\?sample=handoff/);
  await page.waitForFunction(() => (window as any).__fgLab?.getSchema?.().components?.some((c: any) => c.key === 'why' && String(c.readonly).includes('travel_kind = "O"')));
  // the opened form is also what the question tab knows
  await page.getByTestId('ask-tab-ask').click();
  await expect(page.getByTestId('ask')).toContainText('I can see trip.form');
  await page.getByTestId('ask-input').fill('hide the reason when needs a visa is checked');
  await page.getByTestId('ask-send').click();
  await page.getByTestId('ask-to-form').click();
  await expect(page.getByTestId('form-result')).toContainText('Hide Reason when Needs a visa is checked');
});

test('files that are not a form, circles and existing rules are explained', async ({ page }) => {
  await openTab(page);
  await upload(page, 'diagram.bpmn', '<?xml version="1.0"?><definitions/>');
  await expect(page.getByTestId('form-why')).toContainText('XML');
  await upload(page, 'x.json', '{"a":1}');
  await expect(page.getByTestId('form-why')).toContainText('not a Form.js form');
  await upload(page, 'trip.form', JSON.stringify(FORM).replace('==', '='));
  await page.getByTestId('form-by-hand').click();
  await choose(page, 'fr-target', 'travel_kind');
  await choose(page, 'fr-field-0', 'flight');
  await page.getByTestId('fr-op-0').selectOption('is filled');
  await expect(page.getByTestId('form-stop')).toContainText('wait for each other');
  await expect(page.getByTestId('form-add')).toHaveCount(0);
  await choose(page, 'fr-target', 'flight');
  await choose(page, 'fr-field-0', 'visa');
  await page.getByTestId('fr-op-0').selectOption('is not checked');
  await page.getByTestId('fr-effect').selectOption('hide');
  await expect(page.getByTestId('form-has-rule')).toContainText('already has a rule');
  await page.getByTestId('form-add').click();
  // the Check page has the same form open, with all its rules
  await page.getByTestId('form-check-open').click();
  await page.getByTestId('check-rules').click();
  await expect(page.getByTestId('check-rules-list')).toContainText('=(travel_kind = "T") or (visa != true)');
  await page.getByTestId('ask-open').click();
  await page.getByTestId('ask-tab-form').click();
  await page.getByTestId('form-by-hand').click();
  await page.getByTestId('fr-effect').selectOption('require');
  await choose(page, 'fr-target', 'why');
  await choose(page, 'fr-field-0', 'flight');
  await page.getByTestId('fr-op-0').selectOption('is empty');
  await expect(page.getByTestId('form-extension')).toContainText('Form Logics extension');
  await expect(page.getByTestId('form-now')).toHaveText('Reason is required now');
  await page.getByTestId('form-live').getByLabel('Flight number').fill('AB 12');
  await expect(page.getByTestId('form-now')).toHaveText('Reason is optional now');
});

test('a large form: fields are found by typing, and the panel changes its size', async ({ page }) => {
  const big = { type: 'default', id: 'Big', components: Array.from({ length: 12 }, (_, g) => ({ type: 'group', id: `g${g}`, label: `Part ${g + 1}`, components: Array.from({ length: 10 }, (_, i) => ({ type: i % 3 ? 'textfield' : 'select', id: `f${g}_${i}`, key: `part${g + 1}_item${i}`, label: i === 5 ? 'Remark' : `Item ${g + 1}.${i}`, ...(i % 3 ? { conditional: { hide: `=part${g + 1}_item0 != "a"` } } : { values: [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }] }) })) })) };
  await openTab(page);
  const width = async () => (await page.getByTestId('ask').boundingBox())!.width;
  await upload(page, 'big.form', JSON.stringify(big));
  await expect(page.getByTestId('form-name')).toHaveText('big.form');
  await expect.poll(width).toBeGreaterThan(800); // about half of the page and a bit
  await page.getByTestId('ask-size').click();
  await expect.poll(width).toBeLessThan(570);
  await page.getByTestId('ask-size').click();
  // twelve fields are called "Remark": the list says which is which
  await page.getByTestId('form-by-hand').click();
  await page.getByTestId('fr-target').fill('remark part 9');
  await expect(page.locator('.fr-list li')).toHaveCount(1);
  await expect(page.locator('.fr-list li')).toContainText('part9_item5 · textfield · in Part 9');
  await page.locator('.fr-list li').click();
  await expect(page.getByTestId('fr-target')).toHaveValue('Remark (part9_item5)');
  await page.getByTestId('fr-field-0').fill('nothing like this');
  await expect(page.locator('.fr-list li')).toContainText('No field with');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ask')).toBeVisible(); // Escape closes the list, not the panel
  await choose(page, 'fr-field-0', 'part9_item3');
  await page.getByTestId('fr-value-0').selectOption({ label: 'Beta' });
  await expect(page.getByTestId('form-has-rule')).toBeVisible();
  await page.getByTestId('form-try-whole').click();
  await expect(page.getByTestId('form-live').getByText('Part 12')).toBeVisible();
  await picture(page);
});

test('a form with pictures and pages from other servers runs without asking them', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (r.url().includes('example.com')) outside.push(r.url()); });
  await openTab(page);
  await upload(page, 'remote.form', JSON.stringify({ type: 'default', components: [...FORM.components, { type: 'iframe', label: 'Map', url: 'https://example.com/map' }, { type: 'image', source: 'https://example.com/a.png' }, { type: 'html', content: '<p>Hello<img src="https://example.com/b.png"></p>' }] }));
  await page.getByTestId('form-examples').locator('button').first().click();
  await page.getByTestId('form-try-whole').click();
  await expect(page.getByTestId('form-live').getByText('Hello')).toBeVisible();
  await expect(page.getByTestId('form-live').getByText('Embedded page: not loaded here.')).toBeVisible();
  expect(outside).toEqual([]);
});

test('typing a rule: suggestions from the form, a question back, two rules from one message', async ({ page }) => {
  await openTab(page);
  await upload(page, 'trip.form', JSON.stringify({ type: 'default', components: [
    { type: 'select', key: 'kind', label: 'Kind of trip', values: [{ label: 'By plane', value: 'air' }, { label: 'By train', value: 'rail' }] },
    { type: 'number', key: 'days', label: 'Number of days' }, { type: 'textfield', key: 'reason', label: 'Reason' },
    { type: 'textfield', key: 'work_phone', label: 'Work phone' }, { type: 'textfield', key: 'home_phone', label: 'Home phone' }] }));
  const typed = page.getByTestId('form-typed');
  const next = page.getByTestId('form-next');
  await typed.click();
  // only with the keyboard
  await expect(next.getByRole('option').first()).toHaveText('Show');
  await typed.press('ArrowDown'); await typed.press('Enter');
  await typed.pressSequentially('rea');
  await expect(next.getByRole('option')).toHaveText(['Reason']);
  await typed.press('ArrowDown'); await typed.press('Enter');
  // and with the mouse
  await next.getByRole('option', { name: 'only when' }).click();
  await next.getByRole('option', { name: 'Kind of trip' }).click();
  await next.getByRole('option', { name: 'is', exact: true }).click();
  await next.getByRole('option', { name: 'By train' }).click();
  await expect(next).toContainText('This is a whole rule');
  await typed.press('Enter');
  await expect(next).toHaveCount(0);
  await expect(page.getByTestId('form-result')).toContainText('Show Reason only when Kind of trip is By train');

  // a field that is not there is said while typing
  await page.getByTestId('form-again').click();
  await typed.fill('require the invoice when ');
  await expect(next).toContainText('no field called "invoice"');

  await typed.fill('hide the phone when number of days is less than 2');
  await typed.press('Enter');
  await page.getByTestId('form-not-read').getByRole('button', { name: 'Home phone' }).click();
  await expect(page.getByTestId('form-result')).toContainText('Hide Home phone when Number of days is less than 2');

  await page.getByTestId('form-again').click();
  await typed.fill('Hide the work phone unless number of days is more than 3. Require the reason when kind of trip is by plane.');
  await typed.press('Enter');
  await expect(page.getByTestId('form-result')).toContainText('Show Work phone only when Number of days is more than 3');
  await expect(page.getByTestId('form-more')).toContainText('Require Reason when Kind of trip is By plane');
  await page.getByTestId('form-add').click();
  await expect(page.getByTestId('form-result')).toContainText('Require Reason when Kind of trip is By plane');
  await page.getByTestId('form-add').click();
  await expect(page.getByTestId('form-done').locator('li')).toHaveCount(2);
});

test('the sentence: every word can be changed, "is" too, with the mouse and the keyboard @mobile', async ({ page }) => {
  await openTab(page);
  await upload(page, 'trip.form', JSON.stringify(FORM));
  await page.getByTestId('form-typed').fill('lock the reason when the kind of trip is other');
  await page.getByTestId('form-typed').press('Enter');
  const words = () => page.locator('.fr-sentence .fr-w-text').allInnerTexts();
  expect(await words()).toEqual(['Lock', 'Reason', 'Kind of trip', 'is', 'Other']);
  // each word has its line, and the control lies exactly over it
  for (const id of ['fr-effect', 'fr-target', 'fr-field-0', 'fr-op-0', 'fr-value-0']) {
    const box = page.getByTestId(id).locator('..');
    expect(await box.evaluate((e) => [parseFloat(getComputedStyle(e).borderBottomWidth) >= 2, Math.abs(e.clientWidth - (e.querySelector('select, input') as HTMLElement).offsetWidth) <= 1])).toEqual([true, true]);
  }
  await page.getByTestId('fr-op-0').selectOption('is not');
  expect(await words()).toEqual(['Lock', 'Reason', 'Kind of trip', 'is not', 'Other']);
  await expect(page.getByTestId('form-result')).toContainText('Lock Reason when Kind of trip is not Other');
  await expect(page.getByTestId('form-now')).toHaveText('Reason is locked (read only) now');
  // several values: boxes under the word
  await page.getByTestId('fr-op-0').selectOption('is one of');
  await page.locator('.fr-options').getByLabel('By train').check();
  await picture(page);
  await page.locator('.fr-options').getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.fr-options')).toHaveCount(0);
  expect(await words()).toEqual(['Lock', 'Reason', 'Kind of trip', 'is one of', 'By train, Other']);
  // a field, only with the keyboard: Escape keeps it, Enter takes the new one
  await page.getByTestId('fr-target').focus();
  await page.keyboard.type('fli');
  await expect(page.locator('.fr-list li')).toHaveCount(1);
  await page.keyboard.press('Escape');
  expect((await words())[1]).toBe('Reason');
  await page.keyboard.type('fli');
  await page.keyboard.press('Enter');
  expect((await words())[1]).toBe('Flight number');
  await picture(page);
  // back to the box: the sentence is still there to be changed
  await page.getByTestId('form-again').click();
  await expect(page.getByTestId('form-typed')).toHaveValue(/lock the reason/);
  await expect(page.getByTestId('form-sentence')).toHaveCount(0);
});

test('a conversation: go on, add it, undo, ask about the form', async ({ page }) => {
  await openTab(page);
  await upload(page, 'trip.form', JSON.stringify({ type: 'default', components: [
    { type: 'select', key: 'kind', label: 'Kind of trip', values: [{ label: 'By plane', value: 'air' }, { label: 'By train', value: 'rail' }] },
    { type: 'textfield', key: 'reason', label: 'Reason' }, { type: 'textfield', key: 'hotel', label: 'Hotel' }] }));
  await page.getByTestId('ask-tab-ask').click();
  const say = async (t: string) => { await page.getByTestId('ask-input').fill(t); await page.getByTestId('ask-input').press('Enter'); await expect(page.getByTestId('ask-send')).toBeVisible(); await expect(page.locator('.ask-turn:last-child .loading-mark')).toHaveCount(0); };
  const last = page.locator('.ask-turn:last-child');
  await say('show the reason when kind of trip is by plane');
  await expect(last.getByTestId('ask-expression')).toHaveText('=kind != "air"');
  await say('the same for the hotel');
  await expect(last.getByTestId('ask-lead')).toContainText('Show "Hotel" only when');
  await say('yes, add it');
  await expect(last.getByTestId('ask-added')).toContainText('Added to trip.form');
  await say('what rules are there?');
  await expect(last.getByTestId('ask-say')).toContainText('1 rule');
  // the same field again: it asks what to do with the rule that is there
  await say('hide the hotel when the reason is empty');
  await say('add it');
  await last.getByRole('button', { name: 'Replace the old rule' }).click();
  await expect(last.getByTestId('ask-added')).toContainText('2 changes');
  await last.getByRole('button', { name: 'Undo' }).click();
  await expect(last.getByTestId('ask-say')).toContainText('Taken back');
  await page.getByTestId('ask-tab-form').click();
  await expect(page.getByTestId('form-done').locator('li')).toHaveCount(1);
});

test('a sentence that cannot be read goes on to the own assistant', async ({ page }) => {
  await openTab(page);
  await upload(page, 'trip.form', JSON.stringify({ type: 'default', components: [{ type: 'checkbox', key: 'visa', label: 'Needs a visa' }, { type: 'textfield', key: 'reason', label: 'Reason' }] }));
  await page.getByTestId('form-typed').fill('whoever crosses a border tells us');
  await page.getByTestId('form-read').click();
  await page.getByTestId('form-ask-own').click();
  await expect(page.getByTestId('own-question')).toHaveValue('whoever crosses a border tells us');
  await expect(page.getByTestId('own-question')).toBeInViewport();
  await expect(page.getByTestId('own-prompt')).toContainText('Question: whoever crosses a border tells us');
  // nothing of the local program is on the public site
  await expect(page.getByTestId('gpt-for-rule')).toHaveCount(0);
});

test('the own assistant: copy a prompt, paste the answer, try and add the rules', async ({ page, context }) => {
  await openTab(page);
  await upload(page, 'trip.form', JSON.stringify({ type: 'default', components: [
    { type: 'select', key: 'kind', label: 'Kind of trip', values: [{ label: 'By plane', value: 'air' }, { label: 'By train', value: 'rail' }] },
    { type: 'checkbox', key: 'visa', label: 'Needs a visa' }, { type: 'textfield', key: 'reason', label: 'Reason' }, { type: 'textfield', key: 'hotel', label: 'Hotel' }] }));
  await page.getByTestId('form-own').locator('> summary').click();
  await page.getByTestId('own-question').fill('Require the reason for a visa');
  await page.getByText('What is in it').click();
  await expect(page.getByTestId('own-prompt')).toContainText('Question: Require the reason for a visa');
  await expect(page.getByTestId('own-prompt')).toContainText('- kind (select)');
  const rules = [
    { target: 'reason', property: 'required', expression: '=visa = true', why: 'A visa <img src=x onerror=alert(1)> needs one' },
    { target: 'hotel', property: 'hide', expression: '=kind == "air"', why: 'none' },
    { target: 'hotel', property: 'readonly', expression: '=trip_length > 3', why: 'none' },
    { target: 'motel', property: 'hide', expression: '=visa = true', why: 'none' }
  ];
  await page.getByTestId('own-answer').fill('Sure! Here it is.\n```json\n' + JSON.stringify({ rules }) + '\n```');
  const cards = page.getByTestId('own-rule');
  await expect(cards).toHaveCount(3);
  await expect(page.getByTestId('own-result')).toContainText('"motel" is not a field of this form');
  await expect(cards.nth(0)).toContainText('Can be added');
  await expect(cards.nth(1)).toContainText('=kind = "air"');
  await expect(cards.nth(2)).toContainText('Cannot be added');
  await expect(cards.nth(2).getByTestId('own-add')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Copy the correction' })).toBeVisible();
  // back with the correction still in the clipboard: the rules that are there stay
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy the correction' }).click();
  await page.getByTestId('own-paste').click();
  await expect(page.getByTestId('own-no-paste')).toContainText('not the answer');
  await expect(cards).toHaveCount(3);
  await cards.nth(0).getByTestId('own-try').click();
  await expect(cards.nth(0).getByLabel('Needs a visa')).toBeVisible();
  await cards.nth(0).getByLabel('Needs a visa').check();
  await expect(cards.nth(0).getByText('*')).toBeVisible();
  await cards.nth(0).getByTestId('own-add').click();
  await expect(page.getByTestId('form-said')).toContainText('Added: Required on');
  await expect(cards.nth(0)).toContainText('In your form');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('form-download').click()]);
  const { readFileSync } = await import('node:fs');
  const saved = JSON.parse(readFileSync((await file.path())!, 'utf8'));
  expect(saved.components[2].requiredExpression).toBe('=visa = true');
  expect(saved.components[3].conditional).toBeUndefined();
});

const TRIP = JSON.stringify({ type: 'default', components: [{ type: 'checkbox', key: 'visa', label: 'Needs a visa' }, { type: 'textfield', key: 'reason', label: 'Reason' }] });
const openOwn = async (page: Page) => {
  await openTab(page);
  await upload(page, 'trip.form', TRIP);
  await page.getByTestId('form-own').locator('> summary').click();
};

test('the own assistant: one button copies and opens the chat, one brings the answer back @mobile', async ({ page, context }) => {
  await context.route(/^https:\/\/(chatgpt\.com|claude\.ai)\//, (r) => r.fulfill({ contentType: 'text/html', body: '<title>chat</title><textarea></textarea>' }));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openOwn(page);
  await expect(page.getByTestId('own-open')).toBeDisabled();
  await page.getByTestId('own-question').fill('Require the reason for a visa');
  const [chat] = await Promise.all([context.waitForEvent('page'), page.getByTestId('own-open').click()]);
  await expect(chat).toHaveURL('https://chatgpt.com/'); // the question is not in the address
  await chat.bringToFront();
  const prompt = await chat.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain('Question: Require the reason for a visa');
  await chat.close();
  await page.bringToFront();
  await expect(page.getByTestId('own-said')).toHaveText('The prompt is copied.');
  // back without the answer: the prompt is still in the clipboard
  await page.getByTestId('own-paste').click();
  await expect(page.getByTestId('own-no-paste')).toContainText('not the answer');
  await expect(page.getByTestId('own-answer')).toHaveValue('');
  await page.getByTestId('own-answer').fill(prompt);
  await expect(page.getByTestId('own-is-prompt')).toBeVisible();
  await expect(page.getByTestId('own-rule')).toHaveCount(0);
  await page.evaluate(() => navigator.clipboard.writeText('  '));
  await page.getByTestId('own-paste').click();
  await expect(page.getByTestId('own-no-paste')).toContainText('no text in the clipboard');
  await page.evaluate((t) => navigator.clipboard.writeText(t), 'Here:\n```json\n{"rules":[{"target":"reason","property":"required","expression":"=visa = true","why":"a visa needs one"}]}\n```');
  await page.getByTestId('own-paste').click();
  await expect(page.getByTestId('own-rule')).toContainText('Can be added');
  await expect(page.getByTestId('own-rule')).toBeInViewport();
  await expect(page.getByTestId('own-no-paste')).toHaveCount(0);
  await page.getByTestId('own-add').click();
  await expect(page.getByTestId('form-said')).toContainText('Added: Required on');
  // another chat
  await page.getByTestId('own-question').fill('Hide the reason without a visa');
  await expect(page.getByTestId('own-said')).toBeHidden();
  const [other] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name: 'Copy and open Claude' }).click()]);
  await expect(other).toHaveURL('https://claude.ai/new');
});

test('the own assistant: a browser that gives nothing from the clipboard, or takes nothing', async ({ page, context }) => {
  await context.route('https://chatgpt.com/**', (r) => r.fulfill({ contentType: 'text/html', body: 'chat' }));
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { readText: () => Promise.reject(new Error('no')), writeText: () => Promise.reject(new Error('no')) } }); });
  await openOwn(page);
  await page.getByTestId('own-paste').click();
  await expect(page.getByTestId('own-no-paste')).toContainText('into the box yourself');
  await expect(page.getByTestId('own-answer')).toBeFocused();
  await page.getByTestId('own-question').fill('Require the reason for a visa');
  // a browser that copies only a selection: the second way is taken
  await page.evaluate(() => { const real = document.execCommand.bind(document); let n = 0; document.execCommand = (c: string) => (n++ ? real(c) : false); });
  await page.getByTestId('own-copy').click();
  await expect(page.getByTestId('own-said')).toHaveText('The prompt is copied.');
  await expect(page.locator('body > textarea')).toHaveCount(0);
  await page.getByTestId('own-question').fill('Require the reason for every visa');
  await page.evaluate(() => { document.execCommand = () => false; });
  await page.getByTestId('own-open').click();
  await expect(page.getByTestId('own-said')).toContainText('did not let this page copy');
  await page.waitForTimeout(400);
  expect(context.pages()).toHaveLength(1);
});

test('a value rule: said, checked, added, taken back', async ({ page }) => {
  await openTab(page);
  await upload(page, 'order.form', JSON.stringify({ type: 'default', components: [
    { type: 'number', key: 'price', label: 'Price' }, { type: 'number', key: 'pieces', label: 'Pieces' }, { type: 'number', key: 'total', label: 'Total' }] }));
  await page.getByTestId('form-typed').fill('set the total to price times pieces');
  await page.getByTestId('form-read').click();
  const card = page.getByTestId('own-rule');
  await expect(card).toContainText('if price = null or pieces = null then null else price * pieces');
  await card.getByTestId('own-add').click();
  await expect(page.getByTestId('form-done').locator('li')).toHaveCount(1);
  await page.getByTestId('ask-tab-ask').click();
  const say = async (t: string) => { await page.getByTestId('ask-input').fill(t); await page.getByTestId('ask-input').press('Enter'); };
  const last = page.locator('.ask-turn:last-child');
  await say('set the total to price plus pieces');
  await expect(last.getByTestId('own-rule')).toContainText('It replaces');
  await last.getByTestId('own-add').click();
  await expect(last.getByTestId('ask-added')).toContainText('2 changes');
  await expect(page.getByTestId('own-rule')).toContainText('In your form');
  await say('undo');
  await expect(last.getByTestId('ask-say')).toContainText('Taken back');
});

test('Persian: a rule is read, shown right to left, and put in the form', async ({ page }) => {
  await openTab(page);
  await upload(page, 'trip.form', JSON.stringify({ type: 'default', components: [
    { type: 'select', key: 'kind', label: 'نوع سفر', values: [{ label: 'هوایی', value: 'air' }, { label: 'قطار', value: 'rail' }] },
    { type: 'textfield', key: 'reason', label: 'توضیح' }] }));
  await page.getByTestId('ask-tab-ask').click();
  await page.getByTestId('ask-input').fill('توضیح رو نشون بده وقتی نوع سفر هوایی باشه');
  await page.getByTestId('ask-input').press('Enter');
  const last = page.locator('.ask-turn:last-child');
  await expect(last.getByTestId('ask-expression')).toHaveText('=kind != "air"');
  await expect(last.getByTestId('ask-rule')).toHaveAttribute('dir', 'rtl');
  await expect(last.getByTestId('ask-rule')).toContainText('این‌طور فهمیدم');
  await last.getByTestId('ask-to-form').click();
  await expect(page.getByTestId('form-result')).toBeVisible();
  await page.getByTestId('form-add').click();
  await expect(page.getByTestId('form-done').locator('li')).toHaveCount(1);
});

test.describe('a reader with a Persian browser', () => {
  test.use({ locale: 'fa-IR' });
  test('gets a Persian example, and has a whole conversation in it', async ({ page }) => {
    await openTab(page);
    await upload(page, 'trip.form', JSON.stringify({ type: 'default', components: [
      { type: 'select', key: 'kind', label: 'Kind of trip', values: [{ label: 'By plane', value: 'air' }, { label: 'By train', value: 'rail' }] },
      { type: 'textfield', key: 'reason', label: 'Reason' }, { type: 'textfield', key: 'phone', label: 'Phone' }] }));
    await page.getByTestId('ask-tab-ask').click();
    await page.locator('.ask-chip[lang=fa]').click();
    const last = page.locator('.ask-turn:last-child');
    await expect(last.getByTestId('ask-expression')).toHaveText('=kind != "air"');
    const say = async (t: string) => { await page.getByTestId('ask-input').fill(t); await page.getByTestId('ask-input').press('Enter'); };
    await say('همین برای «Phone» هم');
    await expect(last.getByTestId('ask-rule')).toContainText('«Phone»');
    await say('اضافه کن');
    await expect(last.getByTestId('ask-added')).toContainText('اضافه شد به');
    await say('برگردان');
    await expect(last.getByTestId('ask-say')).toContainText('برگردانده شد');
    await say('تو هوش مصنوعی هستی؟');
    await expect(last.getByTestId('ask-say')).toHaveAttribute('dir', 'rtl');
    await say('set the reason to "none" when kind of trip is by train');
    await expect(last.getByTestId('own-rule')).toBeVisible();
    await say('اضافه کن');
    await expect(last.getByTestId('ask-added')).toContainText('اضافه شد به');
  });
});
