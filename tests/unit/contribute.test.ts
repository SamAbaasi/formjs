// Adding a page: the skeletons, the links, the messages about mistakes, and the forms on GitHub.
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { AREAS, FORMS, TOPICS, articlePage, editUrl, formUrl, issuePage, newPageUrl, nextNumber, slugify } from '../../src/docs/contribute.mjs';
import { annotation, checkPage, sameNumbers } from '../../scripts/contribute/check-page.mjs';
import { newPage } from '../../scripts/contribute/new-page.mjs';

const REPO = 'https://github.com/SamAbaasi/formjs';
const raw = (glob: Record<string, unknown>) => Object.fromEntries(Object.entries(glob).map(([k, v]) => [k.replace('../../', ''), v as string]));
const forms = raw(import.meta.glob('../../.github/ISSUE_TEMPLATE/*.yml', { eager: true, query: '?raw', import: 'default' }));
const workflows = raw(import.meta.glob('../../.github/workflows/*.yml', { eager: true, query: '?raw', import: 'default' }));
const content = raw(import.meta.glob('../../content/{issue,article}/*.md', { eager: true, query: '?raw', import: 'default' }));

const issue = (change: (text: string) => string = (t) => t) => {
  const page = issuePage({ title: 'Field "x": it breaks', order: 42 });
  return checkPage(`content/issue/${page.file}`, change(page.text));
};

describe('skeletons', () => {
  it.each(['Field "x": it breaks', "Cannot read properties of undefined (reading '__H')", 'a # b: c', '<img src=x onerror=alert(1)>', 'back\\slash\nand a new line'])('a page about %j has a correct header', (title) => {
    for (const [kind, page] of [['issue', issuePage({ title, order: 7 })], ['article', articlePage({ title, order: 7 })]] as const) {
      const checked = checkPage(`content/${kind}/${page.file}`, page.text);
      expect(checked.errors).toEqual([]);
      expect(checked.meta).toMatchObject({ title: title.replace('\n', ' '), order: 7, status: 'community-reported' });
      expect(checked.todos.length).toBeGreaterThan(3);
    }
  });

  it('gives short names and the next number', () => {
    expect(slugify("Cannot read '__H' (Preact)")).toBe('cannot-read-h-preact');
    expect(slugify('Übergröße é')).toBe('ubergro-e-e');
    expect(slugify('word '.repeat(40))).toHaveLength(59);
    expect(slugify('فرم')).toBe('');
    expect(nextNumber([{ file: '01-a.md', text: 'order: 1' }, { file: '09-b.md', text: 'order: 12\n' }])).toBe(13);
    expect(nextNumber([])).toBe(1);
  });

  it('writes the file, and says why when it cannot', async () => {
    const { mkdtempSync, mkdirSync, readFileSync, rmSync } = await import(/* @vite-ignore */ 'node:fs' as string);
    const { tmpdir } = await import(/* @vite-ignore */ 'node:os' as string);
    const root = mkdtempSync(`${tmpdir()}/new-page-`);
    try {
      mkdirSync(`${root}/content/issue`, { recursive: true });
      const file = newPage({ kind: 'issue', title: 'It breaks', root });
      expect(file).toBe(`${root}/content/issue/01-it-breaks.md`);
      expect(checkPage('content/issue/01-it-breaks.md', readFileSync(file, 'utf8')).errors).toEqual([]);
      expect(newPage({ kind: 'issue', title: 'فرم', slug: 'persian form', root })).toMatch(/02-persian-form\.md$/);
      expect(() => newPage({ kind: 'issue', title: 'It breaks!', root })).toThrow('There is already a page with this address: content/issue/01-it-breaks.md');
      expect(() => newPage({ kind: 'issue', title: 'فرم', root })).toThrow('--slug my-page');
      expect(() => newPage({ kind: 'issue', title: ' ', root })).toThrow('Give the page a title');
      expect(() => newPage({ kind: 'lesson', title: 'x', root } as any)).toThrow('issue or article');
    } finally { rmSync(root, { recursive: true }); }
  });
});

