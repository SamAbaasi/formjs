import type { Page } from '@playwright/test';
import { test, expect, studioReady, labSchema, canvasField, expectOnlyChanged } from './helpers';

// Form Logics end to end: the fx entries in the real Properties Panel, the runtime rules in
// the real viewer, and the Logic lab. Starter sample:
//   resolution     requiredExpression = priority = "critical"
//   approver_note  readonlyExpression = status = "closed"
const EXT = '/studio?sample=starter-service-request&mode=extended';
const STD = '/studio?sample=starter-service-request&mode=standard';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
});

const preview = (page: Page) => page.getByTestId('preview');
const resolution = (s: any) => s.components.find((c: any) => c.key === 'resolution');

async function submitErrors(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const r = (window as any).__fgLab.submit();
    return Object.keys(r.errors || {});
  });
}

async function setPriority(page: Page, label: 'Low' | 'High' | 'Critical') {
  await preview(page).getByLabel(label, { exact: true }).check();
}

async function setStatus(page: Page, label: 'Open' | 'Closed') {
  const field = preview(page).locator('.fjs-form-field', { hasText: 'Status' });
  await field.locator('input, .fjs-input-group').first().click();
  await page.locator('.fjs-dropdownlist-item', { hasText: label }).click();
}

test('Extended: Required follows Priority in the running form', async ({ page }) => {
  await page.goto(EXT);
  await studioReady(page);
  await setPriority(page, 'Critical');
  await expect.poll(() => submitErrors(page)).toContain('f_resolution');
  await setPriority(page, 'Low');
  await expect.poll(() => submitErrors(page)).not.toContain('f_resolution');
});

test('Extended: Approver note becomes read-only when Status is closed', async ({ page }) => {
  await page.goto(EXT);
  await studioReady(page);
  const note = preview(page).getByLabel('Approver note');
  await expect(note).toBeEditable();
  await setStatus(page, 'Closed');
  await expect(note).not.toBeEditable();
  await setStatus(page, 'Open');
  await expect(note).toBeEditable();
});

test('Standard: the same schema ignores the rules (official modules only)', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  await setPriority(page, 'Critical');
  await expect.poll(() => submitErrors(page)).not.toContain('f_resolution');
  await setStatus(page, 'Closed');
  await expect(preview(page).getByLabel('Approver note')).toBeEditable();
});

test('fx → static is one undo step and a FEEL rule never becomes "true"', async ({ page }) => {
  await page.goto(EXT);
  await studioReady(page);
  await (await canvasField(page, 'Resolution details')).click();
  const panel = page.getByTestId('panel');
  const group = panel.locator('.bio-properties-panel-group-header', { hasText: 'Form Logics' });
  if (!(await group.evaluate((h) => h.classList.contains('open')))) await group.click();
  const entry = panel.locator('.bio-properties-panel-entry', { hasText: 'Required' }).first();
  await expectOnlyChanged(page, ['canvas', 'panel', 'preview', 'drawer', 'wire', 'toolbar'], () => entry.getByRole('button', { name: /dynamic value with FEEL/ }).click());
  await expect.poll(async () => resolution(await labSchema(page)).requiredExpression).toBeUndefined();
  expect(resolution(await labSchema(page)).validate?.required ?? false).toBe(false);
  await page.getByTestId('undo').click();
  await expect.poll(async () => resolution(await labSchema(page)).requiredExpression).toBe('=priority = "critical"');
});

test('static → fx writes the expression key and the schema diff shows it', async ({ page }) => {
  await page.goto(EXT);
  await studioReady(page);
  await (await canvasField(page, 'Minutes spent')).click();
  const panel = page.getByTestId('panel');
  const group = panel.locator('.bio-properties-panel-group-header', { hasText: 'Form Logics' });
  if (!(await group.evaluate((h) => h.classList.contains('open')))) await group.click();
  const entry = panel.locator('.bio-properties-panel-entry', { hasText: 'Disabled' }).first();
  await entry.getByRole('button', { name: /dynamic value with FEEL/ }).click();
  await expect.poll(async () => Object.keys((await labSchema(page)).components.find((c: any) => c.key === 'minutes_spent'))).toContain('disabledExpression');
  await page.getByTestId('tab-diff').click();
  await expect(page.getByTestId('diff-view')).toContainText('disabledExpression');
});

