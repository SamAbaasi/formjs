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

test('home: the video waits for a click, plays, and gives its picture back @mobile', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4')) asked.push(r.url()); });
  await page.goto('/');
  const film = page.getByTestId('home-film');
  const video = film.locator('video');
  await film.scrollIntoViewIfNeeded();
  await expect(film.getByRole('button', { name: /Play the video/ })).toBeVisible();
  await expect(video).not.toHaveAttribute('controls');
  expect(asked, 'nothing is fetched before play').toEqual([]);

  await page.getByTestId('home-watch').click();
  await expect(video).toHaveAttribute('controls');
  await expect(video).toBeFocused();
  await expect(video).toBeInViewport({ ratio: 0.9 });
  await expect.poll(() => asked.length).toBeGreaterThan(0);

  // H.264 is missing in the Chromium that CI installs
  if (await video.evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640020, mp4a.40.2"') !== '')) {
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
    const length = await video.evaluate((v: HTMLVideoElement) => v.duration);
    await expect(film, 'the length on the picture is the real one').toHaveAttribute('data-length', `${Math.floor(length / 60)}:${String(Math.round(length % 60)).padStart(2, '0')}`);
    await page.getByTestId('home-film-try').click();
    await expect(page.getByTestId('ask-tab-form')).toHaveAttribute('aria-selected', 'true');
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await page.getByTestId('ask-close').click();
    await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.2; return v.play(); });
    await expect(film.getByRole('button', { name: /Play the video/ })).toBeVisible();
  }
});

test('/docs/chatgpt: the long video waits for a click, and Home leads to it @mobile', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4')) asked.push(r.url()); });
  await page.goto('/');
  await page.getByRole('link', { name: /With your own ChatGPT/ }).click();
  await expect(page).toHaveURL(/\/docs\/chatgpt$/);
  const film = page.getByTestId('doc-film');
  const video = film.locator('video');
  await expect(film.getByRole('button', { name: /Play the video/ })).toBeVisible();
  expect(asked, 'nothing is fetched before play').toEqual([]);
  await film.getByRole('button', { name: /Play the video/ }).click();
  await expect(video).toHaveAttribute('controls');
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  if (await video.evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640020, mp4a.40.2"') !== '')) {
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
    const length = await video.evaluate((v: HTMLVideoElement) => v.duration);
    await expect(film, 'the length on the picture is the real one').toHaveAttribute('data-length', `${Math.floor(length / 60)}:${String(Math.round(length % 60)).padStart(2, '0')}`);
  }
  await page.goto('/docs/agents');
  await expect(page.getByTestId('doc-page')).toBeVisible();
  await expect(page.getByTestId('doc-film')).toHaveCount(0);
});

test('the drawing makes itself, and stands still for a reader who wants no motion @mobile', async ({ page }) => {
  await page.goto('/');
  const running = () => page.evaluate(() => [...document.querySelectorAll('.ha-svg *')].flatMap((e) => e.getAnimations()).length);
  expect(await running()).toBeGreaterThan(8);
  // it ends as a drawing that works: everything visible, nothing moved
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.ha-up, .ha-fade, .ha-drop, .ha-form, .ha-leaf')].every((e) => getComputedStyle(e).opacity === '1' && ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(e).transform)))).toBe(true);
  await page.getByTestId('hero-status').click();
  await expect(page.locator('.ha-svg')).toContainText('nothing to lock');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.getByTestId('home').waitFor();
  expect(await running()).toBe(0);
  await expect(page.locator('.ha-cover')).toHaveCSS('opacity', '0');
});
