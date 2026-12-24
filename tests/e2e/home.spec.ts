import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './helpers';

/** 59.7 seconds are 1:00 */
const clock = (seconds: number) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

test('home: the drawing and the four tools react, and stay as the reader leaves them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // nothing moves by itself
  await page.goto('/');
  // the drawn form: the rule follows the status
  const status = page.getByTestId('hero-status');
  await expect(page.getByText('The due date is locked.')).toBeAttached();
  await status.click();
  await expect(page.getByText('The due date can be changed.')).toBeAttached();
  await status.press('Enter');
  await expect(page.getByText('The due date is locked.')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Pause the pictures' })).toBeHidden();

  const ask = page.getByTestId('home-ask');
  await ask.getByRole('button', { name: 'Another sentence' }).click();
  await expect(ask).toContainText('Require the phone when priority is high');
  await expect(ask).toContainText('must be filled in');
  await page.getByTestId('home-open-ask').click();
  await expect(page.getByTestId('ask-tab-ask')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('ask-close').click();
  await expect(page.getByTestId('home-open-ask')).toBeFocused();

  const check = page.getByTestId('home-check');
  await check.getByRole('button', { name: 'Give it a new id' }).click();
  await expect(check.getByRole('status')).toContainText('1 thing to fix');
  await check.getByRole('button', { name: 'Take the slashes away' }).click();
  await expect(check.getByRole('status')).toContainText('Nothing left to fix');

  const logic = page.getByTestId('home-logic'), why = page.getByTestId('home-why');
  await expect(why).toHaveText('Locked by a rule');
  await logic.getByLabel('Form').check();
  await expect(why).toHaveText('Locked by the form');
  await logic.getByLabel('Form').uncheck();
  await logic.getByLabel('Rule').uncheck();
  await expect(why).toHaveText('Nothing locks it');

  const issues = page.getByTestId('home-issues'), search = issues.getByRole('searchbox');
  await search.fill('submitted');
  await expect(issues.locator('mark')).toHaveText('submitted');
  await expect(issues.getByRole('link', { name: /missing or undefined/ })).toBeVisible();
  await search.fill('locale');
  await expect(issues).toContainText('Not one of these four.');

  const own = page.getByTestId('home-own');
  await own.getByRole('button', { name: 'Rate 2 of 5' }).click();
  await expect(own).toContainText('rating: 2');
  await expect(own.getByTestId('home-ready')).toHaveText(/^See all \d+, running$/);

  const axe = await new AxeBuilder({ page }).include('[data-testid=home]').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);

  // the search goes on where all issues are
  await search.press('Enter');
  await expect(page).toHaveURL(/\/issues\?q=locale$/);
  await expect(page.getByRole('searchbox', { name: 'Search the issues' })).toHaveValue('locale');
});

test('home: the pictures move on the screen, rest under the pointer, and can be paused @mobile', async ({ page }) => {
  await page.goto('/');
  const logic = page.getByTestId('home-logic'), why = page.getByTestId('home-why');
  await logic.scrollIntoViewIfNeeded();
  await expect(why).toHaveText('Locked by the form', { timeout: 12_000 });
  await page.getByRole('button', { name: 'Pause the pictures' }).click();
  const now = await why.textContent();
  await page.waitForTimeout(2500);
  await expect(why).toHaveText(now!);
  await page.getByRole('button', { name: 'Pause the pictures' }).click();
  await logic.scrollIntoViewIfNeeded(); // a picture off the screen rests too
  await page.mouse.move(2, 2); // and so does one under the pointer
  await expect(why).not.toHaveText(now!, { timeout: 12_000 });
  // the reader's own click ends it
  await logic.getByLabel('Rule').click();
  const mine = await why.textContent();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(2500);
  await expect(why).toHaveText(mine!);
});

test('home: the film of a tool plays in the row of films', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('home-check').getByRole('button', { name: /Watch the film about Check/ }).click();
  const film = page.getByTestId('home-film');
  await expect(film).toHaveClass(/playing/);
  await expect(film.locator('.hv-slide.front video')).toHaveAttribute('src', /find-mistakes\.mp4$/);
  await page.getByTestId('home-own').getByRole('button', { name: /Watch the film about components/ }).click();
  await expect(film.locator('.hv-slide.front video')).toHaveAttribute('src', /your-own-components\.mp4$/);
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
    await expect(film, 'the length on the picture is the real one').toHaveAttribute('data-length', clock(length));
    await film.getByRole('button', { name: /^What Ask does,/ }).click();
    await expect(video).toHaveAttribute('src', /say-the-rule/);
    await film.getByRole('button', { name: /Play the video/ }).click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
    await page.getByTestId('home-film-try').click();
    await expect(page.getByTestId('ask-tab-form')).toHaveAttribute('aria-selected', 'true');
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await page.getByTestId('ask-close').click();
    await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.2; return v.play(); });
    await expect(film.getByRole('button', { name: /Play the video/ })).toBeVisible();
  }
});