test('Context and Runtime state tabs explain the selected field', async ({ page }) => {
  await page.goto(EXT);
  await studioReady(page);
  await (await canvasField(page, 'Resolution details')).click();
  await page.getByTestId('tab-runtime').click();
  await expect(page.getByTestId('fl-row-resolution-required')).toBeVisible();
  await setPriority(page, 'Low');
  await expect(page.getByTestId('fl-row-resolution-required')).toContainText(/false|not/i);
  await page.getByTestId('tab-context').click();
  await expect(page.getByTestId('fl-context')).toContainText('priority');
});

test('Logic lab: a read-only form wins over every rule, rules only add locks', async ({ page }) => {
  await page.goto('/logic');
  await expect(page.getByTestId('fl-lab-table')).toBeVisible();
  await page.getByTestId('fl-lab-status-closed').click();
  await expect(page.getByTestId('fl-lab-row-approver_note-readonly').getByTestId('fl-effective')).toContainText(/read-only|true|yes/i);
  await page.getByTestId('fl-lab-readonly').click();
  await expect(page.getByTestId('fl-lab-table')).toContainText(/read-only \(form\)/i);
  await page.getByTestId('fl-lab-editable').click();
  await page.getByTestId('fl-lab-status-open').click();
  await expect(page.getByTestId('fl-lab-row-approver_note-readonly').getByTestId('fl-effective')).not.toContainText(/read-only|true|yes/i);
});

test('Validation rules: a date rule shows its message in the preview and clears when fixed', async ({ page }) => {
  await page.goto('/studio?sample=incident-work-step&mode=extended');
  await studioReady(page);
  const setData = (data: Record<string, unknown>) => page.evaluate((d) => (window as any).__fgLab.setData(d), data);
  await setData({ action: 'Resolve', incident_started_at: '2026-01-01T08:00:00Z', resolved_at: '2026-01-01T07:00:00Z' });
  await expect(preview(page)).toContainText('Resolved time must be after the incident start time');
  await expect.poll(() => submitErrors(page)).toContain('Field_resolved');
  await setData({ action: 'Resolve', incident_started_at: '2026-01-01T08:00:00Z', resolved_at: '2026-01-01T09:00:00Z' });
  await expect(preview(page)).not.toContainText('Resolved time must be after the incident start time');
});

test('Expression field: the minutes between two date-times show in the preview (Form.js\'s own FEEL engine)', async ({ page }) => {
  await page.goto('/studio?sample=incident-work-step&mode=standard');
  await studioReady(page);
  await page.evaluate(() => (window as any).__fgLab.setData({ action: 'Resolve', incident_started_at: '2026-01-01T08:00:00Z', resolved_at: '2026-01-02T09:30:00Z' }));
  await expect(preview(page)).toContainText('Outage so far: 1530 minutes');
});

test('Validation rules: + adds a rule, delete removes it, each is one undo step', async ({ page }) => {
  await page.goto('/studio?sample=incident-work-step&mode=extended');
  await studioReady(page);
  const rules = async () => {
    const s = await labSchema(page);
    const find = (cs: any[]): any => cs.reduce((hit, c) => hit || (c.key === 'restored_at' ? c : c.components && find(c.components)), null);
    return (find(s.components).validation_rules || []).length;
  };
  await page.evaluate(() => {
    const lab = (window as any).__fgLab;
    const f = lab.editor.get('formFieldRegistry').getAll().find((c: any) => c.key === 'restored_at');
    lab.editor.get('selection').set(f);
  });
  const group = page.getByTestId('fl-validation-rules');
  await expect(group).toContainText('Validation rules');
  await expectOnlyChanged(page, ['canvas', 'panel', 'preview', 'drawer', 'wire', 'toolbar'], () => group.getByRole('button', { name: /create/i }).first().click());
  await expect.poll(rules).toBe(2);
  await page.getByTestId('undo').click();
  await expect.poll(rules).toBe(1);
  await group.locator('.bio-properties-panel-collapsible-entry-header').first().hover();
  await group.getByRole('button', { name: /delete/i }).first().click();
  await expect.poll(rules).toBe(0);
  await page.getByTestId('undo').click();
  await expect.poll(rules).toBe(1);
});

