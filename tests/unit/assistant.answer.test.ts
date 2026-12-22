import { describe, expect, it } from 'vitest';
import questions from './fixtures/assistant-questions.json';
import { buildIndex, excerpt } from '../../src/assistant/answer';

// what the content build wrote (npm run content)
const json = import.meta.glob('../../public/docs/{index,search}.json', { eager: true, import: 'default' }) as Record<string, any>;
const raw = import.meta.glob('../../public/docs/issue/no-provider-in-editor.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const { docs } = json['../../public/docs/index.json'];
const { chunks } = json['../../public/docs/search.json'];
const index = buildIndex(docs, chunks);

describe('answers from the docs', () => {
  for (const set of ['dev', 'holdout'] as const) {
    it(`${set}: the right page is first for most questions and in the first three for nearly all`, () => {
      const miss: string[] = [];
      let top1 = 0, top3 = 0;
      for (const [q, want] of questions[set] as [string, string[]][]) {
        const ids = index.find(q, 3).map((h) => h.doc.id);
        if (want.includes(ids[0])) top1++;
        if (ids.some((i) => want.includes(i))) top3++; else miss.push(`${q} -> ${ids.join(', ')}`);
      }
      const n = questions[set].length;
      expect(top1 / n, 'first').toBeGreaterThanOrEqual(0.75);
      expect(top3 / n, miss.join('\n')).toBeGreaterThanOrEqual(0.9);
    });
  }
  it('a word that every object knows is only a word', () => { for (const q of ['constructor toString', 'valueOf hasOwnProperty __proto__']) expect(() => { index.find(q, 3); index.knows(q); }).not.toThrow(); });
  it('tells off-topic questions apart', () => {
    for (const q of questions.offtopic) expect(index.knows(q), q).toBeLessThan(0.6);
    for (const [q] of [...questions.dev, ...questions.holdout] as [string, string[]][]) expect(index.knows(q), q).toBeGreaterThanOrEqual(0.6);
  });
  it('quotes the fix of an issue, short, with code cut cleanly', () => {
    const md = Object.values(raw)[0];
    const e = excerpt(md, null, 'issue');
    expect(e.title).toBe('The fix');
    expect(e.md.length).toBeLessThan(2500);
    expect((e.md.match(/```/g) || []).length % 2).toBe(0);
  });
});
