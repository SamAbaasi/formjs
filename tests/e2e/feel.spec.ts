import type { Page } from '@playwright/test';
import { test, expect, labSchema, studioReady, layoutInvariants, expectOnlyChanged } from './helpers';

// The FEEL playground (/feel): real examples, typed context, linter, rule builder, AI prompt, Open in Studio.
const result = (page: Page) => page.getByTestId('feel-result');

async function typeExpression(page: Page, text: string) {
  const input = page.getByTestId('feel-input');
  await input.click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(text);
}

test('a real example: result, steps, effect and a truth table where every case passes', async ({ page }) => {
  await page.goto('/feel?example=E05');
  await expect(result(page)).toHaveText('false');
  await expect(page.getByTestId('feel-type')).toContainText('boolean');
  await expect(page.getByTestId('feel-steps')).toBeVisible();
  await expect(page.getByTestId('feel-effect')).toContainText('the field is shown');
  await expect(page.getByTestId('feel-truth').locator('tbody tr')).toHaveCount(4);
  await expect(page.getByTestId('feel-truth').locator('tr.fail')).toHaveCount(0);
  await layoutInvariants(page);
});

test('changing a value re-runs the rule; only the result side changes', async ({ page }) => {
  await page.goto('/feel?example=E05');
  await expect(result(page)).toHaveText('false');
  await expectOnlyChanged(page, ['feel-context', 'feel-result'], () => page.getByTestId('feel-row-service_line').locator('select').selectOption('Desktop'));
  await expect(result(page)).toHaveText('true');
  await expect(page.getByTestId('feel-effect')).toContainText('the field is hidden');
});

test('the original version of a real rule shows its trap', async ({ page }) => {
  await page.goto('/feel?example=E19');
  await expect(page.getByTestId('feel-issues')).toHaveCount(0);
  await page.getByTestId('feel-original').click();
  await expect(page.getByTestId('feel-issues')).toContainText(/not in/);
});

test('typing an expression with an error shows it; a fix clears it', async ({ page }) => {
  await page.goto('/feel?sample=starter-service-request');
  await typeExpression(page, 'priority = ');
  await expect(result(page)).toHaveText('error');
  await typeExpression(page, 'priority = "critical"');
  await expect(result(page)).toHaveText('false');
  await page.getByTestId('feel-row-priority').locator('select').selectOption('critical');
  await expect(result(page)).toHaveText('true');
  await expect(page).toHaveURL(/expr=priority/);
});

test('ids stay text: "00123" is a string in the context', async ({ page }) => {
  await page.goto('/feel?sample=starter-service-request');
  await page.getByTestId('feel-json-open').click();
  await page.getByTestId('feel-json').fill('{ "record_ref": "00123" }');
  await page.getByTestId('feel-json-apply').click();
  await typeExpression(page, 'record_ref = "00123"');
  await expect(result(page)).toHaveText('true');
  await expect(page.getByTestId('feel-row-record_ref')).toContainText('string');
});

test('the rule builder writes trap-free FEEL and hands it to Write', async ({ page }) => {
  await page.goto('/feel?sample=field-visit-accept');
  await page.getByTestId('feel-tab-build').click();
  const cond = page.getByTestId('feel-cond-0');
  await cond.getByLabel('Field').selectOption('decline_reasons');
  await cond.getByLabel('Condition').selectOption('contains');
  await cond.getByLabel('Value').selectOption('other');
  await expect(page.getByTestId('feel-built')).toHaveText('=not((decline_reasons != null and list contains(decline_reasons, "other")))');
  await page.getByTestId('feel-use-rule').click();
  await expect(page.getByTestId('feel-tab-write')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('feel-issues')).toHaveCount(0);
  await expect(result(page)).toHaveText('true');
  await page.getByTestId('feel-row-decline_reasons').getByLabel('other').check();
  await expect(result(page)).toHaveText('false');
});

test('"Copy prompt for your AI" copies the fields, options, sentence and rules', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/feel?sample=starter-service-request');
  await page.getByTestId('feel-tab-ai').click();
  await page.getByTestId('feel-ai-sentence').fill('Make the resolution required for critical requests');
  const prompt = page.getByTestId('feel-prompt');
  await expect(prompt).toContainText('Make the resolution required for critical requests');
  await expect(prompt).toContainText('- priority (radio) options: "low", "high", "critical"');
  await page.getByTestId('feel-copy-prompt').click();
  await expect(page.getByTestId('feel-copy-prompt')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('options: "low", "high", "critical"');
});

test('"Open in Studio" puts the rule on the field in the real editor', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
  await page.goto('/feel?example=E05');
  await page.getByTestId('feel-apply').click();
  await expect(page).toHaveURL(/\/studio\?sample=handoff/);
  await studioReady(page);
  const schema = await labSchema(page);
  const target = schema.components.find((c: any) => c.key === 'site_survey_document');
  expect(target.conditional.hide).toContain('not(service_line in');
  await expect(page.getByTestId('sample-select')).toHaveValue('handoff');
});

test('practice: a wrong rule is explained, the right one is solved and remembered', async ({ page }) => {
  await page.goto('/feel');
  await page.getByTestId('feel-tab-practice').click();
  await page.getByTestId('feel-task-P02').click();
  await expect(page.getByTestId('feel-grade')).toContainText('checked while you type');
  await typeExpression(page, 'needs_access = "No"');
  await expect(page.getByTestId('feel-grade')).toContainText('2 of 3 cases pass');
  await expect(page.getByTestId('feel-grade')).toContainText('When needs_access is null, the field must be hidden');
  await page.getByTestId('feel-load-case').click();
  await expect(page.getByTestId('feel-field')).toHaveAttribute('data-state', 'plain');
  await typeExpression(page, 'needs_access != "Yes"');
  await expect(page.getByTestId('feel-grade')).toContainText('Solved.');
  await expect(page.getByTestId('feel-field')).toHaveAttribute('data-state', 'hide');
  await expect(page).toHaveURL(/practice=P02/);
  await page.getByTestId('feel-next').click();
  await expect(page.getByTestId('feel-task')).toContainText('A manager is required');
  await page.reload();
  await expect(page.getByTestId('feel-solved')).toContainText('1 of 12 solved');
  await layoutInvariants(page);
});

test('practice: a task keeps its draft while another one is open; hints and solution', async ({ page }) => {
  await page.goto('/feel?practice=P01');
  await typeExpression(page, 'priority = "high"');
  await page.getByTestId('feel-task-P08').click();
  await expect(page.getByTestId('feel-input')).toContainText('not in');
  await expect(page.getByTestId('feel-grade')).not.toContainText('Solved.');
  await page.getByTestId('feel-hint').click();
  await expect(page.getByTestId('feel-hints')).toContainText('names may contain spaces');
  await page.getByTestId('feel-solution').click();
  await expect(page.getByTestId('feel-grade')).toContainText('Solved.');
  await page.getByTestId('feel-task-P01').click();
  await expect(page.getByTestId('feel-input')).toContainText('priority = "high"');
});

test('context names and snippets are inserted at the cursor', async ({ page }) => {
  await page.goto('/feel?practice=P01');
  await page.getByRole('button', { name: 'Insert priority into the expression' }).click();
  await page.getByRole('group', { name: 'Insert at the cursor' }).getByRole('button', { name: '=', exact: true }).click();
  await page.keyboard.type('"critical"');
  await expect(page.getByTestId('feel-grade')).toContainText('Solved.');
});
