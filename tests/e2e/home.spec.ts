import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './helpers';

test('home: the drawing, the ways and the three demos react', async ({ page }) => {
  await page.goto('/');
  // the drawn form: the rule follows the status
  const status = page.getByTestId('hero-status');
  await expect(page.getByText('The due date is locked.')).toBeAttached();
  await status.click();
  await expect(page.getByText('The due date can be changed.')).toBeAttached();
  await status.press('Enter');
  await expect(page.getByText('The due date is locked.')).toBeAttached();

  // a way for each reader, three stops each, no dead end
  const routes = page.getByTestId('home-routes');
  for (const who of ['I am new to this', 'I want my own component', 'Something is broken', 'I have a form']) {
    await routes.getByRole('button', { name: who }).click();
    await expect(routes.getByRole('button', { name: who })).toHaveAttribute('aria-pressed', 'true');
    await expect(routes.locator('.hr-stop')).toHaveCount(3);
  }
  await routes.getByRole('button', { name: 'Open it in Ask' }).click();
  await expect(page.getByTestId('ask-tab-form')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('ask-close').click();
  await expect(routes.getByRole('button', { name: 'Open it in Ask' })).toBeFocused();

  const logic = page.getByTestId('home-logic');
  await expect(logic.getByRole('status')).toHaveText('Locked by a rule');
  await logic.getByLabel('Form').check();
  await expect(logic.getByRole('status')).toHaveText('Locked by the form');
  await logic.getByLabel('Form').uncheck();
  await logic.getByLabel('Rule').uncheck();
  await expect(logic.getByRole('status')).toHaveText('Nothing locks it');

  const feel = page.getByTestId('home-feel');
  await feel.getByRole('slider').fill('5');
  await expect(feel.getByRole('status')).toContainText('false');
  await feel.getByRole('slider').fill('6');
  await expect(feel.getByRole('status')).toContainText('true');

  await page.getByTestId('home-ask').getByRole('button', { name: 'Another sentence' }).click();
  await expect(page.getByTestId('home-ask')).toContainText('Require the phone when priority is high');
  await page.getByTestId('home-open-ask').click();
  await expect(page.getByTestId('ask-tab-ask')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('ask-close').click();

  const axe = await new AxeBuilder({ page }).include('[data-testid=home]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
});

test('home: every place on the map opens @mobile', async ({ page }) => {
  await page.goto('/');
  const links = await page.locator('.home a[href^="/"]').evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute('href')!))]);
  expect(links.length).toBeGreaterThanOrEqual(9);
  for (const href of links) {
    await page.goto(href);
    await expect(page.locator('main h1, main [data-testid=canvas]').first(), href).toBeVisible();
    await expect(page.getByText('Page not found'), href).toHaveCount(0);
  }
});
