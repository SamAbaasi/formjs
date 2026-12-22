// The reading pages: the article series, the article reader, the reference and the book on /learn.
// Each test clicks what a reader clicks and checks that nothing else on the page moved.
import { test, expect, layoutInvariants } from './helpers';

test('articles: topic filter and search narrow the cards; clearing shows all @mobile', async ({ page }) => {
  await page.goto('/articles');
  const cards = page.locator('.article-card');
  await expect(cards).toHaveCount(23);
  await page.getByTestId('topic-properties-panel').click();
  await expect(page.getByTestId('topic-properties-panel')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(8);
  await expect(page.getByTestId('article-card-7')).toBeVisible();
  await page.getByTestId('articles-search').fill('toggle');
  await expect(cards).toHaveCount(1);
  await page.getByTestId('articles-search').fill('nothing-matches-this');
  await expect(page.getByTestId('articles-empty')).toBeVisible();
  await page.getByTestId('articles-empty').getByRole('button', { name: 'Show all' }).click();
  await expect(cards).toHaveCount(23);
  await expect(page.getByTestId('topic-all')).toHaveAttribute('aria-pressed', 'true');
  await layoutInvariants(page);
});

test('article reader: header, corrections box, table of contents, prev/next', async ({ page }) => {
  await page.goto('/articles');
  await page.getByTestId('article-card-7').click();
  await expect(page.getByTestId('article-page')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Toggle-or-FEEL');
  // the title is shown once (the Markdown "# Title" is dropped)
  await expect(page.locator('.prose h1')).toHaveCount(0);
  const box = page.locator('details.callout.corrections');
  await expect(box).toHaveAttribute('open', '');
  await expect(box.locator('.count')).toHaveText('4');
  await box.locator('summary').click();
  await expect(box).not.toHaveAttribute('open', '');
  // "On this page": clicking a heading scrolls to it and marks it
  const toc = page.getByTestId('article-toc');
  const link = toc.getByRole('link', { name: 'The Tradeoffs' });
  await link.click();
  await expect(page.locator('#the-tradeoffs')).toBeInViewport();
  await expect(link).toHaveAttribute('aria-current', 'location');
  expect(page.url()).toContain('#the-tradeoffs');
  // lessons built on it, and the series order
  await expect(page.getByTestId('article-lessons')).toContainText('Lesson 32');
  await page.getByTestId('article-next').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Five Evaluators');
  await page.getByTestId('article-prev').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Toggle-or-FEEL');
  await layoutInvariants(page);
});

test('article reader: code blocks have a Copy button; Copy as Markdown copies the file', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/articles/07-toggle-or-feel');
  const first = page.locator('.codeblock').first();
  await first.scrollIntoViewIfNeeded();
  await first.getByRole('button', { name: 'Copy' }).click();
  await expect(first.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect((await page.evaluate(() => navigator.clipboard.readText())).length).toBeGreaterThan(20);
  await page.getByTestId('copy-markdown').click();
  await expect(page.getByTestId('copy-markdown')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('id: article/07-toggle-or-feel');
});

test('article reader: reaching the end marks it read, and the series page remembers', async ({ page }) => {
  await page.goto('/articles/09-react-inside-preact');
  await expect(page.locator('.prose h2').first()).toBeVisible();
  await page.getByTestId('article-end').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('article-end')).toContainText('You have read this article');
  await page.goto('/articles');
  await expect(page.getByTestId('article-card-9')).toContainText('Read');
  await expect(page.getByTestId('series-continue')).toBeVisible();
});

test('old article links (/docs/article/…) still open the reader; a trailing slash is dropped', async ({ page }) => {
  await page.goto('/docs/article/07-toggle-or-feel');
  await expect(page.getByTestId('article-page')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Articles' })).toHaveAttribute('aria-current', 'page');
  await page.goto('/learn/fx/');
  await expect(page.getByTestId('learn-track')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/learn/fx');
});

test('reference: search finds docs of every kind; a result opens it', async ({ page }) => {
  await page.goto('/docs');
  await page.getByTestId('docs-search').fill('requiredExpression');
  const results = page.getByTestId('docs-results');
  await expect(results.locator('.kind').first()).toBeVisible();
  await results.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/docs');
  await page.getByTestId('docs-search').fill('zzzz-no-such-thing');
  await expect(page.getByTestId('docs-results')).toContainText('Nothing found');
});

test('reference: the sidebar filters, marks the current page and navigates', async ({ page }) => {
  await page.goto('/docs/reference/feel-context');
  const side = page.getByTestId('ref-sidebar');
  await expect(side.locator('.side-desktop a[aria-current="page"]')).toHaveText(/FEEL context/);
  await page.getByTestId('ref-filter-desktop').fill('hide');
  await expect(side.locator('.side-desktop a', { hasText: 'Hide evaluator' })).toBeVisible();
  await expect(side.locator('.side-desktop a', { hasText: 'Binding evaluator' })).toHaveCount(0);
  await side.locator('.side-desktop a', { hasText: 'Hide evaluator' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Hide/);
  await expect(page.getByTestId('doc-sources')).toBeVisible();
  await expect(page.getByTestId('doc-toc').locator('li').first()).toBeVisible();
});

test('reference on a phone: the sidebar folds into "Browse the reference" @mobile', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout');
  await page.goto('/docs/reference/feel-context');
  await expect(page.locator('.side-desktop')).toBeHidden();
  await page.getByText('Browse the reference').click();
  await page.locator('.side-mobile a', { hasText: 'FieldLock' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('FieldLock');
  await page.getByText('On this page').first().click();
  await expect(page.getByTestId('doc-toc-inline').locator('a').first()).toBeVisible();
  await layoutInvariants(page);
});

test('learn: the book lists every part; ready lessons and article chips open @mobile', async ({ page }) => {
  await page.goto('/learn');
  const toc = page.getByTestId('book-toc');
  await expect(toc.locator('.book-part')).toHaveCount(10);
  // every lesson is ready: only the part with the next lesson (part 1 for a new reader) is open
  await expect(page.getByTestId('book-part-1')).toHaveAttribute('open', '');
  await expect(page.getByTestId('book-part-5')).not.toHaveAttribute('open', '');
  await page.getByTestId('book-part-5').locator('summary').click();
  await expect(page.getByTestId('book-part-5').locator('li').first()).toBeVisible();
  await page.getByTestId('book-part-5').getByRole('link', { name: 'A7' }).first().click();
  await expect(page.getByTestId('article-page')).toBeVisible();
  await page.goBack();
  const part5 = page.getByTestId('book-part-5');
  if ((await part5.getAttribute('open')) === null) await part5.locator('summary').click();
  await part5.getByRole('link', { name: 'Required: from static to fx' }).click();
  await expect(page.getByTestId('lesson-steps')).toBeVisible();
  await page.goto('/learn');
  await expect(page.getByTestId('tracks-coming')).toHaveCount(0); // every track has its lessons
  await expect(page.getByTestId('track-evaluator')).toContainText('Build an evaluator');
  await layoutInvariants(page);
});

test('code blocks: colours, long blocks fold, the light/dark switch is kept @mobile', async ({ page }) => {
  await page.goto('/articles/07-toggle-or-feel');
  const block = page.locator('figure.codeblock.foldable').first();
  await block.scrollIntoViewIfNeeded();
  await expect(block.locator('.lang')).toHaveText('JavaScript');
  await expect(block.locator('.hljs-keyword').first()).toBeVisible();
  const more = block.locator('[data-code-more]');
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  const folded = (await block.boundingBox())!.height;
  await more.click();
  await expect(more).toHaveText('Show less');
  expect((await block.boundingBox())!.height).toBeGreaterThan(folded + 100);
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  // dark by default; one click switches every block to light, and the choice is kept
  expect(await page.evaluate(() => document.documentElement.dataset.codeTheme)).toBe('night');
  await block.locator('[data-code-theme-toggle]').click();
  expect(await page.evaluate(() => document.documentElement.dataset.codeTheme)).toBe('paper');
  await expect(page.locator('figure.codeblock').last()).toHaveCSS('background-color', 'rgb(255, 253, 249)');
  await page.goto('/book/36-binding-computed-values');
  expect(await page.evaluate(() => document.documentElement.dataset.codeTheme)).toBe('paper');
  await expect(page.locator('figure.codeblock[data-lang="feel"] .lang')).toHaveText('FEEL');
  await expect(page.locator('figure.codeblock[data-lang="feel"] .hljs-built_in').first()).toBeVisible();
  await layoutInvariants(page);
});

test('a lesson opened directly hides the "#" of its headings until hover', async ({ page }) => {
  await page.goto('/book/11-give-it-its-own-properties-group');
  const heading = page.getByTestId('lesson-body').locator('h2').first();
  const mark = heading.locator('.anchor');
  await expect(heading).toBeVisible({ timeout: 20_000 });
  await expect(mark).toHaveCSS('opacity', '0');
  await heading.hover();
  await expect(mark).toHaveCSS('opacity', '1');
});