describe('messages about mistakes name the file, the field and what is expected', () => {
  const messages = (change: (t: string) => string) => issue(change).errors.map((e) => e.replace('content/issue/42-field-x-it-breaks.md: ', ''));
  it.each<[string, (t: string) => string, string]>([
    ['an area with a typing mistake', (t) => t.replace(/area: .*/, 'area: Rendring'), 'Did you mean "Rendering"?'],
    ['one word of an area', (t) => t.replace(/area: .*/, 'area: Validaton'), 'Did you mean "Validation & data"?'],
    ['an unknown status', (t) => t.replace('community-reported', 'done'), '"status" is "done". Expected one of: verified-against-source'],
    ['a field with a typing mistake', (t) => t.replace('symptom:', 'symtom:'), '"symptom" is missing. Expected: one line: what you see, with the exact error text. You wrote "symtom": is it a typing mistake?'],
    ['an empty field', (t) => t.replace(/summary: .*/, 'summary: ""'), '"summary" is "". Expected: the cause and the fix'],
    ['a number in quotes', (t) => t.replace('order: 42', 'order: "42"'), '"order" is "42". Expected: the number at the start of the file name, without quotes'],
    ['an id that is not the file name', (t) => t.replace(/^id: .*/m, 'id: issue/other'), '"id" is "issue/other", but the file is 42-field-x-it-breaks.md. Expected: issue/field-x-it-breaks'],
    ['an id that leaves the folder', (t) => t.replace(/^id: .*/m, 'id: ../../x'), '"id" is "../../x". Expected: issue/field-x-it-breaks'],
    ['a page in the wrong folder', (t) => t.replace('kind: issue', 'kind: article'), '"kind" is "article", but the file is in content/issue. Expected: issue'],
    ['no sources', (t) => t.replace(/sources:[\s\S]*?related/, 'related'), '"sources" is missing. Expected: a list with at least one source, for example - type: community'],
    ['a source without an address', (t) => t.replace(/ {4}url: .*\n/, ''), 'source 1: a community source needs its "url"'],
    ['a source with a script address', (t) => t.replace(/url: .*/, 'url: "javascript:alert(1)"'), 'source 1: "url" is "javascript:alert(1)". Expected: an address that starts with https://'],
    ['an unknown source type', (t) => t.replace('type: community', 'type: blog'), 'source 1: "type" is "blog". Expected one of: source | article'],
    ['related is no list', (t) => t.replace('related: []', 'related: issue/a'), '"related" is "issue/a". Expected a list'],
    ['a missing section', (t) => t.replace('## The fix', '## Fix'), 'the section "## The fix" is missing'],
    ['a title with a colon and no quotes', (t) => t.replace(/title: .*/, 'title: Error: it breaks'), 'the header cannot be read, line 3 ('],
    ['no header', (t) => t.replace('---\n', ''), 'the header is missing. Expected: the first line is ---'],
    ['an empty header', () => '---\n\n---\n# x', 'the header is empty'],
    ['HTML that runs code', (t) => `${t}\n<img src=x onerror=alert(1)>\n`, 'the HTML "<img src=x onerror=alert(1)>" is not allowed on a page'],
    ['a script in a comment trick', (t) => `${t}\n<!--> <script>alert(1)</script> -->\n`, 'is not allowed on a page'],
    ['a link that runs code', (t) => `${t}\n[x](javascript:alert(1))\n`, 'the link "javascript:alert(1)" is not allowed']
  ])('%s', (_, change, expected) => {
    expect(messages(change).join('\n')).toContain(expected);
  });

  it('accepts files from Windows, code with HTML in it, and simple tags', () => {
    expect(issue((t) => `\uFEFF${t}\nUse \`<script>\`.<br>\n\n\`\`\`html\n<script>1</script>\n\`\`\`\n`.replace(/\n/g, '\r\n')).errors).toEqual([]);
  });

  it('finds what is left of the skeleton, but not in code', () => {
    const { todos } = issue((t) => t.replace(/TODO/g, 'done').replace('// code or schema', '// TODO in code').replace('## How to check', '## How to check\n\nTODO: later'));
    expect(todos).toEqual(['content/issue/42-field-x-it-breaks.md: line 39 still has a TODO from the skeleton. Write the text or delete the line']);
    const page = issuePage({ title: 'x', slug: 'my-problem', order: 42 });
    expect(checkPage(`content/issue/${page.file}`, page.text).todos.at(-1)).toContain('example name');
  });

  it('warns about a number that is used twice', () => {
    const page = (file: string, order: number) => ({ file, meta: { kind: 'issue', order } });
    expect(sameNumbers([page('a.md', 1), page('b.md', 2), page('c.md', 2)])).toEqual(['c.md: "order" 2 is also the number of b.md. The next free number is 3']);
  });

  it('writes a line that GitHub shows beside the file, and keeps commands out of it', () => {
    expect(annotation('error', 'content/issue/42-x.md: the header cannot be read, line 3 (100%)')).toBe('::error file=content/issue/42-x.md,line=3::the header cannot be read, line 3 (100%25)');
    expect(annotation('warning', 'a\n::set-env::b')).toBe('::warning::a%0A::set-env::b');
  });

  it('every page of the guide passes', () => {
    for (const [file, text] of Object.entries(content)) {
      const { errors, todos } = checkPage(file, text);
      expect([...errors, ...todos]).toEqual([]);
    }
  });
});

