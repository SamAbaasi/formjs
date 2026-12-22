import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, layoutInvariants } from './helpers';
import { SELECT_ALL, entry, feelBox, fx, group } from './walkthrough-helpers';

// A FEEL rule copied from the site and pasted by hand into the form editor must arrive as the same rule.
const RULE = 'status = "closed"';
const copied = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const PASTE = SELECT_ALL.replace('+A', '+V');
test.beforeEach(({ context }) => context.grantPermissions(['clipboard-read', 'clipboard-write']));

const PLACES = [
  { use: 'hide', mode: 'standard', at: ['Condition', 'Hide if'], hint: 'Condition → Hide if', saved: (f: any) => f.conditional?.hide },
  { use: 'readonly', mode: 'standard', at: ['General', 'Read only'], fx: true, hint: 'General → Read only', saved: (f: any) => f.readonly },
  { use: 'required', mode: 'extended', at: ['Form Logics', 'Required'], fx: true, hint: 'Form Logics → Required', saved: (f: any) => f.requiredExpression },
  { use: 'disabled', mode: 'extended', at: ['Form Logics', 'Disabled'], fx: true, hint: 'Form Logics → Disabled', saved: (f: any) => f.disabledExpression },
  { use: 'binding', mode: 'extended', at: ['Form Logics', 'Binding'], hint: 'Form Logics → Binding', saved: (f: any) => f.feelExpression }
];
for (const p of PLACES) test(`a rule copied on the FEEL page works where the page says: ${p.hint}`, async ({ page }) => {
  await page.goto(`/feel?sample=starter-service-request&expr=${encodeURIComponent(RULE)}`);
  await page.getByTestId('feel-use').selectOption(p.use);
  await expect(page.getByTestId('feel-paste')).toContainText(p.hint);
  await page.getByTestId('feel-copy-json').click();
  await expect(page.getByTestId('feel-copy-json')).toHaveText('Copied');
  expect(p.saved(JSON.parse(`{${await copied(page)}}`))).toBe('=' + RULE);
  await page.getByTestId('feel-copy').click();
  await expect(page.getByTestId('feel-copy')).toHaveText('Copied');
  expect(await copied(page)).toBe(RULE);

  await page.goto(`/studio?sample=starter-service-request&mode=${p.mode}`);
  await page.locator('[data-testid=canvas] .fjs-form-field-textarea').first().click();
  const target = entry(await group(page, p.at[0]), p.at[1]);
  if (p.fx && !(await feelBox(target).count())) await fx(target); // a field that has a rule already shows its box
  await feelBox(target).click();
  await page.keyboard.press(SELECT_ALL);
  await page.keyboard.press(PASTE);
  await expect.poll(async () => {
    const file = page.waitForEvent('download');
    await page.getByTestId('export').click();
    return JSON.parse(readFileSync((await (await file).path())!, 'utf8')).components.map(p.saved);
  }).toContain('=' + RULE);
});

test('Ask: a click on the rule copies it, in English, in Persian and in "Rules for my form" @mobile', async ({ page }) => {
  const look = async () => {
    await layoutInvariants(page);
    const axe = await new AxeBuilder({ page }).include('[data-testid=ask]').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  };
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await page.getByTestId('ask-tab-form').click();
  await page.getByTestId('form-file').setInputFiles({ name: 'trip.form', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
    type: 'default', id: 'Trip', schemaVersion: 19, components: [
      { type: 'checkbox', id: 'c', key: 'visa', label: 'Needs a visa' },
      { type: 'textfield', id: 'd', key: 'why', label: 'Reason', conditional: { hide: '=visa != true' } },
      { type: 'textfield', id: 'e', key: 'note', label: 'Note' }
    ]
  })) });
  await page.getByTestId('form-existing').locator('summary').click();
  await page.getByRole('button', { name: 'Copy Hide of Reason' }).click();
  await expect.poll(() => copied(page)).toBe('visa != true');

  await page.getByTestId('form-by-hand').click();
  await page.getByTestId('fr-target').fill('note');
  await page.keyboard.press('Enter');
  await page.getByTestId('fr-field-0').fill('visa');
  await page.keyboard.press('Enter');
  await page.getByTestId('form-result').locator('summary').click();
  const rule = page.getByTestId('form-feel');
  await rule.scrollIntoViewIfNeeded();
  await rule.click();
  const byHand = page.locator('.fr-feel');
  await expect(byHand.getByTestId('feel-copy')).toHaveText('Copied');
  expect('=' + (await copied(page))).toBe(await rule.textContent());
  await expect(byHand).toContainText('Condition → Hide if');
  await look();

  await page.getByTestId('ask-tab-ask').click();
  for (const [i, [say, done]] of [['hide the note when visa is ticked', 'Copied'], ['وقتی visa تیک خورده note را مخفی کن', 'کپی شد']].entries()) {
    await page.getByTestId('ask-input').fill(say);
    await page.getByTestId('ask-send').click();
    await expect(page.getByTestId('ask-rule')).toHaveCount(i + 1);
    const answer = page.getByTestId('ask-rule').last();
    await answer.getByTestId('ask-expression').click();
    await expect(answer.getByTestId('feel-copy')).toHaveText(done);
    expect('=' + (await copied(page))).toBe(await answer.getByTestId('ask-expression').textContent());
    await look();
  }
});