test('home: the film about the whole guide is in front, and the row is a ring @mobile', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4')) asked.push(r.url()); });
  await page.goto('/');
  const film = page.getByTestId('home-film');
  const stage = film.locator('.hv-stage');
  const dot = (name: RegExp) => film.getByRole('group', { name: 'Pick a video' }).getByRole('button', { name });
  const front = (name: string) => expect(film.locator('.front video')).toHaveAttribute('src', new RegExp(`${name}\\.mp4$`));
  await stage.scrollIntoViewIfNeeded();
  await front('whole-guide');
  await expect(film.getByRole('heading', { name: 'Everything for your Form.js forms' })).toBeVisible();
  await expect(film.getByRole('link', { name: 'Start a lesson' })).toHaveAttribute('href', /\/learn$/);
  await dot(/^Components,/).click();
  await front('your-own-components');
  await expect(film.getByRole('heading', { name: 'Not another text box' })).toBeVisible();
  await expect(film.getByRole('link', { name: 'See the components' })).toHaveAttribute('href', /\/components\/your-own$/);
  // only the one in front can be reached
  await expect(film.getByRole('button', { name: /Play the video/ })).toHaveCount(1);
  // one can be seen on each side, and the page is not wider because of it
  const behind = film.locator('.hv-slide:not(.front):not(.far)');
  await expect(behind).toHaveCount(2);
  const sides = async () => {
    const box = (await film.locator('.front').boundingBox())!, two = [(await behind.nth(0).boundingBox())!, (await behind.nth(1).boundingBox())!].sort((a, c) => a.x - c.x);
    return two[0].x < box.x - 15 && two[1].x + two[1].width > box.x + box.width + 15;
  };
  await expect.poll(sides).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // the dots
  await dot(/With your own ChatGPT/).click();
  await front('your-own-chatgpt');
  await expect(film.getByRole('heading', { name: 'Say it, and the form does it' })).toBeVisible();
  await expect(film.getByRole('link', { name: 'Connect my ChatGPT' })).toBeVisible();
  await dot(/What Ask does/).click();
  await front('say-the-rule');
  await expect(dot(/What Ask does/)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('home-film-try')).toBeVisible();

  // dragging to the right brings the one before back, and letting go does not press play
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
  // before the first one comes the last one, and after the last one the first one again
  for (const name of ['your-own-components', 'whole-guide', 'find-mistakes', 'first-feel-rule']) { await drag(.3); await front(name); await expect.poll(sides).toBe(true); await page.waitForTimeout(450); }
  for (const name of ['find-mistakes', 'whole-guide']) { await drag(-.3); await front(name); await expect.poll(sides).toBe(true); await page.waitForTimeout(450); }
  await expect(film.locator('video[controls]')).toHaveCount(0);

  // the ones behind, on both sides
  await page.mouse.click(b.x + 6, b.y + b.height / 2);
  await front('find-mistakes');
  await page.waitForTimeout(450);
  for (const name of ['whole-guide', 'your-own-components', 'your-own-chatgpt']) { await page.mouse.click(b.x + b.width - 6, b.y + b.height / 2); await front(name); await page.waitForTimeout(450); }
  expect(asked, 'nothing is fetched before play').toEqual([]);

  // one that plays is ended when the other one is picked
  await film.getByRole('button', { name: /Play the video/ }).click();
  await expect(film.locator('.front video')).toHaveAttribute('controls');
  await dot(/What Ask does/).click();
  await front('say-the-rule');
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
  // one push of the wheel comes in pieces, and still moves by one video
  await film.locator('.hv-stage').evaluate((e) => { for (const deltaX of [30, 60, 60]) e.dispatchEvent(new WheelEvent('wheel', { deltaX, cancelable: true, bubbles: true })); });
  await expect(film.locator('.front video')).toHaveAttribute('src', /your-own-components/);
  await page.waitForTimeout(250);
  await page.mouse.wheel(-90, 0);
  await expect(film.locator('.front video')).toHaveAttribute('src', /whole-guide/);
  const y = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
  await expect(film.locator('.front video')).toHaveAttribute('src', /whole-guide/);
});

test('/docs/chatgpt: the long video waits for a click, and Home leads to it @mobile', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4')) asked.push(r.url()); });
  await page.goto('/');
  await page.getByTestId('home-film').getByRole('button', { name: /^With your own ChatGPT,/ }).click();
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
    await expect(film, 'the length on the picture is the real one').toHaveAttribute('data-length', clock(length));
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
  const status = page.getByTestId('hero-status');
  await status.hover(); // the drawing moves by itself later: it rests under the pointer
  if ((await status.getAttribute('aria-label'))!.includes('Closed')) await status.click();
  await expect(page.locator('.ha-svg')).toContainText('nothing to lock');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.getByTestId('home').waitFor();
  expect(await running()).toBe(0);
  await expect(page.locator('.ha-cover')).toHaveCSS('opacity', '0');
});

for (const [path, name] of [['/logic', 'why-locked'], ['/feel', 'first-feel-rule'], ['/check', 'find-mistakes'], ['/components/your-own', 'your-own-components']]) {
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
      await expect(film, 'the length on the picture is the real one').toHaveAttribute('data-length', clock(length));
      await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.2; return v.play(); });
      await expect(play).toBeVisible();
    }
  });
}
