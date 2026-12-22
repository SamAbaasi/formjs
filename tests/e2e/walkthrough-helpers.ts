// Helpers for the lesson walkthrough tests (one spec file per writing group imports them).
import type { Locator, Page } from '@playwright/test';
import { expect } from './helpers';

// Every lesson, done step by step in the real UI, the way the step text says. A lesson that
// cannot be finished, or a step that passes for the wrong reason, fails here.
export const SELECT_ALL = process.platform === 'darwin' ? 'Meta+A' : 'Control+A';

export const done = (page: Page, i: number) => expect(page.getByTestId(`step-${i}`), `step ${i + 1}`).toHaveAttribute('data-done', 'true');
export const notDone = (page: Page, i: number) => expect(page.getByTestId(`step-${i}`), `step ${i + 1}`).toHaveAttribute('data-done', 'false');
export const complete = (page: Page) => expect(page.getByTestId('lesson-complete')).toBeVisible();

export async function open(page: Page, slug: string) {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
  await page.goto(`/book/${slug}`);
  await expect(page.getByTestId('lesson-body').locator('h1')).toBeVisible();
}

export async function replaceText(page: Page, editable: Locator, text: string) {
  await editable.click();
  // Backspace in an EMPTY optional-FEEL box switches the entry back to static (form-js), so clear only text
  if ((await editable.textContent())?.length) {
    await page.keyboard.press(SELECT_ALL);
    await page.keyboard.press('Backspace');
  }
  if (text) await page.keyboard.insertText(text);
}

// ---------- FEEL lab ----------
export const feelInput = (page: Page) => page.getByTestId('lab-feel').getByTestId('feel-input');
export const typeFeel = (page: Page, text: string) => replaceText(page, feelInput(page), text);
export const result = (page: Page) => page.getByTestId('feel-result');
export async function editJson(page: Page, change: (v: any) => any) {
  await page.getByTestId('feel-json-open').click();
  const box = page.getByTestId('feel-json');
  const next = change(JSON.parse(await box.inputValue()));
  await box.fill(JSON.stringify(next));
  await page.getByTestId('feel-json-apply').click();
}

// ---------- studio lab ----------
export const panel = (page: Page) => page.getByTestId('panel');
export const preview = (page: Page) => page.getByTestId('preview');
export async function studioLabReady(page: Page) {
  await expect(preview(page).locator('.fjs-form-field').first()).toBeVisible();
  await expect(panel(page).locator('.bio-properties-panel')).toBeVisible();
}
export async function group(page: Page, name: string) {
  const header = panel(page).locator('.bio-properties-panel-group-header', { hasText: name }).first();
  await header.waitFor();
  if (!(await header.evaluate((h) => h.classList.contains('open')))) await header.click();
  return panel(page).locator('.bio-properties-panel-group').filter({ has: page.locator('.bio-properties-panel-group-header', { hasText: name }) }).first();
}
export const entry = (g: Locator, label: string) => g.locator('.bio-properties-panel-entry', { hasText: label }).first();
export const fx = (e: Locator) => e.getByRole('button', { name: /dynamic value/ }).click();
export const feelBox = (e: Locator) => e.locator('[contenteditable=true]').first();
export const toggle = (e: Locator) => e.locator('.bio-properties-panel-toggle-switch__switcher').click();
export async function pickOption(scope: Locator, page: Page, label: string, option: string) {
  const field = scope.locator('.fjs-form-field', { hasText: label }).first();
  await field.locator('input, .fjs-input-group').first().click();
  await page.locator('.fjs-dropdownlist-item', { hasText: option }).first().click();
}
export const submit = (page: Page) => page.getByTestId('lab-submit').click();
export const schemaOf = (page: Page, key: string) => page.evaluate((k) => {
  const walk = (list: any[]): any => { for (const c of list || []) { if (c.key === k) return c; const i = walk(c.components); if (i) return i; } };
  return walk((window as any).__fgLab.getSchema().components);
}, key);

// ---------- build lab ----------
export const labData = (page: Page) => page.evaluate(() => (window as any).__fgLab?.getData?.());
export const star = (page: Page, n: number, max = 5) => preview(page).getByRole('radio', { name: `${n} of ${max}` });
export async function buildReady(page: Page) {
  await expect(preview(page).getByTestId('rating')).toBeVisible();
}
export const buildView = (page: Page, v: 'preview' | 'canvas' | 'palette' | 'code') => page.getByTestId(`build-view-${v}`).click();

// ---------- compare lab ----------
export const side = (page: Page, s: 'standard' | 'extended') => page.getByTestId(`compare-${s}`);
export async function compareReady(page: Page) {
  await expect(side(page, 'standard').locator('.fjs-form-field').first()).toBeVisible();
  await expect(side(page, 'extended').locator('.fjs-form-field').first()).toBeVisible();
}
export async function pickSelect(scope: Locator, page: Page, label: string, option: string) {
  await scope.locator('.fjs-form-field-select', { hasText: label }).locator('.fjs-input-group').first().click();
  await page.locator('.fjs-dropdownlist-item', { hasText: option }).first().click();
}
export const sent = (page: Page, s: 'standard' | 'extended') => page.getByTestId(`compare-${s}-sent`);

// ---------- evaluator kit ----------
export const evStats = (page: Page) => page.getByTestId('ev-stats');
