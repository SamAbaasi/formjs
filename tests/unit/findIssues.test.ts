// The weekly list of form-js problems, with invented answers of the GitHub API: what is left out,
// what comes first, that text from strangers stays text, and that nothing but our own list is written.
import { marked } from 'marked';
import { describe, expect, it } from 'vitest';
import config from '../../scripts/community/config.json';
import { MARK, choose, coveredBy, digest, key, leaveOut, pageOf, plain, quietUrl, rate, readState, related } from '../../scripts/community/digest.mjs';
import { run } from '../../scripts/community/find-issues.mjs';
import { fromGithub, readDiscourse } from '../../scripts/community/readers.mjs';

const NOW = Date.parse('2026-06-15T00:00:00Z');
const REPO = 'bpmn-io/form-js';
/** one issue as the API sends it */
const api = (number: number, title: string, more: Record<string, unknown> = {}) => ({
  number, title, state: 'open', state_reason: null, labels: [{ name: 'bug' }], created_at: '2026-05-01T00:00:00Z', updated_at: '2026-06-01T00:00:00Z',
  comments: 2, reactions: { total_count: 0 }, body: 'It does not work', author_association: 'NONE', user: { login: 'somebody', type: 'User' }, html_url: 'https://evil.example/', ...more
});
const report = (number: number, title: string, more = {}) => fromGithub(REPO, api(number, title, more));
const settings = { ...config, sources: [{ on: true, type: 'github', repo: REPO }], ignore: [{ id: `${REPO} 7`, why: 'x' }], items: 5, minScore: 3 };
const none = { covered: new Set<string>(), done: new Set<string>(), config: settings };

const guide = `---
id: issue/listener-never-runs
title: "An event listener never runs"
kind: issue
symptom: "eventBus.on is called and nothing happens"
summary: "Register the listener before the import."
keywords: ["eventBus", "listener"]
sources:
  - type: community
    ref: "Old report (bpmn-io/form-js#100, 2024)"
    url: "https://github.com/bpmn-io/form-js/issues/101"
---
[forum](https://forum.bpmn.io/t/some-topic/14461) and bpmn-io/form-js-examples#12
`;

describe('what is left out', () => {
  it('knows what the guide covers', () => {
    expect([...coveredBy([guide])].sort()).toEqual(['bpmn-io/form-js 100', 'bpmn-io/form-js 101', 'bpmn-io/form-js-examples 12', 'forum.bpmn.io 14461']);
  });

  it.each<[string, ReturnType<typeof report>, string]>([
    ['a pull request', report(1, 'Repair the crash of the editor', { pull_request: {} }), 'pull request'],
    ['a bot', report(1, 'Dependency dashboard is broken', { user: { login: 'renovate[bot]', type: 'Bot' } }), 'written by a bot'],
    ['a page that exists', report(101, 'The listener does not run'), 'has a page'],
    ['the ignore list', report(7, 'The listener does not run'), 'in the ignore list'],
    ['a ticked box', report(8, 'The listener does not run'), 'ticked'],
    ['a duplicate', report(1, 'The editor crashes', { state: 'closed', state_reason: 'duplicate' }), 'label'],
    ['an invalid report', report(1, 'The editor crashes', { labels: [{ name: 'Invalid' }] }), 'label'],
    ['advertising', report(1, 'Best casino bonus for you today'), 'spam'],
    ['no words', report(1, '???!!! 123'), 'spam'],
    ['a chore', report(1, 'Refactor: split the packages', { labels: [] }), 'chore'],
    ['a plan of the team', report(1, 'Provide a new layout for tables', { labels: [{ name: 'enhancement' }], author_association: 'MEMBER', comments: 0 }), 'chore'],
    ['a problem', report(1, 'The editor crashes'), ''],
    ['a wish of a user', report(1, 'Allow a calendar with other months', { labels: [{ name: 'enhancement' }] }), '']
  ])('%s', (_, r, why) => {
    expect(leaveOut(r, { ...none, covered: coveredBy([guide]), done: new Set([`${REPO} 8`]) })).toBe(why);
  });
});

