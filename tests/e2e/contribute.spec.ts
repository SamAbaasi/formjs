// The buttons for people who want to add something. Only the link targets are checked: nothing is opened.
import { readFileSync } from 'node:fs';
import { test, expect, layoutInvariants } from './helpers';

const REPO = 'https://github.com/SamAbaasi/formjs';
const index = JSON.parse(readFileSync(new URL('../../public/docs/index.json', import.meta.url), 'utf8')).docs as any[];
const next = (kind: string) => Math.max(...index.filter((d) => d.kind === kind).map((d) => d.order)) + 1;

test('issues: "Add an issue" opens the form, also with the words of an empty search @mobile', async ({ page }) => {
  await page.goto('/issues');
  await expect(page.getByTestId('add-issue')).toHaveAttribute('href', `${REPO}/issues/new?template=form-js-problem.yml`);
  const write = new URL((await page.getByTestId('write-issue').getAttribute('href'))!);
  expect(write.origin + write.pathname).toBe(`${REPO}/new/main/content/issue`);
  expect(write.searchParams.get('filename')).toBe(`${next('issue')}-my-problem.md`);
  expect(write.searchParams.get('value')).toContain('status: community-reported');
  await page.getByTestId('issues-search').fill('no such error & more');
  await expect(page.getByTestId('add-issue-search')).toHaveAttribute('href', `${REPO}/issues/new?template=form-js-problem.yml&title=no%20such%20error%20%26%20more`);
  await layoutInvariants(page);
});

test('articles: "Write an article" opens the form @mobile', async ({ page }) => {
  await page.goto('/articles');
  await expect(page.getByTestId('write-article')).toHaveAttribute('href', `${REPO}/issues/new?template=article.yml`);
  const write = new URL((await page.getByTestId('write-article-file').getAttribute('href'))!);
  expect(write.origin + write.pathname).toBe(`${REPO}/new/main/content/article`);
  expect(write.searchParams.get('filename')).toBe(`${next('article')}-my-article.md`);
  await layoutInvariants(page);
});

const first = (kind: string) => index.find((d) => d.kind === kind);
for (const d of [first('issue'), first('article'), first('reference'), first('decision'), first('lesson')]) {
  test(`${d.kind} page: "Improve this page" opens its source file`, async ({ page }) => {
    await page.goto(d.url);
    await expect(page.getByTestId('improve-page')).toHaveAttribute('href', `${REPO}/edit/main/${d.file}`);
    expect(d.file).toMatch(new RegExp(`^content/${d.kind}/.+\\.md$`));
    await expect(page.getByTestId('not-checked')).toHaveCount(0);
  });
}

test('a page that nobody has checked says so, in the list and on the page', async ({ page }) => {
  const id = first('issue').id;
  await page.route('**/docs/index.json', async (route) => {
    const json = await (await route.fetch()).json();
    json.docs.find((d: any) => d.id === id).status = 'community-reported';
    await route.fulfill({ json });
  });
  await page.goto('/issues');
  await expect(page.getByTestId(`issue-${id.replace('issue/', '')}`)).toContainText('Not checked yet');
  await page.goto(first('issue').url);
  await expect(page.getByTestId('not-checked')).toContainText('Nobody has checked this page');
  await expect(page.getByTestId('issue-page').locator('.byline .status')).toHaveText('Community report, not checked yet');
});
