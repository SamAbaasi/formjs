// The list of form-js titles for Ask, with invented answers of the GitHub API.
// @ts-expect-error no Node types in this project
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { build, gate, print, rowsOf, versionsOf } from '../../scripts/community/form-js-issues.mjs';
import { fromGithub } from '../../scripts/community/readers.mjs';

const REPO = 'bpmn-io/form-js';
const api = (number: number, title: string, more: Record<string, unknown> = {}) => ({ number, title, state: 'closed', state_reason: 'completed', labels: [{ name: 'bug' }], created_at: '2026-05-01T00:00:00Z', updated_at: '2026-06-01T00:00:00Z', body: 'private text of the reporter', author_association: 'NONE', user: { login: 'somebody', type: 'User' }, ...more });
const CHANGES = `# Changelog
## Unreleased
* \`FIX\`: not out yet ([#5](https://github.com/bpmn-io/form-js/issues/5))
## 2.2.0
* \`FIX\`: cancel dragging ([#580](https://github.com/bpmn-io/form-js/issues/580), [#581](https://github.com/bpmn-io/form-js/pull/581))
* \`DEPS\`: update something ([#7](https://github.com/bpmn-io/form-js/issues/7))
## 1.8.0
- \`FEAT\`: validate from code ([#30](https://github.com/bpmn-io/form-js/issues/30))
- \`FIX\`: dragging, first try ([#580](https://github.com/bpmn-io/form-js/issues/580))
`;

describe('the list of form-js issues', () => {
  it('reads from the changelog in which version something was fixed or added', () => expect([...versionsOf(CHANGES)]).toEqual([[580, '2.2.0'], [581, '2.2.0'], [30, '+1.8.0']]));
  it('keeps number, title, state and version, and nothing about the reporter', () => {
    const rows = rowsOf([
      api(580, 'Cancel dragging\n with\u202E escape'), api(600, 'Table rows disappear', { state: 'open', state_reason: null }), api(601, 'Support a very old browser', { state_reason: 'not_planned' }),
      api(602, 'A pull request title', { pull_request: {} }), api(603, 'Update dependency of the build', { labels: [{ name: 'Dependencies' }] }), api(604, 'Written by a robot', { user: { login: 'x[bot]', type: 'Bot' } }), api(605, 'abc'), api(606, 'About this guide itself'), api(607, 'Has a refused word inside')
    ].map((x) => fromGithub(REPO, x)), { versions: versionsOf(CHANGES), ignore: new Set([606]), refused: (t: string) => t.includes('refused') });
    expect(rows).toEqual([[601, 'Support a very old browser', 'declined'], [600, 'Table rows disappear', 'open'], [580, 'Cancel dragging with escape', 'closed', '2.2.0']]);
  });
  it('an issue that is open again has no version', () => expect(rowsOf([fromGithub(REPO, api(580, 'Cancel dragging', { state: 'open' }))], { versions: versionsOf(CHANGES) })).toEqual([[580, 'Cancel dragging', 'open']]));
  it('the gate knows words only by their hash, also inside a name', () => {
    const refused = gate(new Set(['secretword', 'two words'].map((w) => createHash('sha256').update(w).digest('hex'))));
    expect(['A Secretword in a title', 'the TWO, words', 'openTwoWords fails'].map(refused)).toEqual([true, true, true]);
    expect(refused('nothing special here')).toBe(false);
  });

  const pages = (n: number) => async (url: any) => {
    if (String(url).includes('raw.githubusercontent')) return new Response(CHANGES);
    const page = Number(new URL(String(url)).searchParams.get('page'));
    const from = (page - 1) * 100;
    return Response.json(Array.from({ length: Math.max(0, Math.min(100, n - from)) }, (_, i) => api(from + i + 1, `Problem number ${from + i + 1} of the field`)));
  };
  const now = Date.parse('2026-12-22T10:00:00Z');
  it('reads every page and writes one issue in a line', async () => {
    const data = await build({ fetch: pages(620) as any, token: 't', hashes: new Set(), ignore: new Set(), now });
    expect(data.issues).toHaveLength(620);
    expect(data.issues.find((r: any[]) => r[0] === 30)).toEqual([30, 'Problem number 30 of the field', 'closed', '+1.8.0']);
    expect(JSON.parse(print(data))).toEqual(data);
    expect(print(data).split('\n')).toHaveLength(623);
    expect(print(data)).not.toMatch(/private text|somebody/);
  });
  it('does not replace a whole list with half an answer', async () => {
    await expect(build({ fetch: pages(40) as any, hashes: new Set(), ignore: new Set(), now } as any)).rejects.toThrow('only 40 issues');
    await expect(build({ fetch: (async () => new Response('', { status: 503 })) as any, hashes: new Set(), ignore: new Set(), now } as any)).rejects.toThrow('HTTP 503');
  });
});