describe('links to GitHub', () => {
  it('open the form, the editor and the new file', () => {
    expect(formUrl('problem', { title: 'a & b' })).toBe(`${REPO}/issues/new?template=form-js-problem.yml&title=a%20%26%20b`);
    expect(editUrl('content/issue/01-a.md')).toBe(`${REPO}/edit/main/content/issue/01-a.md`);
    const page = issuePage({ title: 'x', order: 3 });
    const url = new URL(newPageUrl('issue', page));
    expect([url.pathname, url.searchParams.get('filename'), url.searchParams.get('value')]).toEqual(['/SamAbaasi/formjs/new/main/content/issue', '03-x.md', page.text]);
    expect(url.href.length).toBeLessThan(6000);
  });
});

describe('the files for GitHub', () => {
  const fields = (f: any) => f.body.filter((b: any) => b.type !== 'markdown');
  it('every link of the site has its form', () => {
    for (const name of Object.values(FORMS)) expect(Object.keys(forms)).toContain(`.github/ISSUE_TEMPLATE/${name}`);
  });
  it.each(Object.values(FORMS))('%s is a form that GitHub accepts', (name) => {
    const form = YAML.parse(forms[`.github/ISSUE_TEMPLATE/${name}`]);
    expect([typeof form.name, typeof form.description]).toEqual(['string', 'string']);
    const ids = fields(form).map((b: any) => b.id);
    const labels = fields(form).map((b: any) => b.attributes.label);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(labels).size).toBe(labels.length);
    for (const b of form.body) {
      expect(['markdown', 'textarea', 'input', 'dropdown', 'checkboxes']).toContain(b.type);
      if (b.type === 'markdown') expect(b.attributes.value).toBeTruthy();
      else expect([b.id, b.attributes.label]).toEqual([expect.stringMatching(/^[a-z]+$/), expect.any(String)]);
      if (b.type === 'dropdown' || b.type === 'checkboxes') expect(b.attributes.options.length).toBeGreaterThan(0);
    }
  });
  it('the workflows can be read, and no pull request of a stranger gets rights', () => {
    for (const [file, text] of Object.entries(workflows)) {
      const flow = YAML.parse(text);
      expect(flow.jobs, file).toBeTruthy();
      expect(Object.keys(flow.on), file).not.toContain('pull_request_target');
      expect(flow.permissions, file).toBeTruthy();
    }
    expect(YAML.parse(workflows['.github/workflows/ci.yml']).permissions).toEqual({ contents: 'read' });
    expect(YAML.parse(workflows['.github/workflows/find-issues.yml']).permissions).toEqual({ contents: 'read', issues: 'write' });
  });
  it('the site and the check know the same areas and topics', () => {
    const used = (k: string, dir: string) => new Set(Object.entries(content).filter(([f]) => f.startsWith(`content/${dir}/`)).map(([, t]) => YAML.parse(t.split('---')[1])[k]));
    expect(AREAS).toEqual(expect.arrayContaining([...used('area', 'issue')]));
    expect(TOPICS).toEqual(expect.arrayContaining([...used('topic', 'article')]));
  });
});
