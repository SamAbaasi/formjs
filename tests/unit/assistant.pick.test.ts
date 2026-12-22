// One page, a few pages, or none: what Ask shows, and what it finds in the titles of the form-js issues.
import { describe, expect, it } from 'vitest';
import questions from './fixtures/assistant-questions.json';
import list from '../../public/form-js-issues.json';
import { buildIndex } from '../../src/assistant/answer';
import { pick } from '../../src/assistant/pick';
import { buildReports, type Row } from '../../src/assistant/reports';
import { reportsOf } from '../../src/search/searchIndex';

const json = import.meta.glob('../../public/docs/{index,search}.json', { eager: true, import: 'default' }) as Record<string, any>;
const docs = json['../../public/docs/index.json'].docs.filter((d: any) => d.kind !== 'meta').map((d: any) => ({ ...d, reports: reportsOf(d) }));
const index = buildIndex(docs, json['../../public/docs/search.json'].chunks);
const reports = buildReports(list.issues as Row[]);
const asked = [...questions.dev, ...questions.holdout] as [string, string[]][];

describe('one page, a few, or none', () => {
  it('is right when it shows one page, and has the right page in the list when it shows a few', () => {
    const wrong: string[] = [];
    let one = 0, right = 0, few = 0, has = 0;
    for (const [q, want] of asked) {
      const p = pick(q, index, reports);
      expect(p.how, q).not.toBe('none');
      expect(p.pages.length, q).toBeLessThanOrEqual(3);
      if (p.how === 'page') { one++; if (want.includes(p.pages[0].doc.id)) right++; else wrong.push(`${q} -> ${p.pages[0].doc.id}`); }
      else { few++; if (p.pages.some((x) => want.includes(x.doc.id))) has++; }
    }
    expect(right / one, wrong.join('\n')).toBeGreaterThanOrEqual(0.8);
    expect(has / few).toBeGreaterThanOrEqual(0.8);
  });
  it('shows nothing for a question about something else', () => { for (const q of questions.offtopic) expect(pick(q, index, reports), q).toEqual({ how: 'none', pages: [], reports: [] }); });
  it('a long text that only shares some words with the pages gets no page', () => {
    const p = pick('Our team moved the whole office to another building last week and the coffee machine shows a red light when somebody opens the door, can you tell me what the value of the light means and where the button is?', index, reports);
    expect(p.how).toBe('none');
    expect(p.reports).toEqual([]);
  });
  it('goes to the page that is about the report somebody describes', () => {
    const page = docs.find((d: any) => d.kind === 'issue' && d.reports.some((n: number) => reports.get(n)))!;
    const report = reports.get(page.reports.find((n: number) => reports.get(n)))!;
    const p = pick(report.title, index, reports);
    expect(p.how).toBe('page');
    expect(p.pages[0].doc.reports).toContain(report.number);
    expect(p.reports.map((r) => r.number), 'not named again').not.toContain(report.number);
  });
  it('works without the list of reports', () => expect(pick('no provider for form', index, buildReports([])).how).toBe('page'));
});

describe('reports', () => {
  const r = buildReports([
    [12, 'Table does not sort by date', 'closed', '2.1.0'], [11, 'Add a colour picker component', 'closed', '+2.0.0'], [10, 'Slider jumps to zero while dragging', 'open'],
    [9, 'Slider labels overlap', 'declined'], [8, '<img src=x onerror=alert(1)> breaks the **label**', 'open'], [7, 'Upload stops at 90 percent', 'closed']
  ]);
  it('finds a report again in other words, in a long text and in a short question', () => {
    expect(r.find('When I am dragging the slider with the mouse it suddenly jumps back to zero. I use Firefox on Linux.')[0]).toEqual({ number: 10, title: 'Slider jumps to zero while dragging', url: 'https://github.com/bpmn-io/form-js/issues/10', state: 'open', close: true });
    expect(r.find('sort table by date?').map((x) => [x.number, x.version])).toEqual([[12, '2.1.0']]);
  });
  it('tells a fix from a feature', () => { expect(r.get(11)).toMatchObject({ version: '2.0.0', feature: true }); expect(r.get(12)).not.toHaveProperty('feature'); expect(r.get(99)).toBeNull(); });
  it('one shared word is not enough', () => { expect(r.find('the slider is too small')).toEqual([]); expect(r.find('')).toEqual([]); });
  it('says when the question has nearly the whole title', () => { expect(r.find('dragging a slider is slow')[0]?.close).toBeUndefined(); expect(r.find('the slider labels overlap on my page')[0]).toMatchObject({ number: 9, close: true }); });
  it('keeps a title as it is: the panel shows it as text', () => expect(r.get(8)!.title).toBe('<img src=x onerror=alert(1)> breaks the **label**'));
});
