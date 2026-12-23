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
  const video = film.locator('.front video');
  await film.scrollIntoViewIfNeeded();
  await expect(film.getByRole('button', { name: /Play the video/ })).toBeVisible();
  await expect(film.locator('video[controls]')).toHaveCount(0);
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

test('home: the video about your own ChatGPT is in front, the other one behind it @mobile', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4')) asked.push(r.url()); });
  await page.goto('/');
  const film = page.getByTestId('home-film');
  const stage = film.locator('.hv-stage');
  const dot = (name: RegExp) => film.getByRole('group', { name: 'Pick a video' }).getByRole('button', { name });
  const front = (name: string) => expect(film.locator('.front video')).toHaveAttribute('src', new RegExp(`${name}\\.mp4$`));
  await stage.scrollIntoViewIfNeeded();
  await front('your-own-chatgpt');
  await expect(film.getByRole('heading', { name: 'Say it, and the form does it' })).toBeVisible();
  await expect(film.getByRole('link', { name: 'Connect my ChatGPT' })).toBeVisible();
  // only the one in front can be reached
  await expect(film.getByRole('button', { name: /Play the video/ })).toHaveCount(1);
  // the other one can be seen, and the page is not wider because of it
  const [back, box] = [await film.locator('.hv-slide:not(.front):not(.far)').boundingBox(), await film.locator('.front').boundingBox()];
  expect(back!.x + back!.width).toBeGreaterThan(box!.x + box!.width + 15);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // the dots
  await dot(/What Ask does/).click();
  await front('say-the-rule');
  await expect(dot(/What Ask does/)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('home-film-try')).toBeVisible();

  // dragging to the right brings the first one back, and letting go does not press play
  const b = (await stage.boundingBox())!;
  const drag = async (by: number) => { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + by * b.width, b.y + b.height / 2, { steps: 6 }); await page.mouse.up(); };
  await page.waitForTimeout(450);
  await drag(.04);
  await front('say-the-rule');
  await drag(.3);
  await front('your-own-chatgpt');
  // let go outside: nothing follows the mouse afterwards
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - .05 * b.width, b.y + b.height + 60, { steps: 6 });
  await page.mouse.up();
  await page.mouse.move(b.x + b.width / 2 - .3 * b.width, b.y + b.height / 2, { steps: 6 });
  await expect(stage).not.toHaveClass(/dragged/);
  await front('your-own-chatgpt');
  // there is nothing before the first one
  await drag(.3);
  await front('your-own-chatgpt');
  await expect(film.locator('video[controls]')).toHaveCount(0);

  // the one behind
  await page.mouse.click(b.x + b.width - 6, b.y + b.height / 2);
  await front('say-the-rule');
  expect(asked, 'nothing is fetched before play').toEqual([]);

  // one that plays is ended when the other one is picked
  await film.getByRole('button', { name: /Play the video/ }).click();
  await expect(film.locator('.front video')).toHaveAttribute('controls');
  await dot(/With your own ChatGPT/).click();
  await front('your-own-chatgpt');
  await expect(film.locator('video[controls]')).toHaveCount(0);
  expect(await film.locator('video').evaluateAll((v) => v.every((x) => (x as HTMLVideoElement).paused))).toBe(true);

  // the short ones: each with its own words, and a button to its page
  for (const [name, title, button, src] of [['Logic', 'Why is this field locked?', 'Open Logic', 'why-locked'], ['FEEL', 'Your first FEEL rule', 'Open FEEL', 'first-feel-rule'], ['Check', 'Find what is wrong with your form', 'Check a form', 'find-mistakes']]) {
    await dot(new RegExp(`^${name},`)).click();
    await front(src);
    await expect(film.getByRole('heading', { name: title })).toBeVisible();
    await expect(film.getByRole('link', { name: button })).toHaveAttribute('href', new RegExp(`/${name.toLowerCase()}$`));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('home: scrolling sideways picks a video, scrolling down moves the page', async ({ page }) => {
  await page.goto('/');
  const film = page.getByTestId('home-film');
  await film.locator('.hv-stage').scrollIntoViewIfNeeded();
  await film.locator('.front').hover();
  await page.mouse.wheel(60, 0);
  await page.mouse.wheel(60, 0);
  await expect(film.locator('.front video')).toHaveAttribute('src', /say-the-rule/);
  await page.waitForTimeout(250);
  await page.mouse.wheel(-90, 0);
  await expect(film.locator('.front video')).toHaveAttribute('src', /your-own-chatgpt/);
  const y = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
  await expect(film.locator('.front video')).toHaveAttribute('src', /your-own-chatgpt/);
});

test('/docs/chatgpt: the long video waits for a click, and Home leads to it @mobile', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4')) asked.push(r.url()); });
  await page.goto('/');
  await page.getByTestId('home-film').getByRole('link', { name: 'Connect my ChatGPT' }).click();
  await expect(page).toHaveURL(/\/docs\/chatgpt$/);
  const film = page.getByTestId('doc-film');
  const video = film.locator('video');
  await expect(film.getByRole('button', { name: /Play the video/ })).toBeVisible();
  expect(asked.filter((x) => x.includes('your-own-chatgpt')), 'nothing is fetched before play').toEqual([]);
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

for (const [path, name] of [['/logic', 'why-locked'], ['/feel', 'first-feel-rule'], ['/check', 'find-mistakes']]) {
  test(`${path}: its short video waits for a click, grows, and gives the title back @mobile`, async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('.mp4')) asked.push(r.url()); });
    await page.goto(path);
    const film = page.getByTestId('page-film');
    const video = film.locator('video');
    const play = film.getByRole('button', { name: /Play the video/ });
    await expect(play).toBeVisible();
    await expect(film.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(video).toHaveAttribute('src', new RegExp(`${name}\\.mp4$`));
    expect((await page.request.get((await video.getAttribute('poster'))!)).ok()).toBe(true);
    const small = (await video.boundingBox())!.width;
    expect(asked, 'nothing is fetched before play').toEqual([]);
    await play.click();
    await expect(video).toHaveAttribute('controls');
    await expect(video).toBeFocused();
    await expect(video).toBeInViewport({ ratio: 0.9 });
    expect((await video.boundingBox())!.width).toBeGreaterThan(small);
    await expect.poll(() => asked.length).toBeGreaterThan(0);
    if (await video.evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640020, mp4a.40.2"') !== '')) {
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
      const length = await video.evaluate((v: HTMLVideoElement) => v.duration);
      await expect(film, 'the length on the picture is the real one').toHaveAttribute('data-length', `${Math.floor(length / 60)}:${String(Math.round(length % 60)).padStart(2, '0')}`);
      await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.2; return v.play(); });
      await expect(play).toBeVisible();
    }
  });
}
