import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect, studioReady, layoutInvariants } from './helpers';

// "Ask the guide": rules from sentences, FEEL checks and answers from the docs; no server, no model.
const ask = async (page: Page, q: string) => {
  await page.getByTestId('ask-input').fill(q);
  await page.getByTestId('ask-send').click();
};

test('a sentence becomes a rule for the form in the Studio and opens on the FEEL page', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await page.goto('/studio');
  await studioReady(page);
  await page.getByTestId('ask-open').click();
  await expect(page.getByTestId('ask')).toContainText('I can see the form on this page');
  await ask(page, 'make the approver note read-only when status is closed or priority is critical');
  await expect(page.getByTestId('ask-expression')).toHaveText('=status = "closed" or priority = "critical"');
  await expect(page.getByTestId('ask-rule')).toContainText('Read only of approver_note');
  await page.getByTestId('ask-open-feel').click();
  await expect(page.getByTestId('feel-input')).toContainText('status = "closed" or priority = "critical"');
  await expect(page.getByTestId('feel-use')).toHaveValue('readonly');
  await expect(page.getByTestId('ask')).toBeVisible(); // it stays open beside the page
  expect(outside).toEqual([]);
});

test('JavaScript habits are explained and repaired', async ({ page }) => {
  await page.goto('/feel');
  await page.getByTestId('ask-open').click();
  await ask(page, 'needs_system_access == "Yes" && needs_system_access != "No"');
  await expect(page.getByTestId('ask-check')).toContainText('is JavaScript');
  await expect(page.getByTestId('ask-expression')).toHaveText('=needs_system_access = "Yes" and needs_system_access != "No"');
});

test('a question is answered from the docs, with the page; an off-topic one is refused @mobile', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await ask(page, 'No provider for form');
  await expect(page.getByTestId('ask-page')).toContainText('No provider for "form"');
  await expect(page.getByTestId('ask-doc')).toContainText('The fix');
  await layoutInvariants(page);
  const axe = await new AxeBuilder({ page }).include('[data-testid=ask]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  await ask(page, 'how do I cook rice');
  await expect(page.getByTestId('ask-unknown')).toContainText('I have no page about that');
  await page.getByTestId('ask-page').click();
  await expect(page).toHaveURL(/\/issues\/no-provider-in-editor/);
  await page.getByTestId('ask-input').press('Escape');
  await expect(page.getByTestId('ask')).toHaveCount(0);
  await expect(page.getByTestId('ask-open')).toBeFocused();
});

test('FEEL page: describing a rule writes it from the fields on the left', async ({ page }) => {
  await page.goto('/feel?example=E05');
  await page.getByTestId('feel-tab-ai').click();
  await page.getByTestId('feel-ai-sentence').fill('show the file only when service line is network or hosting');
  await expect(page.getByTestId('feel-heard-rule')).toHaveText('=not(service_line in ("Network", "Hosting"))');
  await page.getByTestId('feel-heard-use').click();
  await expect(page.getByTestId('feel-input')).toContainText('not(service_line in ("Network", "Hosting"))');
});