// ---------- the interactive /logic page ----------

const outcome = (page: any, row: string) => page.getByTestId(`fl-lab-row-${row}`).getByTestId('fl-effective');

test('logic page: every situation changes the form and the table together', async ({ page }) => {
  await page.goto('/logic');
  await page.getByTestId('fl-try-calm').click();
  await expect(outcome(page, 'resolution-required')).toHaveText('optional');
  await page.getByTestId('fl-try-critical').click();
  await expect(outcome(page, 'resolution-required')).toHaveText('required');
  await expect(page.getByTestId('fl-look')).toContainText('Resolution details');
  await page.getByTestId('fl-try-closed').click();
  await expect(outcome(page, 'approver_note-readonly')).toHaveText('read-only');
  await expect(page.getByTestId('fl-lab-form').getByLabel('Approver note')).toHaveJSProperty('readOnly', true);
  await page.getByTestId('fl-try-readonly').click();
  await expect(outcome(page, 'priority-readonly')).toHaveText('read-only (form)');
  await page.getByTestId('fl-lab-reset').click();
  await expect(outcome(page, 'approver_note-readonly')).toHaveText('editable');
  await expect(page.getByTestId('fl-lab-row-priority-readonly')).toHaveCount(0);
});

test('logic page: the switch and the rule are edited in the table and combine as "or"', async ({ page }) => {
  await page.goto('/logic');
  const row = page.getByTestId('fl-lab-row-approver_note-readonly');
  const note = page.getByTestId('fl-lab-form').getByLabel('Approver note');
  await row.getByTestId('fl-static').click();
  await expect(outcome(page, 'approver_note-readonly')).toHaveText('read-only');
  await expect(row.getByTestId('fl-rule')).toHaveValue('=status = "closed"'); // the rule stays
  await row.getByTestId('fl-static').click();
  await expect(note).toHaveJSProperty('readOnly', false);
  await row.getByTestId('fl-rule').fill('priority = "critical"');
  await row.getByTestId('fl-rule').press('Enter');
  await expect(outcome(page, 'approver_note-readonly')).toHaveText('read-only');
  await expect(note).toHaveJSProperty('readOnly', true);
  // a broken rule is explained and not applied
  await row.getByTestId('fl-rule').fill('=priority = (');
  await row.getByTestId('fl-rule').press('Enter');
  await expect(row.getByRole('alert')).toBeVisible();
  await expect(outcome(page, 'approver_note-readonly')).toHaveText('read-only');
});

test('logic page: add a rule to another field', async ({ page }) => {
  await page.goto('/logic');
  await page.getByTestId('fl-add-field').selectOption('minutes_spent');
  await page.getByTestId('fl-add').click();
  await expect(outcome(page, 'minutes_spent-disabled')).toHaveText('disabled');
  await expect(page.getByTestId('fl-lab-form').getByLabel('Minutes spent')).toBeDisabled();
  await page.getByTestId('fl-lab-row-minutes_spent-disabled').getByTestId('fl-rule').fill('');
  await page.getByTestId('fl-lab-row-minutes_spent-disabled').getByTestId('fl-rule').press('Enter');
  await expect(outcome(page, 'minutes_spent-disabled')).toHaveText('editable');
});
