import { test, expect } from './helpers';
import {
  done, notDone, complete, open, replaceText, typeFeel, result, editJson, panel, preview, studioLabReady, group, entry, fx, feelBox, toggle, pickOption, submit, schemaOf, labData, star, buildReady, buildView, side, compareReady, pickSelect, sent
} from './walkthrough-helpers';

// Every lesson, done step by step in the real UI, the way the step text says. A lesson that
// cannot be finished, or a step that passes for the wrong reason, fails here.
test.describe('lesson walkthroughs', () => {
  test.describe.configure({ timeout: 60_000 });

  test('07 Anatomy of a field config', async ({ page }) => {
    await open(page, '07-anatomy-of-a-field-config');
    await studioLabReady(page);
    await notDone(page, 0);
    await page.getByTestId('lab-field-picker').selectOption('reference');
    await expect(panel(page)).toContainText(/text field/i);
    await done(page, 0);
    const key = entry(await group(page, 'General'), 'Key').locator('input');
    await key.fill('case_ref');
    await expect.poll(async () => (await page.evaluate(() => (window as any).__fgLab.getSchema().components.find((c: any) => c.id === 'f_reference')))?.key).toBe('case_ref');
    await done(page, 1);
    await preview(page).getByLabel('Reference').fill('A-100');
    await done(page, 2);
    expect(await labData(page)).toMatchObject({ case_ref: 'A-100' });
    await page.getByTestId('lab-field-picker').selectOption('f_intro');
    await done(page, 3);
    await expect(panel(page).locator('.bio-properties-panel-label', { hasText: /^Text$/ })).toBeVisible();
    await expect(panel(page).locator('.bio-properties-panel-label', { hasText: /^Key$/ })).toHaveCount(0); // keyed: false
    await page.getByTestId('lab-field-picker').selectOption('team');
    await expect(entry(await group(page, 'General'), 'Field label')).toBeVisible();
    await done(page, 4);
    await page.getByTestId('lab-show-canvas').click();
    const palette = page.locator('.fjs-palette');
    await expect(palette.locator('.fjs-palette-group', { hasText: 'Selection' })).toContainText('Dropdown+');
    await expect(palette.locator('.fjs-palette-group', { hasText: 'Input' })).toContainText('Date & time');
    await page.getByTestId('step-5-read').click();
    await complete(page);
  });

  test('08 Write a Preact renderer', async ({ page }) => {
    await open(page, '08-write-a-preact-renderer');
    await buildReady(page);
    await notDone(page, 1);
    await buildView(page, 'code');
    await expect(page.getByTestId('build-code')).toContainText('onChange');
    await buildView(page, 'preview');
    await star(page, 4).click();
    await done(page, 1);
    await done(page, 0);
    await expect(star(page, 4)).toHaveAttribute('aria-checked', 'true');
    await star(page, 4).click();
    await done(page, 2);
    await page.getByTestId('build-empty').selectOption('0');
    await done(page, 3);
    await page.getByTestId('build-style').selectOption('buttons');
    await complete(page);
    await expect(star(page, 3)).toHaveText('3');
  });

  test('09 Register it, see it in the Palette', async ({ page }) => {
    await open(page, '09-register-it-see-it-in-the-palette');
    await buildReady(page);
    await notDone(page, 1);
    await buildView(page, 'palette');
    const palette = page.getByTestId('palette');
    await expect(palette.locator('.fjs-palette-group', { hasText: 'Selection' })).toContainText('Rating');
    await page.getByTestId('build-label').fill('Score');
    await expect(palette).toContainText('Score');
    await done(page, 1);
    await done(page, 0);
    await page.getByTestId('build-group').selectOption('basic-input');
    await expect(palette.locator('.fjs-palette-group', { hasText: 'Input' })).toContainText('Score');
    await done(page, 2);
    await page.getByTestId('build-register').selectOption('viewer');
    await expect(page.getByTestId('build-error')).toContainText('not supported');
    await done(page, 3);
    await page.getByTestId('build-register').selectOption('editor');
    await expect(page.getByTestId('build-error')).toContainText('not supported');
    await done(page, 4);
    await page.getByTestId('build-register').selectOption('both');
    await expect(page.getByTestId('build-error')).toHaveCount(0);
    await buildView(page, 'preview');
    await star(page, 3).click();
    await complete(page);
  });

  test('10 Values, onChange and value shape', async ({ page }) => {
    await open(page, '10-values-onchange-and-value-shape');
    await studioLabReady(page);
    await notDone(page, 0);
    await preview(page).getByLabel('Hours spent').fill('2,5');
    await done(page, 0);
    expect((await labData(page)).hours).toBe(2.5);
    await page.getByTestId('lab-field-picker').selectOption('hours');
    await group(page, 'Serialization');
    await panel(page).getByLabel('Output as string').click();
    await done(page, 1);
    expect((await labData(page)).hours).toBe('2.5');
    await preview(page).getByLabel('Skills').click();
    await page.locator('[role=option]', { hasText: 'Networking' }).click();
    await page.locator('[role=option]', { hasText: 'Security' }).click();
    await page.keyboard.press('Escape');
    await done(page, 2);
    await page.getByTestId('lab-field-picker').selectOption('skills');
    await group(page, 'Options');
    await panel(page).getByLabel('Allow several values').click();
    await done(page, 3);
    await preview(page).getByLabel('Visit at').fill('2026-05-04T14:30');
    await done(page, 4);
    await preview(page).locator('input[type=file]').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') });
    await expect.poll(async () => (await labData(page)).evidence?.[0]).toMatchObject({ name: 'note.txt', size: 3, type: 'text/plain', pending: true });
    await page.getByTestId('step-5-read').click();
    await complete(page);
  });

  test('11 Give it its own properties group', async ({ page }) => {
    await open(page, '11-give-it-its-own-properties-group');
    await buildReady(page);
    await notDone(page, 1);
    await buildView(page, 'canvas');
    await page.getByTestId('canvas').locator('.fg-rating button').first().click({ force: true });
    await expect(panel(page).locator('.bio-properties-panel-group-header', { hasText: 'General' })).toBeVisible();
    await expect(panel(page).locator('.bio-properties-panel-group-header', { hasText: 'Rating' })).toHaveCount(0);
    await page.getByTestId('build-panel').check();
    await done(page, 1);
    await done(page, 0);
    await buildView(page, 'canvas');
    await page.getByTestId('canvas').locator('.fg-rating button').first().click({ force: true });
    const headers = panel(page).locator('.bio-properties-panel-group-header');
    await expect(headers.nth(1)).toContainText('Rating'); // right after General
    await headers.nth(1).click();
    const max = page.getByTestId('build-entry-max').locator('input');
    await max.fill('7');
    await done(page, 2);
    await buildView(page, 'preview');
    await expect(preview(page).getByRole('radio')).toHaveCount(7);
    await star(page, 7, 7).click();
    await complete(page);
  });

  test("12 Wrap, don't replace: extend a built-in", async ({ page }) => {
    await open(page, '12-wrap-dont-replace-extend-a-built-in');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    await notDone(page, 1);
    await expect(std.locator('.fjs-form-field-radio label')).toHaveCount(5); // the group label and 4 options
    await expect(ext.getByLabel('Low', { exact: true })).toHaveCount(0);
    await expect(ext.getByLabel('Outage', { exact: true })).toBeVisible();
    await pickSelect(std, page, 'Category', 'Software');
    await expect(ext.getByLabel('Low', { exact: true })).toBeVisible();
    await expect(ext.getByLabel('Outage', { exact: true })).toHaveCount(0);
    await done(page, 1);
    await done(page, 0);
    await ext.getByLabel('Low', { exact: true }).check();
    await done(page, 2);
    await expect(std.getByLabel('Low', { exact: true })).toBeChecked();
    await pickSelect(ext, page, 'Category', 'Hardware');
    await done(page, 3);
    await expect(std.getByLabel('Low', { exact: true })).not.toBeChecked();
    await pickSelect(ext, page, 'Category', 'Access');
    await expect(ext.getByTestId('options-note')).toHaveText('No options for the current answers.');
    await done(page, 4);
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).toContainText('1 field with errors');
    await complete(page);
  });

  test('13 Replace a built-in type: date & time', async ({ page }) => {
    await open(page, '13-replace-a-built-in-type-date-and-time');
    await compareReady(page);
    const std = side(page, 'standard');
    const ext = side(page, 'extended');
    await notDone(page, 1);
    await expect(ext.getByLabel('Shift starts')).toHaveValue('07:45:00'); // the built-in's "07:45", read by the replacement
    await ext.getByLabel('Visit at').fill('2026-03-15T10:00');
    await done(page, 1);
    await done(page, 0);
    await page.waitForTimeout(600); // the mirror to Standard has run
    await expect(ext.getByLabel('Visit at')).toHaveValue('2026-03-15T10:00');
    await done(page, 1);
    await page.getByTestId('compare-standard-submit').click();
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'standard')).toContainText('"visit_at": null');
    await expect(sent(page, 'extended')).toContainText('"visit_at": "2026-03-15 10:00:00"');
    await ext.getByLabel('Visit day').fill('');
    await page.getByTestId('compare-extended-submit').click();
    await expect(sent(page, 'extended')).toContainText('1 field with errors');
    await complete(page);
    await expect(std.locator('.fjs-form-field-datetime').first()).toBeVisible();
  });

  test('26 FEEL in ten minutes', async ({ page }) => {
    await open(page, '26-feel-in-ten-minutes');
    await expect(result(page)).toHaveText('true');
    await notDone(page, 1);
    await page.getByTestId('feel-row-priority').locator('input').fill('low');
    await expect(result(page)).toHaveText('false');
    await done(page, 1);
    await done(page, 0);
    await typeFeel(page, 'priority = "low" and minutes_spent > 30');
    await expect(result(page)).toHaveText('true');
    await done(page, 2);
    await typeFeel(page, 'if minutes_spent > 60 then "long" else "short"');
    await expect(result(page)).toHaveText('"short"');
    await done(page, 3);
    await typeFeel(page, 'minutes > 30');
    await expect(result(page)).toHaveText('null');
    await done(page, 4);
    await typeFeel(page, 'minutes != null and minutes > 30');
    await expect(result(page)).toHaveText('false');
    await complete(page);
  });

  test('27 Building the context', async ({ page }) => {
    await open(page, '27-building-the-context');
    await expect(result(page)).toHaveText('true');
    await page.getByTestId('feel-row-record.record_status').locator('input').fill('closed');
    await expect(result(page)).toHaveText('false');
    await done(page, 1);
    await typeFeel(page, 'record_status = "closed"');
    await expect(result(page)).toHaveText('false');
    await editJson(page, (v) => ({ ...v, record_status: 'closed' }));
    await expect(result(page)).toHaveText('true');
    await done(page, 3);
    await done(page, 2);
    await page.getByRole('button', { name: 'Set record_status to null' }).click();
    await expect(result(page)).toHaveText('false');
    await done(page, 4);
    await typeFeel(page, 'record.record_status = "closed"');
    await expect(result(page)).toHaveText('true');
    await complete(page);
  });

  test('28 Types: numbers, IDs, null, dates', async ({ page }) => {
    await open(page, '28-types-numbers-ids-null-dates');
    await expect(result(page)).toHaveText('true');
    await editJson(page, (v) => ({ ...v, customer_ref: 123 }));
    await expect(result(page)).toHaveText('null');
    await done(page, 1);
    await typeFeel(page, 'note = null');
    await expect(result(page)).toHaveText('false');
    await done(page, 2);
    await typeFeel(page, 'note = null or note = ""');
    await expect(result(page)).toHaveText('true');
    await done(page, 3);
    await typeFeel(page, 'date and time(resolved_at) > date and time(incident_started_at)');
    await expect(result(page)).toHaveText('true');
    await done(page, 4);
    await typeFeel(page, 'date(resolved_at) > date(incident_started_at)');
    await expect(result(page)).toHaveText('false');
    await complete(page);
  });

  test('29 Real conditions from real forms', async ({ page }) => {
    await open(page, '29-real-conditions-from-real-forms');
    await typeFeel(page, 'request_type not in ("Modify Access", "New Account")');
    await expect(page.getByTestId('feel-issues')).toContainText('not in');
    await done(page, 0);
    await page.getByTestId('feel-row-request_type').locator('select').selectOption('Revoke All Access');
    await expect(result(page)).toHaveText('false');
    await done(page, 1);
    await typeFeel(page, 'not(request_type in ("Modify Access", "New Account"))');
    await expect(result(page)).toHaveText('true');
    await done(page, 3);
    await expect(page.getByTestId('feel-issues')).toHaveCount(0);
    await complete(page);
    await page.getByTestId('feel-row-request_type').locator('select').selectOption('Modify Access');
    await expect(result(page)).toHaveText('false');
  });

  test('30 What Form.js does natively with FEEL', async ({ page }) => {
    await open(page, '30-what-formjs-does-natively-with-feel');
    await studioLabReady(page);
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toHaveText('Submitted: no errors'); // requiredExpression means nothing to Form.js
    await entry(await group(page, 'Validation'), 'Required').locator('input[type=checkbox]').check(); // a plain checkbox: no fx
    await done(page, 1);
    await done(page, 0);
    await replaceText(page, feelBox(entry(await group(page, 'Condition'), 'Hide if')), 'status != "closed"');
    await expect.poll(async () => (await schemaOf(page, 'minutes_spent')).conditional?.hide).toBe('=status != "closed"');
    await done(page, 2);
    await submit(page);
    await done(page, 3);
    await pickOption(preview(page), page, 'Status', 'Closed');
    await expect(preview(page)).toContainText('Minutes spent');
    await submit(page);
    await done(page, 4);
    await page.getByTestId('lab-field-picker').selectOption('approver_note');
    const ro = entry(await group(page, 'General'), 'Read only');
    await fx(ro);
    await replaceText(page, feelBox(ro), 'status = "closed"');
    await expect.poll(async () => (await schemaOf(page, 'approver_note')).readonly).toBe('=status = "closed"');
    await complete(page);
    await expect(preview(page).getByLabel('Approver note')).not.toBeEditable();
  });

  test('32 The fx toggle: static or expression', async ({ page }) => {
    await open(page, '32-fx-toggle-static-or-expression');
    await studioLabReady(page);
    const ro = () => group(page, 'Form Logics').then((g) => entry(g, 'Read only'));
    await toggle(await ro());
    await done(page, 1);
    await fx(await ro());
    await done(page, 2);
    await done(page, 3);
    await replaceText(page, feelBox(await ro()), 'status = "closed"');
    await done(page, 4);
    await pickOption(preview(page), page, 'Status', 'Closed');
    await done(page, 5);
    await fx(await ro());
    await complete(page);
    const c = await schemaOf(page, 'minutes_spent');
    expect(c.readonly ?? false).toBe(false);
  });

  test('33 Required: from static to fx', async ({ page }) => {
    await open(page, '33-required-static-to-fx');
    await studioLabReady(page);
    const req = () => group(page, 'Form Logics').then((g) => entry(g, 'Required'));
    await fx(await req());
    await done(page, 0);
    await toggle(await req());
    await done(page, 1);
    await preview(page).getByLabel('Low', { exact: true }).check();
    await done(page, 2);
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toContainText('1 field with errors'); // static: always required
    await fx(await req());
    await done(page, 3);
    await replaceText(page, feelBox(await req()), 'priority = "critical"');
    await done(page, 4);
    await submit(page);
    await done(page, 5);
    await preview(page).getByLabel('Critical', { exact: true }).check();
    await submit(page);
    await done(page, 6);
    for (let i = 0; i < 8 && (await page.getByTestId('step-7').getAttribute('data-done')) !== 'true'; i++) {
      await page.getByTestId('lab-undo').click();
      await page.waitForTimeout(250);
    }
    await complete(page);
    const c = await schemaOf(page, 'resolution');
    expect(c.requiredExpression).toBeUndefined();
  });

  test('34 Disabled vs read-only', async ({ page }) => {
    await open(page, '34-disabled-vs-read-only');
    const form = page.getByTestId('fl-lab-form');
    await expect(form).toContainText('Cost center');
    await page.getByTestId('fl-lab-status-closed').click();
    await done(page, 1);
    await done(page, 2);
    await done(page, 3);
    const notify = form.getByLabel(/Notify the requester/);
    const before = await notify.isChecked();
    await notify.click({ force: true });
    expect(await notify.isChecked()).toBe(before); // FieldLock blocks the click
    await page.getByTestId('fl-lab-status-open').click();
    // the status button imports the form again; a value typed before that import ends is lost
    await expect(async () => { await form.getByLabel(/Cost center/).fill(''); await page.waitForTimeout(400); expect(await form.getByLabel(/Cost center/).inputValue()).toBe(''); }).toPass();
    await page.getByTestId('fl-lab-status-closed').click();
    await expect(form.getByLabel(/Cost center/)).toBeDisabled();
    await page.getByTestId('fl-lab-submit').click();
    await expect(page.getByTestId('fl-lab-submit-result')).toContainText('with errors');
    await done(page, 4);
    await page.getByTestId('fl-lab-readonly').click();
    await complete(page);
    await page.getByTestId('fl-lab-submit').click();
    await expect(page.getByTestId('fl-lab-submit-result')).toHaveText('A read-only form cannot be submitted.');
  });

  test('35 Hide: native vs custom rule', async ({ page }) => {
    await open(page, '35-hide-native-vs-custom-rule');
    const std = page.getByTestId('compare-standard');
    const ext = page.getByTestId('compare-extended');
    await expect(std).toContainText('Closure summary');
    await expect(ext).not.toContainText('Closure summary');
    await ext.getByLabel('Yes').check();
    await expect(std.getByLabel('Yes')).toBeChecked();
    await expect(std).toContainText('Follow-up owner');
    await done(page, 1);
    await ext.getByLabel('No').check();
    await expect(std.getByLabel('No')).toBeChecked();
    await page.getByTestId('compare-standard-submit').click();
    await page.getByTestId('compare-extended-submit').click();
    await expect(page.getByTestId('compare-standard-sent')).not.toContainText('follow_up_owner');
    await expect(page.getByTestId('compare-extended-sent')).not.toContainText('follow_up_owner');
    await page.getByTestId('step-2-read').click();
    await complete(page);
  });

  test('36 Binding: computed values', async ({ page }) => {
    await open(page, '36-binding-computed-values');
    await studioLabReady(page);
    await notDone(page, 1);
    await page.getByTestId('lab-field-picker').selectOption('update_note');
    await done(page, 1);
    await replaceText(page, feelBox(entry(await group(page, 'Form Logics'), 'Binding')), '"Work status: " + work_status');
    await done(page, 2);
    await pickOption(preview(page), page, 'Work status', 'Verifying');
    await expect(preview(page).getByLabel('Update note')).toHaveValue('Work status: verify');
    await done(page, 4);
    await replaceText(page, feelBox(entry(await group(page, 'Form Logics'), 'Binding')), '');
    await complete(page);
    await expect(preview(page).getByLabel('Update note')).toBeEditable();
  });
});
