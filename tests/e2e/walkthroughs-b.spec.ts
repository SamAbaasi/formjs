import type { Locator, Page } from '@playwright/test';
import { test, expect } from './helpers';
import {
  SELECT_ALL, done, notDone, complete, open, replaceText, typeFeel, result, editJson, panel, preview, studioLabReady, group, entry, fx, feelBox, toggle, pickOption, submit, schemaOf, labData, side, compareReady, pickSelect, sent, evStats
} from './walkthrough-helpers';

// Writing group b (Phase 6): lessons 31, 37 and 38–48, done step by step in the real UI.
test.describe('lesson walkthroughs (group b)', () => {
  test.describe.configure({ timeout: 60_000 });

  // ---------- lessons 31, 37 ----------

  test('31 FEEL only: the JavaScript fallback story', async ({ page }) => {
    await open(page, '31-feel-only-the-javascript-fallback-story');
    await expect(result(page)).toHaveText('error'); // `&&` is not FEEL
    await expect(page.getByTestId('feel-issues')).toContainText('Syntax error');
    await notDone(page, 1);
    await typeFeel(page, 'status == "closed" and priority == "high"');
    await expect(result(page)).toHaveText('null'); // parses, no error
    await expect(page.getByTestId('feel-issues')).toContainText('JavaScript'); // the trap linter's js-equality warning
    await done(page, 1);
    await done(page, 0);
    await typeFeel(page, 'status = "closed" and priority = "high"');
    await expect(result(page)).toHaveText('true');
    await done(page, 2);
    await typeFeel(page, 'minutes_spent = "45"');
    await expect(result(page)).toHaveText('null');
    await page.getByTestId('feel-use').selectOption('disabled');
    await expect(page.getByTestId('feel-effect')).toContainText('the field is enabled');
    await done(page, 3);
    await typeFeel(page, 'status !== "closed"');
    await expect(result(page)).toHaveText('true'); // status is "closed"
    await done(page, 4);
    await typeFeel(page, 'status != "closed"');
    await expect(result(page)).toHaveText('false');
    await typeFeel(page, 'floor((date and time(ended_at) - date and time(started_at)) / duration("PT1M"))');
    await expect(result(page)).toHaveText('150');
    await complete(page);
  });

  // The hint list of a FEEL box (CodeMirror autocomplete). It opens a moment after a typed
  // letter and closes when the panel saves the text, so each try clears the box, types the
  // prefix and reads (or clicks) the list while it is open; a try that misses it starts over.
  const hintList = (page: Page) => page.locator('.cm-tooltip-autocomplete');
  const hintNames = (page: Page) => hintList(page).locator('li').allTextContents();
  async function typePrefix(page: Page, box: Locator, prefix: string) {
    await box.click();
    if ((await box.textContent())?.length) {
      await page.keyboard.press(SELECT_ALL);
      await page.keyboard.press('Backspace');
    }
    await page.keyboard.type(prefix, { delay: 30 });
  }
  /** The names (not the built-in functions) the list offers for `prefix`. */
  async function hintsFor(page: Page, box: Locator, prefix: string) {
    for (let i = 0; i < 4; i++) {
      await typePrefix(page, box, prefix);
      if (await hintList(page).waitFor({ timeout: 1500 }).then(() => true, () => false)) {
        const names = (await hintNames(page)).filter((n) => !n.includes('('));
        if (names.length) return names;
      }
    }
    return [];
  }
  /** Type `prefix`, pick `name` from the list, then type `rest`. */
  async function pickHint(page: Page, box: Locator, prefix: string, name: string, rest: string) {
    for (let i = 0; i < 4; i++) {
      await typePrefix(page, box, prefix);
      const option = hintList(page).locator('li', { hasText: new RegExp(`^${name}$`) });
      if (await option.click({ timeout: 1500 }).then(() => true, () => false)) {
        await expect(box).toHaveText(name);
        await page.keyboard.insertText(rest);
        return;
      }
    }
    throw new Error(`the hint list never offered ${name}`);
  }

  test('37 Variable hints in fx fields', async ({ page }) => {
    await open(page, '37-variable-hints-in-fx-fields');
    await studioLabReady(page);
    await notDone(page, 0);
    const logics = () => group(page, 'Form Logics');
    // 1. Read only: fx, then status from the list
    const ro = entry(await logics(), 'Read only');
    await fx(ro);
    await pickHint(page, feelBox(ro), 'st', 'status', ' = "closed"');
    await expect.poll(async () => (await schemaOf(page, 'approver_note')).readonlyExpression).toBe('=status = "closed"');
    await done(page, 0);
    // 2. the record keys are offered too
    const box = feelBox(entry(await logics(), 'Read only'));
    expect(await hintsFor(page, box, 'record_')).toEqual(expect.arrayContaining(['record_status', 'record_number', 'record_info']));
    await replaceText(page, box, 'status = "closed" or record_status = "closed"');
    await done(page, 1);
    // 3. a typo in Hide if
    await page.getByTestId('lab-field-picker').selectOption('resolution');
    await replaceText(page, feelBox(entry(await logics(), 'Hide if')), 'staus = "open"');
    await expect.poll(async () => (await schemaOf(page, 'resolution')).conditional?.hide).toBe('=staus = "open"');
    await done(page, 2);
    // 4. the typo is a hint now
    const req = entry(await logics(), 'Required');
    await fx(req);
    expect(await hintsFor(page, feelBox(req), 'sta')).toEqual(expect.arrayContaining(['status', 'staus']));
    await pickHint(page, feelBox(entry(await logics(), 'Required')), 'sta', 'status', ' = "closed"');
    await expect.poll(async () => (await schemaOf(page, 'resolution')).requiredExpression).toBe('=status = "closed"');
    await done(page, 3);
    // 5. fix it: the typo leaves the list
    await replaceText(page, feelBox(entry(await logics(), 'Hide if')), 'status = "open"');
    await done(page, 4);
    await expect.poll(async () => hintsFor(page, feelBox(entry(await logics(), 'Hide if')), 'sta')).not.toContain('staus');
    await replaceText(page, feelBox(entry(await logics(), 'Hide if')), 'status = "open"');
    await expect(preview(page).getByLabel('Resolution details')).toHaveCount(0);
    // 6. a list offers its path, not the keys of its rows
    const hints = await hintsFor(page, feelBox(entry(await logics(), 'Hide if')), 'visit');
    expect(hints).toContain('visits');
    expect(hints).not.toContain('visit_note');
    await replaceText(page, feelBox(entry(await logics(), 'Hide if')), 'status = "open"');
    await page.getByTestId('step-5-read').click();
    await complete(page);
  });

  // ---------- lessons 38–41 ----------

  test('38 Anatomy of an evaluator', async ({ page }) => {
    await open(page, '38-anatomy-of-an-evaluator');
    const form = page.getByTestId('fl-lab-form');
    const row = (id: string, property: string) => page.getByTestId(`fl-lab-row-${id}-${property}`);
    await expect(form.getByLabel('Expected visitors')).toBeVisible();
    await expect(row('site_contact', 'required')).toContainText('null');
    await expect(row('parking_spaces', 'readonly')).toContainText('error');
    await notDone(page, 1);
    await form.getByLabel('Expected visitors').fill('12');
    await done(page, 1);
    await done(page, 0);
    await expect(row('security_note', 'required').getByTestId('fl-effective')).toHaveText('optional'); // the rule wins over the static switch
    await form.getByLabel('Visitors need an escort').check();
    await done(page, 2);
    await expect(row('security_note', 'required').getByTestId('fl-effective')).toHaveText('required');
    await form.getByLabel('Expected visitors').fill('60');
    await done(page, 3);
    await expect(form.getByLabel('Gate pass number')).toBeDisabled(); // inside the group
    await expect(form.getByLabel('Parking spaces')).toBeEditable(); // a broken rule is off
    await page.getByTestId('step-4-read').click();
    await complete(page);
  });

  test('39 One pattern, nine evaluators', async ({ page }) => {
    await open(page, '39-one-pattern-nine-evaluators');
    const form = page.getByTestId('fl-lab-form');
    await expect(form.getByLabel('Last fix on this record')).toHaveValue('Restarted the print spooler.'); // Latest Binding, at load
    await notDone(page, 1);
    await form.getByLabel('Crew size').fill('4');
    await done(page, 1);
    await done(page, 0);
    await expect(form.getByLabel(/Crew hours/)).toHaveValue('32');
    await done(page, 2);
    await expect(page.getByTestId('fl-lab-row-parts_used-required')).toContainText('hidden by a rule');
    await form.getByLabel('Repair').check();
    await done(page, 3);
    await expect(form.getByLabel(/Parts used/)).toBeVisible();
    await page.getByTestId('step-4-read').click();
    await complete(page);
  });

  test('40 FieldLock: form, static and rule locks', async ({ page }) => {
    await open(page, '40-fieldlock-form-static-and-rule-locks');
    const form = page.getByTestId('fl-lab-form');
    await expect(form.getByLabel('Site code')).not.toBeEditable(); // static wins over the rule that is off
    await notDone(page, 1);
    const budget = form.getByLabel('Budget', { exact: true });
    await budget.fill('5000');
    await done(page, 1);
    await done(page, 0);
    await expect(form.getByLabel('Site staff')).toBeDisabled();
    await expect(form.getByLabel('Gate code')).toBeEditable(); // a group is not locked
    await form.getByLabel('Budget approved').check();
    await done(page, 2);
    await expect(budget).not.toBeEditable();
    await expect(form.getByText('Open items')).toBeVisible();
    await page.getByTestId('fl-lab-status-closed').click();
    await done(page, 3);
    await expect(form.locator('[data-rule-hidden="open_items"]')).toHaveCount(1);
    await expect(form.getByText('Open items')).toHaveCount(0);
    await page.getByTestId('fl-lab-readonly').click();
    await complete(page);
    await expect(form.getByLabel('Site staff')).toBeEnabled();
    await expect(form.getByLabel('Gate code')).not.toBeEditable();
  });

  test('41 Required at runtime and validation', async ({ page }) => {
    await open(page, '41-required-at-runtime-and-validation');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    const asterisk = (s: typeof std, label: string) => s.locator('.fjs-form-field', { hasText: label }).locator('.fjs-asterix');
    await expect(asterisk(std, 'Closing photo reference')).toBeVisible();
    await expect(ext.getByText('Closing photo reference')).toHaveCount(0);
    await notDone(page, 1);
    await ext.getByLabel('Follow-up needed').check();
    await done(page, 1);
    await done(page, 0);
    await expect(asterisk(ext, 'What is still open?')).toBeVisible();
    await expect(std.getByLabel('Follow-up needed')).toBeChecked(); // mirrored
    await expect(asterisk(std, 'What is still open?')).toHaveCount(0);
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).toContainText('1 field with errors');
    await done(page, 2);
    await page.getByTestId('compare-standard-submit').click();
    await expect(sent(page, 'standard')).toContainText('1 field with errors');
    await done(page, 3);
    await expect(ext.getByText('Field is required.')).toBeVisible();
    await ext.getByLabel('Completed').check();
    await complete(page);
    await expect(ext.getByText('Field is required.')).toHaveCount(0);
  });

  // ---------- lessons 42–44 ----------

  test('42 Latest Binding: values from history', async ({ page }) => {
    await open(page, '42-latest-binding-values-from-history');
    await studioLabReady(page);
    await notDone(page, 1);
    const resolution = preview(page).getByLabel('Resolution');
    await expect(resolution).toHaveValue('');
    await replaceText(page, feelBox(entry(await group(page, 'Form Logics'), 'Latest binding')), 'resolution');
    await done(page, 1);
    await done(page, 0);
    await expect(resolution).toHaveValue('Restarted the print spooler.');
    await done(page, 2);
    await resolution.fill('Cleared the print queue.');
    await done(page, 3);
    await expect(resolution).toHaveValue('Cleared the print queue.');
    await replaceText(page, feelBox(entry(await group(page, 'Form Logics'), 'Latest binding')), 'latestOf("resolution")');
    await done(page, 4);
    await expect(resolution).toHaveValue('Cleared the print queue.'); // the edit is kept
    await preview(page).getByLabel('Reopen the record').check();
    await expect(resolution).toHaveValue('Restarted the print spooler.');
    await complete(page);
  });

  test('43 Persistent and Show latest value', async ({ page }) => {
    await open(page, '43-persistent-and-show-latest-value');
    await studioLabReady(page);
    await notDone(page, 0);
    await page.getByTestId('lab-field-picker').selectOption('site_notes');
    await done(page, 0);
    await toggle(entry(await group(page, 'Form Logics'), 'Persistent'));
    await done(page, 1);
    expect((await schemaOf(page, 'site_notes')).persistent).toBe(true);
    await expect(preview(page).getByLabel('Site access notes')).toBeVisible(); // Persistent shows nothing
    await pickOption(preview(page), page, 'Visit type', 'Remote');
    await expect(preview(page).getByLabel('Site access notes')).toHaveCount(0);
    await done(page, 2);
    expect((await labData(page)).site_notes).toBe('Use the side entrance. The badge desk opens at 8.'); // still in the data
    await page.getByTestId('lab-field-picker').selectOption('minutes_spent');
    await toggle(entry(await group(page, 'Form Logics'), 'Show latest value'));
    await complete(page);
    await expect(preview(page).getByLabel('Minutes spent')).toHaveValue(''); // no host copies the history value
  });

  test('44 Conditional options: priority vs merge', async ({ page }) => {
    await open(page, '44-conditional-options-priority-vs-merge');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    const crew = (s: typeof ext, mode: 'first' | 'every') => s.locator('.fjs-form-field', { hasText: mode === 'first' ? 'Crew · first matching rule' : 'Crew · every matching rule' });
    await expect(crew(std, 'first').getByLabel('Cooling specialist')).toBeVisible(); // Standard: all four
    await expect(crew(ext, 'first').getByLabel('Day team')).toBeVisible();
    await expect(crew(ext, 'first').getByLabel('Night team')).toHaveCount(0);
    await expect(crew(ext, 'every').getByLabel('Cooling specialist')).toHaveCount(0);
    await notDone(page, 1);
    await pickSelect(std, page, 'Site type', 'Data center');
    await done(page, 1);
    await done(page, 0);
    await expect(crew(ext, 'first').getByLabel('Cooling specialist')).toBeVisible();
    await expect(crew(ext, 'every').getByLabel('Cooling specialist')).toBeVisible();
    await ext.getByLabel('Work after hours').check();
    await done(page, 2);
    await expect(crew(ext, 'first').getByLabel('Night team')).toBeVisible();
    await expect(crew(ext, 'first').getByLabel('Day team')).toHaveCount(0);
    await expect(crew(ext, 'first').getByLabel('Cooling specialist')).toHaveCount(0);
    for (const o of ['Day team', 'Night team', 'Security escort', 'Cooling specialist']) await expect(crew(ext, 'every').getByLabel(o)).toBeVisible();
    await crew(ext, 'every').getByLabel('Cooling specialist').check();
    await done(page, 3);
    await pickSelect(ext, page, 'Site type', 'Office');
    await complete(page);
    await expect(crew(ext, 'every').getByLabel('Cooling specialist')).toHaveCount(0);
    await expect(crew(ext, 'every').getByLabel('Day team')).toBeVisible(); // the catch-all is always merged
    await expect(crew(ext, 'every').getByLabel('Night team')).toBeVisible();
    await expect(crew(std, 'every').getByLabel('Cooling specialist')).not.toBeChecked(); // the cleared value is mirrored
  });

  // ---------- lessons 45–48 ----------

  // the evaluator kit: its preview, and the number inputs of the order form
  const evLab = (page: import('@playwright/test').Page) => page.getByTestId('lab-build');
  const evField = (page: import('@playwright/test').Page, label: string | RegExp) =>
    evLab(page).getByTestId('preview').getByLabel(label, typeof label === 'string' ? { exact: true } : undefined);
  // the Total field's rule under the reader's key, from the lab's editor
  const schemaOfEv = (page: import('@playwright/test').Page) => page.evaluate(() => {
    const total = (window as any).__fgLab?.getSchema?.().components?.find((c: any) => c.key === 'total');
    return total?.amount_expression;
  });

  test('45 Scheduling, guards and loops', async ({ page }) => {
    await open(page, '45-scheduling-guards-and-loops');
    await expect(evField(page, 'Total')).toHaveValue('7');
    await expect(evField(page, /VAT/)).toHaveValue(''); // one pass in schema order: VAT read Total before it was computed
    await notDone(page, 1);
    await evField(page, 'Quantity').fill('3');
    await page.waitForTimeout(300); // nothing listens to changed: give it a moment to (not) happen
    await expect(evField(page, 'Total')).toHaveValue('7');
    await page.getByTestId('ev-trigger').selectOption('changed');
    await expect(page.getByTestId('ev-loop')).toBeVisible();
    await done(page, 1);
    await done(page, 0);
    await page.getByTestId('ev-guard').selectOption('equal');
    await expect(page.getByTestId('ev-loop')).toHaveCount(0);
    await done(page, 2);
    await expect(evField(page, 'Total')).toHaveValue('7'); // the rebuilt form
    await evField(page, 'Quantity').fill('4');
    await expect(evField(page, 'Total')).toHaveValue('14');
    await expect(evField(page, /VAT/)).toHaveValue('2.8');
    await expect(evStats(page)).toContainText('3 runs · 2 writes · 1 pass');
    await done(page, 3);
    await page.getByTestId('ev-passes').selectOption('stable');
    await expect(evField(page, 'Total')).toHaveValue('7'); // rebuilt with Quantity 2
    await done(page, 4);
    await notDone(page, 5);
    await evField(page, 'Quantity').fill('5');
    await expect(evField(page, 'Total')).toHaveValue('17.5');
    await expect(evField(page, /VAT/)).toHaveValue('3.5');
    await expect(evStats(page)).toContainText('2 runs · 1 write · 3 passes');
    await complete(page);
  });

  test('46 Scoped re-evaluation for big forms', async ({ page }) => {
    const message = 'Only a low-priority task may be due in the past.';
    await open(page, '46-scoped-re-evaluation-for-big-forms');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    await expect(ext).toContainText(message);
    await expect(std).not.toContainText(message); // validation_rules is not a form-js key
    await notDone(page, 1);
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).toContainText('1 field with errors');
    await done(page, 1);
    await done(page, 0);
    await ext.getByLabel('Low', { exact: true }).check();
    await expect(ext).not.toContainText(message); // re-checked after a change to another field
    await done(page, 2);
    await expect(std.getByLabel('Low', { exact: true })).toBeChecked();
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).not.toContainText('with errors');
    await done(page, 3);
    await ext.getByLabel('High', { exact: true }).check();
    await expect(ext).toContainText(message); // and back, still without touching the date
    await page.getByTestId('step-4-read').click();
    await complete(page);
  });

  test('47 Groups, dynamic lists and scope', async ({ page }) => {
    await open(page, '47-groups-dynamic-lists-and-scope');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    await notDone(page, 0);
    await ext.getByLabel('Closed', { exact: true }).check();
    await expect(ext.getByLabel('Contact name')).not.toBeEditable();
    await expect(ext.getByLabel('Backup contact')).not.toBeEditable(); // two groups deep
    await expect(std.getByLabel('Closed', { exact: true })).toBeChecked();
    await expect(std.getByLabel('Contact name')).toBeEditable(); // readonlyExpression is not a form-js key
    await done(page, 0);
    await ext.getByLabel('Lock the visit notes').check();
    const notes = ext.getByLabel('Visit note', { exact: true });
    await expect(notes).toHaveCount(2);
    await expect(notes.nth(0)).toBeDisabled();
    await expect(notes.nth(1)).toBeDisabled();
    await done(page, 1);
    await expect(std.getByLabel('Part number')).toHaveCount(0); // both rows are inspections
    await notDone(page, 3);
    await expect(std.getByLabel('Lock the visit notes')).toBeChecked(); // the mirror has reached Standard
    await std.locator('.fjs-repeat-row-container').nth(0).getByLabel('Repair', { exact: true }).check();
    await expect(std.getByLabel('Part number')).toHaveCount(1); // in that row only
    await done(page, 3);
    await done(page, 2);
    // step 5: Extended steps aside for a rule that reads `this`, so Form.js hides per row there too
    await expect(ext.locator('.fjs-repeat-row-container').nth(0).getByLabel('Repair', { exact: true })).toBeChecked();
    await expect(ext.getByLabel('Part number')).toHaveCount(1);
    await done(page, 4);
    await page.getByTestId('compare-standard-submit').click();
    await expect(sent(page, 'standard')).toContainText('1 field with errors');
    await complete(page);
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).toContainText('1 field with errors'); // required in the repair row
  });

  test('48 Build an evaluator from scratch', async ({ page }) => {
    await open(page, '48-build-an-evaluator-from-scratch');
    await expect(evField(page, 'Total')).toHaveValue('7');
    await notDone(page, 0);
    await page.getByTestId('ev-property').fill('amount');
    await done(page, 0);
    await page.getByTestId('build-view-canvas').click();
    const canvas = page.getByTestId('canvas');
    await canvas.getByText('Total', { exact: true }).click({ force: true }); // a click on the field selects it
    await expect(panel(page)).toContainText('Computed value');
    await page.getByTestId('build-view-preview').click();
    await page.getByTestId('ev-expression').fill('if quantity >= 10 then quantity * price * 0.9 else quantity * price');
    await expect.poll(() => schemaOfEv(page)).toBe('=if quantity >= 10 then quantity * price * 0.9 else quantity * price');
    await expect(evField(page, 'Total')).toHaveValue('7');
    await notDone(page, 1);
    await evField(page, 'Quantity').fill('10');
    await expect(evField(page, 'Total')).toHaveValue('31.5');
    await expect(evField(page, /VAT/)).toHaveValue('6.3');
    await done(page, 1);
    await page.getByTestId('ev-expression').fill('quantity *');
    await expect(page.getByTestId('ev-rule-error')).toContainText('total: Incomplete <ArithmeticExpression>');
    await expect(page.getByTestId('ev-rule-error')).toContainText('kept');
    await done(page, 2);
    await page.getByTestId('ev-onerror').selectOption('clear');
    await expect(page.getByTestId('ev-rule-error')).toContainText('cleared');
    await done(page, 3);
    await page.getByTestId('build-view-files').click();
    await expect(page.getByTestId('build-code')).toContainText('next[field.key] = null');
    await page.getByTestId('ev-expression').fill('quantity * price');
    await expect(page.getByTestId('ev-rule-error')).toHaveCount(0);
    await done(page, 4);
    await page.getByTestId('build-file-0').click();
    await expect(page.getByTestId('build-code')).toContainText("field['amount_expression']");
    await page.getByTestId('build-file-1').click();
    await expect(page.getByTestId('build-code')).toContainText("amountEvaluator: ['type', AmountEvaluator]");
    const download = page.waitForEvent('download');
    await page.getByTestId('build-download').click();
    expect((await download).suggestedFilename()).toBe('amount-evaluator.zip');
    await page.getByTestId('step-5-read').click();
    await complete(page);
  });

});
