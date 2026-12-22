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

const LIST = { about: 'test', updated: '2026-12-22', issues: [
  [12, 'Table does not sort by date', 'closed', '2.1.0'], [10, 'Slider jumps to zero while dragging', 'open'], [9, 'Slider <img src=x onerror=window.__bad=1> jumps **twice** while dragging', 'declined'], [8, 'Export a slider report', 'closed', '+2.2.0'], [7, 'A gauge component', 'closed']
] };
const rows = (page: Page) => page.getByTestId('ask-reports').last().locator('.ask-report');

test('not sure: a few pages with a line each, and the reader opens one @mobile', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await ask(page, 'my field is not disabled');
  const maybe = page.getByTestId('ask-maybe');
  await expect(maybe).toContainText('I am not sure which page it is');
  const pages = maybe.locator('.ask-maybe li');
  expect(await pages.count()).toBeGreaterThan(1);
  expect(await pages.count()).toBeLessThanOrEqual(3);
  for (const li of await pages.all()) expect((await li.locator('.small').innerText()).length).toBeGreaterThan(20);
  await layoutInvariants(page);
  const axe = await new AxeBuilder({ page }).include('[data-testid=ask]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  const title = await pages.first().getByRole('button').innerText();
  await pages.first().getByRole('button').click();
  await expect(page.locator('main h1').first()).toHaveText(title);
});

test('a problem that was reported to form-js: the issue, its version, and its title only as text @mobile', async ({ page }) => {
  await page.route('**/form-js-issues.json', (r) => r.fulfill({ json: LIST }));
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await ask(page, 'When my colleague is dragging the slider with the mouse on his old laptop, it suddenly jumps back to zero and stays there for the whole day.');
  await expect(rows(page).first()).toContainText('Slider jumps to zero while dragging');
  await expect(rows(page).first()).toContainText('still open');
  await expect(rows(page).first().getByRole('link')).toHaveAttribute('href', 'https://github.com/bpmn-io/form-js/issues/10');
  await expect(rows(page).first().getByRole('link')).toHaveAttribute('rel', 'noreferrer');
  await ask(page, 'slider jumps twice while dragging');
  await expect(rows(page).first()).toContainText('Slider <img src=x onerror=window.__bad=1> jumps **twice** while dragging');
  await expect(rows(page).first()).toContainText('closed, not planned');
  expect(await page.evaluate(() => (window as any).__bad)).toBeUndefined();
  await layoutInvariants(page);
  const axe = await new AxeBuilder({ page }).include('[data-testid=ask]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  await ask(page, 'table does not sort by date');
  await expect(rows(page).first()).toContainText('fixed in 2.1.0');
  await ask(page, 'export slider report');
  await expect(rows(page).first()).toContainText('added in 2.2.0');
});

test('without the list of issues Ask still answers from its pages', async ({ page }) => {
  await page.route('**/form-js-issues.json', (r) => r.fulfill({ body: '<!doctype html>not a list' }));
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await ask(page, 'No provider for form');
  await expect(page.getByTestId('ask-page')).toContainText('No provider for "form"');
  await expect(page.getByTestId('ask-reports')).toHaveCount(0);
});

test('the real list: a known issue is found with its version', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await ask(page, 'dynamic lists and tables have a breaking interaction');
  await expect(rows(page).filter({ hasText: 'Breaking interaction between dynamic lists and tables' })).toContainText('fixed in 1.8.0');
});

test('Persian: the words around the pages and the reports are Persian', async ({ page }) => {
  await page.route('**/form-js-issues.json', (r) => r.fulfill({ json: { ...LIST, issues: [[5, 'Viewer select dropdown opens behind the modal', 'closed', '2.0.1'], [4, 'Select dropdown is empty', 'open']] } }));
  await page.goto('/');
  await page.getByTestId('ask-open').click();
  await ask(page, 'چرا select dropdown empty است؟');
  await expect(rows(page).first()).toContainText('Select dropdown is empty');
  await expect(rows(page).first()).toContainText('هنوز باز');
  await expect(page.getByTestId('ask-reports')).toContainText('گزارش‌شده به پروژهٔ form-js');
  await ask(page, 'چطور یک کامپوننت سفارشی بنویسم؟');
  await expect(page.locator('.ask-turn').last()).toContainText('Write a Preact renderer');
});

test('the way to the own ChatGPT or Claude is explained, and the public page never asks for the local program', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/local/') || u.host.endsWith('openai.com')) asked.push(r.url()); });
  await page.goto('/feel');
  await page.getByTestId('ask-open').first().click();
  await page.getByTestId('ask-own-plan').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your own ChatGPT or Claude' })).toBeVisible();
  await page.getByTestId('ask-input').fill('zzyzx quux');
  await page.getByTestId('ask-send').click();
  await expect(page.locator('.ask-turn').last()).toContainText('I have no page about that');
  await expect(page.getByTestId('gpt-connect')).toHaveCount(0);
  expect(asked).toEqual([]);
});