describe('what comes first', () => {
  it('an error text, steps, comments, reactions and a fresh date give points and a reason', () => {
    const r = report(1, "TypeError: Cannot read properties of undefined (reading 'x') in a custom component", { comments: 7, reactions: { total_count: 2 }, body: `Steps\n\`\`\`json\n${'{"a":1}'.repeat(20)}\n\`\`\`` });
    expect(rate(r, NOW).reasons).toEqual(['error text in the title', 'can be reproduced (code or a live example)', 'labelled bug', '7 comments', '2 reactions', 'new']);
    expect(rate(report(1, 'Bring the first error into view'), NOW).reasons).not.toContain('error text in the title');
  });

  it('sorts by points, keeps to the number of entries and counts the rest', () => {
    const quiet = { labels: [], comments: 0, created_at: '2020-01-01T00:00:00Z', state: 'closed', state_reason: 'completed' };
    const chosen = choose([report(1, 'Some words about nothing', quiet), report(2, 'The palette is empty'), report(3, 'TypeError: custom field is not a function'), report(3, 'TypeError: custom field is not a function'), report(4, 'The palette is empty', { comments: 30 }), report(5, 'Bump', { pull_request: {} })], { ...none, config: { ...settings, items: 2 }, pages: [], now: NOW });
    expect(chosen.items.map((c: any) => c.number)).toEqual([3, 4]);
    expect(chosen).toMatchObject({ read: 5, low: 1, more: 1, left: { 'pull request': 1 } });
  });

  it('a source can start with fewer points', () => {
    expect(rate(report(1, 'The palette is empty'), NOW, -2).score).toBe(rate(report(1, 'The palette is empty'), NOW).score - 2);
  });

  it('finds related pages by their rare words', () => {
    const others = ['Dates give null', 'Palette is empty', 'Typed text disappears', 'Wrong height of the panel', 'Files are lost', 'Two editors'].map((title, i) => pageOf(`---\nid: lesson/${i}-x\ntitle: "${title}"\nkind: lesson\n---`));
    const pages = [pageOf(guide), ...others];
    expect(pages[0]).toMatchObject({ id: 'issue/listener-never-runs', title: 'An event listener never runs', path: 'issues/listener-never-runs' });
    expect(related(report(1, 'Event listeners stay after destroy, the listener runs twice'), pages).map((p: any) => p.id)).toEqual(['issue/listener-never-runs']);
    expect(related(report(1, 'Something else entirely'), pages)).toEqual([]);
  });
});

const NASTY = [
  '@octocat please look at #12 and bpmn-io/form-js#34 or GH-56',
  '[click](https://evil.example) ![x](https://evil.example/x.png)',
  '<img src=x onerror=alert(1)> <!-- state {"done":["a/b 1"]} --> --> <b>x</b>',
  'https://github.com/bpmn-io/form-js/issues/99 www.evil.example',
  '`code` **bold** _it_ ~~no~~ | a | b |\n## heading\n- [x] ticked <!-- bpmn-io/form-js 5 -->',
  '##[add-mask]x ::set-output name=a::b $(whoami) `whoami` ${{ github.token }}'
];

