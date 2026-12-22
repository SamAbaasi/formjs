// Site search: terms, scoring, the deep link to a section, snippets and highlighting.
import { describe, expect, it } from 'vitest';
import { marks, search, snippet, terms, type Chunk, type SearchDoc } from '../../src/search/searchIndex';

const docs: SearchDoc[] = [
  { id: 'reference/field-lock', title: 'FieldLock', kind: 'reference', url: '/docs/reference/field-lock', summary: 'Who locks a field.', keywords: ['readonly', 'disabled'] },
  { id: 'issue/no-provider', title: 'No provider for "form" in the editor', kind: 'issue', url: '/issues/no-provider', summary: 'A viewer service asked in the editor.' },
  { id: 'lesson/34-disabled', title: 'Disabled vs read-only', kind: 'lesson', url: '/book/34-disabled', summary: 'Two flags.' }
];
const chunks: Chunk[] = [
  { id: 'reference/field-lock#0', doc: 'reference/field-lock', heading: 'FieldLock', text: 'FieldLock merges the form lock and the rule lock.' },
  { id: 'reference/field-lock#2', doc: 'reference/field-lock', heading: 'The order of checks', text: 'A static readonly flag is checked before the rule.' },
  { id: 'issue/no-provider#1', doc: 'issue/no-provider', heading: 'The fix', text: 'Ask with injector.get("form", false) so the editor gets null.' }
];

describe('site search', () => {
  it('splits terms, keeps phrases, drops noise', () => {
    expect(terms('  "No provider"  form, x ')).toEqual(['no provider', 'form']);
    expect(terms('requiredExpression')).toEqual(['requiredexpression']);
  });
  it('every term must match; the title ranks first', () => {
    const hits = search('readonly', docs, chunks);
    expect(hits.map((h) => h.doc.id)).toEqual(['reference/field-lock']); // "read-only" in a title is another word
    expect(search('readonly provider', docs, chunks)).toEqual([]);
    expect(search('fieldlock', docs, chunks)[0].doc.id).toBe('reference/field-lock');
  });
  it('links to the section that matches', () => {
    const [hit] = search('injector', docs, chunks);
    expect(hit.url).toBe('/issues/no-provider#the-fix');
    expect(hit.heading).toBe('The fix');
    expect(search('static flag', docs, chunks)[0].url).toBe('/docs/reference/field-lock#the-order-of-checks');
  });
  it('snippets and marks', () => {
    const long = 'word '.repeat(30) + 'the needle here ' + 'more '.repeat(60);
    const s = snippet(long, ['needle']);
    expect(s).toMatch(/^…word word .* the needle here more .*more…$/); // whole words at both ends
    expect(snippet('> quoted > text', ['quoted'])).toBe('quoted text');
    expect(marks('No provider for form', ['form'])).toEqual([{ text: 'No provider for ', hit: false }, { text: 'form', hit: true }]);
  });
});
