import { test, expect } from './helpers';
import {
  done, notDone, complete, open, replaceText, panel, preview, studioLabReady, group, entry, feelBox, submit, schemaOf, labData,
  buildReady, buildView, pickSelect, evStats, typeFeel, result, feelInput
} from './walkthrough-helpers';

// Group e: Part 10 · Host, workflow & architecture (lessons 64–71). Every step is done in the
// real UI, the way the step text says, and each step must turn done in order.
test.describe('lesson walkthroughs (group e)', () => {
  test.describe.configure({ timeout: 60_000 });

  test('64 Feeding host context and re-evaluating', async ({ page }) => {
    await open(page, '64-feeding-host-context-and-re-evaluating');
    const form = page.getByTestId('fl-lab-form');
    await expect(form.getByLabel(/Record status from the host/)).toHaveValue('open');
    await notDone(page, 1);
    await pickSelect(form, page, 'Status (a form field)', 'Closed');
    await done(page, 1);
    await done(page, 0);
    await expect(form.getByLabel(/Approver note/)).toHaveJSProperty('readOnly', true);
    await expect(form.getByLabel(/Closing note/)).toHaveJSProperty('readOnly', false);
    await notDone(page, 2);
    await page.getByTestId('fl-lab-status-closed').click();
    await done(page, 2);
    await expect(form.getByLabel(/Closing note/)).toHaveJSProperty('readOnly', true);
    await expect(form.getByLabel(/Record status from the host/)).toHaveValue('closed');
    await notDone(page, 3);
    await page.getByTestId('fl-lab-status-open').click();
    await complete(page);
    await expect(form.getByLabel(/Closing note/)).toHaveJSProperty('readOnly', false);
  });

  test('65 Forms in a workflow: tasks and variables', async ({ page }) => {
    await open(page, '65-forms-in-a-workflow-tasks-and-variables');
    await studioLabReady(page);
    await expect(preview(page).getByLabel('Site')).toHaveValue('North-03');
    expect(await labData(page)).toMatchObject({ visit_id: 'V-2041', requested_by: 'team_b' });
    await notDone(page, 1);
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toContainText('1 field with errors');
    await done(page, 1);
    await done(page, 0);
    await expect(preview(page).getByLabel(/Reason for the rejection/)).toHaveCount(0);
    await preview(page).getByLabel('Reject', { exact: true }).check();
    await expect(preview(page).getByLabel(/Reason for the rejection/)).toBeVisible();
    await done(page, 2);
    await notDone(page, 3);
    await submit(page);
    await done(page, 3);
    await notDone(page, 4);
    await preview(page).getByLabel(/Reason for the rejection/).fill('The site is closed that week.');
    // the red message clears on change, but the step needs a new Submit (the lab keeps a copy of
    // the errors the last submit returned)
    await notDone(page, 4);
    await submit(page);
    await expect(page.getByTestId('lab-submit-result')).toHaveText('Submitted: no errors');
    await done(page, 4);
    await complete(page);
    expect(await page.evaluate(() => (window as any).__fgLab.submit().data)).toEqual({
      decision: 'reject', rejection_reason: 'The site is closed that week.', visit_id: 'V-2041', site: 'North-03', estimated_cost: 1800
    });
  });

  test('66 Debugging with the event trace', async ({ page }) => {
    await open(page, '66-debugging-with-the-event-trace');
    const quantity = preview(page).getByLabel('Quantity');
    await expect(quantity).toBeVisible();
    await expect(page.getByTestId('ev-loop')).toBeVisible();
    await expect(evStats(page)).toContainText('26 runs · 25 writes · 1 pass');
    await notDone(page, 1);
    await page.getByTestId('ev-guard').selectOption('equal');
    await done(page, 1);
    await done(page, 0);
    await expect(page.getByTestId('ev-loop')).toHaveCount(0);
    await expect(evStats(page)).toContainText('3 runs · 2 writes · 1 pass');
    await notDone(page, 2);
    await quantity.fill('3');
    await done(page, 2);
    await expect(evStats(page)).toContainText('3 runs · 2 writes · 1 pass');
    expect(await labData(page)).toMatchObject({ total: 10.5, vat: 2.1 });
    await page.getByTestId('ev-passes').selectOption('stable');
    await done(page, 3);
    await expect(evStats(page)).toContainText('2 runs · 1 write · 3 passes');
    await notDone(page, 4);
    await page.getByTestId('ev-trigger').selectOption('import');
    await done(page, 4);
    await expect(evStats(page)).toContainText('1 run · 1 write · 3 passes');
    await notDone(page, 5);
    await preview(page).getByLabel('Quantity').fill('5');
    await complete(page);
    expect(await labData(page)).toMatchObject({ quantity: 5, total: 7 });
    await expect(evStats(page)).toContainText('1 run · 1 write · 3 passes');
  });

  test('67 Testing extensions with Vitest', async ({ page }) => {
    await open(page, '67-testing-extensions-with-vitest');
    await expect(preview(page).getByLabel('Quantity')).toBeVisible();
    await expect(evStats(page)).toContainText('2 runs · 1 write · 3 passes');
    await notDone(page, 0);
    await preview(page).getByLabel('Quantity').fill('4');
    await preview(page).getByLabel('Unit price').fill('2.5');
    await done(page, 0);
    expect(await labData(page)).toMatchObject({ total: 10 });
    await notDone(page, 1);
    await page.getByTestId('ev-expression').fill('quantity *');
    await done(page, 1);
    await expect(page.getByTestId('ev-rule-error')).toContainText('total');
    expect((await labData(page)).total ?? null).toBeNull();
    await notDone(page, 2);
    await page.getByTestId('ev-expression').fill('quantity * price');
    await expect(page.getByTestId('ev-rule-error')).toHaveCount(0);
    await page.getByTestId('ev-guard').selectOption('none');
    await done(page, 2);
    await expect(page.getByTestId('ev-loop')).toBeVisible();
    await page.getByTestId('ev-guard').selectOption('equal');
    await expect(page.getByTestId('ev-loop')).toHaveCount(0);
    await page.getByTestId('build-view-files').click();
    await expect(page.getByTestId('build-code')).toContainText('ComputeEvaluator');
    await expect(page.getByTestId('build-download')).toBeVisible();
    await page.getByTestId('step-3-read').click();
    await complete(page);
  });

  test('68 The full architecture map', async ({ page }) => {
    await open(page, '68-the-full-architecture-map');
    await studioLabReady(page);
    await notDone(page, 0);
    await page.getByTestId('lab-field-picker').selectOption('approver_note');
    await done(page, 0);
    const readOnly = () => group(page, 'Form Logics').then((g) => entry(g, 'Read only'));
    await expect(feelBox(await readOnly())).toContainText('status = "closed"');
    await replaceText(page, feelBox(await readOnly()), 'status = "open"');
    await done(page, 1);
    await done(page, 2);
    await expect(preview(page).getByLabel('Approver note')).toHaveJSProperty('readOnly', true);
    await notDone(page, 3);
    await pickSelect(preview(page), page, 'Status', 'Closed');
    await done(page, 3);
    await expect(preview(page).getByLabel('Approver note')).toHaveJSProperty('readOnly', false);
    await preview(page).getByLabel('Minutes spent').fill('-5');
    await submit(page);
    await done(page, 4);
    await page.getByTestId('step-5-read').click();
    await complete(page);
    expect((await schemaOf(page, 'approver_note')).readonlyExpression).toBe('=status = "open"');
  });
  test('69 API AutoFill: from host hook to module', async ({ page }) => {
    await open(page, '69-api-autofill-from-host-hook-to-module');
    await studioLabReady(page);
    const linked = preview(page).getByLabel('Linked record', { exact: true });
    const resolution = preview(page).getByLabel('Resolution of the linked record');
    await notDone(page, 0);
    await linked.pressSequentially('REC-0999', { delay: 20 });
    await done(page, 0);
    await expect(resolution).toHaveValue('Replaced the toner.');
    await notDone(page, 1);
    await linked.fill('REC-0998');
    await done(page, 1);
    await expect(resolution).toHaveValue('');
    await expect(page.getByTestId('lab-field-picker')).toHaveValue('previous_resolution');
    await group(page, 'Form Logics');
    const name = panel(page).getByTestId('fl-entry-autofill-fieldName').locator('input');
    await expect(name).toHaveValue('resolution');
    await name.fill('record_status');
    await done(page, 2);
    await notDone(page, 3);
    await linked.fill('REC-0999');
    await complete(page);
    await expect(resolution).toHaveValue('closed');
    expect((await schemaOf(page, 'previous_resolution')).recordAutoFill).toMatchObject({ behavior: 'another_record', recordFieldKey: 'linked_record', fieldName: 'record_status' });
  });

  test('70 FEEL in forms vs JUEL in gateways', async ({ page }) => {
    await open(page, '70-feel-in-forms-vs-juel-in-gateways');
    await expect(feelInput(page)).toContainText('&&');
    await expect(result(page)).toHaveText('error');
    await notDone(page, 1);
    await typeFeel(page, 'amount > 1000 and priority = "high"');
    await expect(result(page)).toHaveText('true');
    await done(page, 1);
    await done(page, 0);
    await typeFeel(page, 'amount > 1000 and priority == "high"');
    await expect(result(page)).toHaveText('null');
    await done(page, 2);
    await typeFeel(page, 'region = null or region = ""');
    await expect(result(page)).toHaveText('true');
    await done(page, 3);
    await typeFeel(page, 'not(approved)');
    await expect(result(page)).toHaveText('false');
    await complete(page);
  });

  test('71 Use it in your own project', async ({ page }) => {
    await open(page, '71-use-it-in-your-own-project');
    await buildReady(page);
    await notDone(page, 0);
    await page.getByTestId('build-type').fill('visit-score');
    await done(page, 0);
    await notDone(page, 1);
    await page.getByTestId('build-label').fill('Visit score');
    await buildView(page, 'palette');
    await done(page, 1);
    await expect(page.getByTestId('palette')).toContainText('Visit score');
    await notDone(page, 2);
    await page.getByTestId('build-panel').check();
    await done(page, 2);
    await buildView(page, 'code');
    const code = page.getByTestId('build-code');
    await expect(code).toContainText('export const VisitScoreFieldModule');
    await expect(code).toContainText('VisitScoreFieldPropertiesModule');
    await expect(code).toContainText("formFields.register('visit-score', VisitScoreField)");
    await page.getByTestId('step-3-read').click();
    await expect(page.getByTestId('build-download')).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByTestId('build-download').click();
    expect((await download).suggestedFilename()).toBe('visit-score-field.zip');
    const bytes = await (await import('node:fs/promises')).readFile(await (await download).path());
    expect(bytes.includes(Buffer.from('visit-score-field.css'))).toBe(true);
    await page.getByTestId('step-4-read').click();
    await complete(page);
  });
});

test('build lab: the field it built also runs in the Studio', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
  await page.goto('/book/08-write-a-preact-renderer');
  await expect(page.getByTestId('lab-build').getByTestId('rating').first()).toBeVisible();
  await page.getByTestId('lab-open-studio').click();
  await expect(page).toHaveURL(/\/studio\?sample=handoff/);
  await expect(page.locator('.fjs-editor-container').getByTestId('rating')).toHaveCSS('display', 'flex');
  await expect(page.getByText('not supported')).toHaveCount(0);
});
