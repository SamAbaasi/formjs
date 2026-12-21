import type { Locator, Page } from '@playwright/test';
import { test, expect } from './helpers';

// Every lesson, done step by step in the real UI, the way the step text says. A lesson that
// cannot be finished, or a step that passes for the wrong reason, fails here.
const SELECT_ALL = process.platform === 'darwin' ? 'Meta+A' : 'Control+A';

const done = (page: Page, i: number) => expect(page.getByTestId(`step-${i}`), `step ${i + 1}`).toHaveAttribute('data-done', 'true');
const notDone = (page: Page, i: number) => expect(page.getByTestId(`step-${i}`), `step ${i + 1}`).toHaveAttribute('data-done', 'false');
const complete = (page: Page) => expect(page.getByTestId('lesson-complete')).toBeVisible();

async function open(page: Page, slug: string) {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
  await page.goto(`/book/${slug}`);
  await expect(page.getByTestId('lesson-body').locator('h1')).toBeVisible();
}

async function replaceText(page: Page, editable: Locator, text: string) {
  await editable.click();
  // Backspace in an EMPTY optional-FEEL box switches the entry back to static (form-js), so clear only text
  if ((await editable.textContent())?.length) {
    await page.keyboard.press(SELECT_ALL);
    await page.keyboard.press('Backspace');
  }
  if (text) await page.keyboard.insertText(text);
}

// ---------- FEEL lab ----------
const feelInput = (page: Page) => page.getByTestId('lab-feel').getByTestId('feel-input');
const typeFeel = (page: Page, text: string) => replaceText(page, feelInput(page), text);
const result = (page: Page) => page.getByTestId('feel-result');
async function editJson(page: Page, change: (v: any) => any) {
  await page.getByTestId('feel-json-open').click();
  const box = page.getByTestId('feel-json');
  const next = change(JSON.parse(await box.inputValue()));
  await box.fill(JSON.stringify(next));
  await page.getByTestId('feel-json-apply').click();
}

// ---------- studio lab ----------
const panel = (page: Page) => page.getByTestId('panel');
const preview = (page: Page) => page.getByTestId('preview');
async function studioLabReady(page: Page) {
  await expect(preview(page).locator('.fjs-form-field').first()).toBeVisible();
  await expect(panel(page).locator('.bio-properties-panel')).toBeVisible();
}
async function group(page: Page, name: string) {
  const header = panel(page).locator('.bio-properties-panel-group-header', { hasText: name }).first();
  await header.waitFor();
  if (!(await header.evaluate((h) => h.classList.contains('open')))) await header.click();
  return panel(page).locator('.bio-properties-panel-group').filter({ has: page.locator('.bio-properties-panel-group-header', { hasText: name }) }).first();
}
const entry = (g: Locator, label: string) => g.locator('.bio-properties-panel-entry', { hasText: label }).first();
const fx = (e: Locator) => e.getByRole('button', { name: /dynamic value/ }).click();
const feelBox = (e: Locator) => e.locator('[contenteditable=true]').first();
const toggle = (e: Locator) => e.locator('.bio-properties-panel-toggle-switch__switcher').click();
async function pickOption(scope: Locator, page: Page, label: string, option: string) {
  const field = scope.locator('.fjs-form-field', { hasText: label }).first();
  await field.locator('input, .fjs-input-group').first().click();
  await page.locator('.fjs-dropdownlist-item', { hasText: option }).first().click();
}
const submit = (page: Page) => page.getByTestId('lab-submit').click();
const schemaOf = (page: Page, key: string) => page.evaluate((k) => {
  const walk = (list: any[]): any => { for (const c of list || []) { if (c.key === k) return c; const i = walk(c.components); if (i) return i; } };
  return walk((window as any).__fgLab.getSchema().components);
}, key);

test.describe('lesson walkthroughs', () => {
  test.describe.configure({ timeout: 60_000 });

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
    await form.getByLabel(/Cost center/).fill('');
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