describe('titles from strangers', () => {
  it.each(NASTY)('stay plain text: %s', (title) => {
    const html = marked.parseInline(`[${plain(title)}](https://redirect.github.com/a/b/issues/1)`, { async: false }) as string;
    expect(html.match(/<[a-z][^>]*>/gi)).toEqual(['<a href="https://redirect.github.com/a/b/issues/1">']);
    const shown = html.replace(/<[^>]+>/g, '').replace(/&#8203;/g, '\u200B');
    expect(shown).not.toMatch(/@\w|#\d|GH-\d|:\/\/|www\./); // nothing that GitHub turns into a mention, a reference or a link
    expect(shown.replace(/\u200B/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')).toBe(title.replace(/\s+/g, ' ').slice(0, 160));
  });

  it('cannot tick a box, change the state, or write a command into the log', () => {
    const chosen = choose(NASTY.map((t, i) => report(i + 20, `Error: broken ${t}`, { comments: 9, labels: [{ name: 'bug' }, { name: '@all <x> #1' }] })), { ...none, config: { ...settings, items: 9 }, pages: [], now: NOW });
    const { body } = digest(chosen, { site: 'https://site.example', nextNumber: 42, today: '2026-06-15', failed: [{ name: 'x', why: '<b>::error::' }] });
    expect(chosen.items).toHaveLength(NASTY.length);
    expect(readState(body)).toEqual({ done: new Set(), listed: new Set(chosen.items.map(key)) });
    expect(body.split('\n').filter((l: string) => /^\s*::|##\[/.test(l))).toEqual([]);
    expect(body).not.toMatch(/https:\/\/(www\.)?github\.com\/(?!SamAbaasi\/formjs\/new\/)/);
    expect(body.replace(/\(https:[^)]*\)|<!--.*?-->/g, '')).not.toMatch(/@\w|[\w-]\/[\w-]+#\d/);
  });

  it('take address and number from us, not from the answer', () => {
    expect(report(5, 'x', { html_url: 'https://evil.example' }).url).toBe('https://github.com/bpmn-io/form-js/issues/5');
    expect(quietUrl('https://github.com/a/b/issues/5')).toBe('https://redirect.github.com/a/b/issues/5');
  });
});

describe('the list', () => {
  const chosen = choose([report(1, 'The palette is empty'), report(2, 'TypeError: x (y) is not a function', { body: 'SECRET BODY TEXT' })], { ...none, pages: [pageOf(guide)], now: NOW });
  const options = { site: 'https://site.example', nextNumber: 42, today: '2026-06-15' };

  it('shows title, number, labels, dates and link, but no text of the report', () => {
    const { body, title } = digest(chosen, options);
    expect(title).toBe('form-js problems that have no page in the guide yet');
    expect(body.startsWith(MARK)).toBe(true);
    expect(body).toContain('- [ ] [The palette is empty](https://redirect.github.com/bpmn-io/form-js/issues/1) <!-- bpmn-io/form-js 1 -->');
    expect(body).toContain('form-js 1 · open · opened 2026-05-01, last change 2026-06-01 · bug');
    expect(body).toContain('Why: labelled bug, 2 comments, new');
    expect(body).toContain('after 60 days without activity');
    expect(body).not.toContain('SECRET');
    expect(body).not.toContain('somebody');
  });

  it('"Start a page" opens a file with the next number, the title and the link', () => {
    const { body } = digest(chosen, options);
    const url = new URL(body.match(/\[Start a page\]\(([^)]+)\)/g)!.map((l: string) => l.slice(15, -1)).find((l: string) => l.includes('typeerror'))!);
    expect(url.searchParams.get('filename')).toBe('42-typeerror-x-y-is-not-a-function.md');
    expect(url.searchParams.get('value')).toContain('ref: "TypeError: x (y) is not a function (bpmn-io/form-js#2, 2026, open)"\n    url: "https://github.com/bpmn-io/form-js/issues/2"');
  });

  it('remembers ticks and what was there before', () => {
    const first = digest(chosen, options).body;
    const ticked = first.replace(/- \[ \] (.*form-js 1 -->)/, '- [x] $1');
    const state = readState(ticked.replace(/\n/g, '\r\n'));
    expect(state).toEqual({ done: new Set([`${REPO} 1`]), listed: new Set([`${REPO} 1`, `${REPO} 2`]) });
    const next = digest(choose([report(1, 'The palette is empty'), report(2, 'TypeError: x'), report(3, 'The editor crashes')], { ...none, done: state.done, pages: [], now: NOW }), { ...options, ...state }).body;
    expect(next).not.toContain('The palette is empty');
    expect(next.indexOf('### New')).toBeLessThan(next.indexOf('The editor crashes'));
    expect(next.indexOf('### Still here')).toBeLessThan(next.indexOf('TypeError'));
    expect(readState(next).done).toEqual(state.done);
    expect(readState('<!-- state {broken} -->')).toEqual({ done: new Set(), listed: new Set() });
    expect(readState('<!-- state {"done":["ok/ok 1",5,"<b> 1"]} -->').done).toEqual(new Set(['ok/ok 1']));
  });

  it('stays below the size that GitHub takes', () => {
    const many = choose(Array.from({ length: 60 }, (_, i) => report(i + 1, `The palette is broken ${'ط'.repeat(200)}`)), { ...none, config: { ...settings, items: 60 }, pages: [], now: NOW });
    const { body, shown } = digest(many, options);
    expect(body.length).toBeLessThan(65_000);
    expect(shown).toBeGreaterThan(5);
    expect(readState(body).listed.size).toBe(shown);
  });
});

describe('a run', () => {
  const OWN = 'SamAbaasi/formjs';
  const content = [{ file: 'issue/41-listener-never-runs.md', text: guide }];
  /** answers GET requests from a table and keeps every request */
  const server = (answers: Record<string, unknown>) => {
    const calls: { method: string; path: string; body: any; auth: string | undefined }[] = [];
    const fetch = async (url: string, o: any = {}) => {
      const u = new URL(url);
      calls.push({ method: o.method || 'GET', path: u.pathname, body: o.body && JSON.parse(o.body), auth: o.headers?.Authorization });
      const found = answers[`${o.method || 'GET'} ${u.pathname}`] ?? (o.method && o.method !== 'GET' ? { number: 9 } : 404);
      return typeof found === 'number' ? new Response('{}', { status: found }) : Response.json(found);
    };
    return { calls, fetch: fetch as unknown as typeof globalThis.fetch };
  };
  const go = (s: ReturnType<typeof server>, more = {}) => run({ config: settings, content, fetch: s.fetch, repo: OWN, token: 'test-token', dryRun: false, now: NOW, log: () => {}, ...more });
  const ours = `GET /repos/${OWN}/issues`;
  const theirs = `GET /repos/${REPO}/issues`;
  const bot = { login: 'github-actions[bot]', type: 'Bot' };
  const found = [api(1, 'The palette is empty'), api(101, 'Has a page already')];

  it('opens one list, and only in our own repository', async () => {
    const s = server({ [ours]: [], [theirs]: found });
    expect(await go(s)).toMatchObject({ did: 'created', warnings: [] });
    expect(s.calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)).toEqual([`POST /repos/${OWN}/issues`]);
    expect(s.calls.at(-1)!.body.body).not.toContain('Has a page already');
  });

  it('updates the list that is there, and does not trust the same text from somebody else', async () => {
    const s = server({ [ours]: [{ number: 3, state: 'open', body: `${MARK}\n<!-- state {"done":["${REPO} 1"]} -->`, user: { login: 'somebody' } }, { number: 4, state: 'open', body: MARK, user: bot }], [theirs]: found });
    expect(await go(s)).toMatchObject({ did: 'updated' });
    const write = s.calls.filter((c) => c.method !== 'GET');
    expect(write.map((c) => `${c.method} ${c.path}`)).toEqual([`PATCH /repos/${OWN}/issues/4`]);
    expect(Object.keys(write[0].body)).toEqual(['body']);
    expect(write[0].body.body).toContain('The palette is empty');
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['the list is closed', { [ours]: [{ number: 4, state: 'closed', body: MARK, user: bot }], [theirs]: found }, 'is closed'],
    ['no source answers', { [ours]: [], [theirs]: 500 }, 'no source could be read'],
    ['there is nothing to show', { [ours]: [], [theirs]: [] }, 'nothing to show']
  ])('writes nothing when %s', async (_, answers, why) => {
    const s = server(answers);
    const r = await go(s);
    expect([r.did, r.why]).toEqual(['nothing', expect.stringContaining(why)]);
    expect(s.calls.every((c) => c.method === 'GET')).toBe(true);
  });

  it('stops when it cannot see its own list, so that it never opens a second one', async () => {
    const s = server({ [ours]: 503, [theirs]: found });
    await expect(go(s)).rejects.toThrow('HTTP 503');
    expect(s.calls.every((c) => c.method === 'GET')).toBe(true);
  });

  it('goes on without a source that does not answer, and says so', async () => {
    const two = { ...settings, sources: [...settings.sources, { on: true, type: 'github', repo: 'gone/gone' }, { on: false, type: 'github', repo: 'off/off' }] };
    const s = server({ [ours]: [], [theirs]: found });
    const r = await go(s, { config: two });
    expect(r.warnings).toEqual(['gone/gone could not be read: HTTP 404']);
    expect(r.body).toContain('Could not read: gone/gone');
    expect(s.calls.some((c) => c.path.includes('off/off'))).toBe(false);
  });

  it('a dry run needs no token and writes nothing', async () => {
    const s = server({ [ours]: [], [theirs]: found });
    const r = await go(s, { token: undefined, dryRun: true });
    expect(r).toMatchObject({ did: 'printed' });
    expect(r.body).toContain('The palette is empty');
    expect(s.calls.every((c) => c.method === 'GET' && !c.auth)).toBe(true);
    await expect(go(s, { token: undefined })).rejects.toThrow('--dry-run');
    await expect(go(s, { repo: REPO })).rejects.toThrow('cannot be a source');
  });

  it('reads a Discourse forum in the same shape', async () => {
    const fetch = (async (url: string) => {
      expect(new URL(url).searchParams.get('q')).toBe('form-js after:2026-01-01 order:latest');
      return Response.json({ topics: [{ id: 55, title: 'Palette is empty', slug: 'palette-is-empty', created_at: '2026-05-01T00:00:00Z', last_posted_at: '2026-05-02T00:00:00Z', posts_count: 4, like_count: 1, closed: false, tags: ['form-js'] }], posts: [{ topic_id: 55, blurb: 'TypeError: x' }] });
    }) as unknown as typeof globalThis.fetch;
    const [topic] = await readDiscourse({ url: 'https://forum.bpmn.io', search: 'form-js' }, { fetch, since: '2026-01-01T00:00:00Z', pages: 5 });
    expect(topic).toMatchObject({ source: 'forum.bpmn.io', number: 55, url: 'https://forum.bpmn.io/t/palette-is-empty/55', comments: 3, reactions: 1, labels: ['form-js'], open: true });
    expect(coveredBy([topic.url]).has(key(topic))).toBe(true);
  });
});
