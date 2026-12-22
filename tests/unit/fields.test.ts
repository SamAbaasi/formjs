// @vitest-environment jsdom
// The pure parts of the Field Guide components: option rules, the mock API, stored date
// formats, file limits and list limits. Plus one viewer run with every component registered.
import { afterEach, describe, expect, it } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';
import { viewerModules } from '../../src/formjs';
import { applyOptionRules } from '../../src/formjs/fields/optionRules';
import { mockApi } from '../../src/formjs/fields/mockApi';
import { toInput, toStored } from '../../src/formjs/fields/datetime';
import { checkFiles, fileLimits } from '../../src/formjs/fields/attachment';
import { listLimits } from '../../src/formjs/fields/dynamicList';
import { parseMulti } from '../../src/formjs/fields/dropdown';

const opts = ['a', 'b', 'c', 'd'].map((v) => ({ label: v.toUpperCase(), value: v }));
const when = (truths: Record<string, boolean>) => (c: string) => !!truths[c];

describe('option rules', () => {
  it('no rules: every option', () => {
    expect(applyOptionRules(opts, [], when({}))).toMatchObject({ options: opts, noMatch: false });
  });
  it('rules with an empty condition are ignored', () => {
    expect(applyOptionRules(opts, [{ condition: ' ', visible_options: ['a'] }], when({})).options).toEqual(opts);
  });
  it('priority: the first true rule wins', () => {
    const rules = [{ condition: 'x', visible_options: ['a'] }, { condition: 'y', visible_options: ['b', 'c'] }];
    expect(applyOptionRules(opts, rules, when({ x: true, y: true }), true).options.map((o) => o.value)).toEqual(['a']);
  });
  it('merge: the union of every true rule, in the field\'s order', () => {
    const rules = [{ condition: 'x', visible_options: ['c'] }, { condition: 'y', visible_options: ['a', 'c'] }];
    expect(applyOptionRules(opts, rules, when({ x: true, y: true }), false).options.map((o) => o.value)).toEqual(['a', 'c']);
  });
  it('rules exist and none matches: no option, noMatch', () => {
    const out = applyOptionRules(opts, [{ condition: 'x', visible_options: ['a'] }], when({}));
    expect(out.options).toEqual([]);
    expect(out.noMatch).toBe(true);
  });
  it('values compare as text (a number option matches "1")', () => {
    const nums = [{ label: 'One', value: 1 }, { label: 'Two', value: 2 }];
    expect(applyOptionRules(nums, [{ condition: 'x', visible_options: ['1'] }], when({ x: true })).options).toEqual([nums[0]]);
  });
});

describe('mock API', () => {
  it('searches, filters and pages; looks up ids', async () => {
    mockApi.configure({ delay: 0, failNext: false });
    const all = await mockApi.query('/sites', { size: 100 }).done;
    expect(all.total).toBe(24);
    const north = await mockApi.query('/sites', { filters: { region: 'north' }, size: 100 }).done;
    expect(north.items.every((s: any) => s.region === 'north')).toBe(true);
    const page2 = await mockApi.query('/assets', { page: 1, size: 25 }).done;
    expect(page2.items).toHaveLength(25);
    expect(page2.items[0].id).toBe('AS-0026');
    const ids = await mockApi.query('/assets', { ids: ['AS-0007'] }).done;
    expect(ids.items.map((x: any) => x.id)).toEqual(['AS-0007']);
  });
  it('"fail next" fails one request, logs it, then recovers', async () => {
    mockApi.configure({ delay: 0, failNext: true });
    await expect(mockApi.query('/teams', {}).done).rejects.toThrow();
    expect(mockApi.log().at(-1)?.status).toBe('error');
    await expect(mockApi.query('/teams', {}).done).resolves.toMatchObject({ total: 12 });
  });
  it('markStale marks an answered request', async () => {
    mockApi.configure({ delay: 0 });
    const r = mockApi.query('/regions', {});
    await r.done;
    mockApi.markStale(r.id);
    expect(mockApi.log().find((e) => e.id === r.id)?.status).toBe('stale');
  });
});

describe('date & time formats', () => {
  it('stores fixed formats', () => {
    expect(toStored('date', '2026-05-04')).toBe('2026-05-04');
    expect(toStored('time', '08:15')).toBe('08:15:00');
    expect(toStored('datetime', '2026-05-04T08:15')).toBe('2026-05-04 08:15:00');
    expect(toStored('datetime', '')).toBeNull();
    expect(toStored('date', 'not a date')).toBeNull();
  });
  it('reads stored, built-in and ISO values back', () => {
    expect(toInput('datetime', '2026-05-04 08:15:00')).toBe('2026-05-04T08:15:00');
    expect(toInput('datetime', '2026-03-14T09:30')).toBe('2026-03-14T09:30');
    expect(toInput('time', '07:45')).toBe('07:45');
    expect(toInput('time', '2026-03-14T09:30:05')).toBe('09:30:05');
    expect(toInput('date', '2026-03-14T09:30')).toBe('2026-03-14');
    expect(toInput('datetime', '2026-03-14')).toBe('2026-03-14T00:00');
    expect(toInput('date', null)).toBe('');
  });
});

describe('attachment limits', () => {
  const field = { validate: { maxFileNumber: 2, maxTotalSize: 1, attachedValidationType: 'whitelist', whitelistAttachment: '.PDF, png' } };
  it('reads the limits', () => {
    expect(fileLimits(field)).toMatchObject({ maxFiles: 2, maxTotalMb: 1, mode: 'whitelist', allow: ['pdf', 'png'] });
    expect(fileLimits({})).toMatchObject({ maxFiles: Infinity, maxTotalMb: Infinity, mode: '' });
  });
  it('refuses the wrong type, too many files and too much size', () => {
    const f = (name: string, size = 10) => ({ name, size, type: '' });
    const out = checkFiles(field, [], [f('a.png'), f('b.txt'), f('c.pdf'), f('d.pdf')]);
    expect(out.accepted.map((x) => x.name)).toEqual(['a.png', 'c.pdf']);
    expect(out.rejected).toHaveLength(2);
    const big = checkFiles(field, [], [f('big.pdf', 2 * 1048576)]);
    expect(big.accepted).toEqual([]);
    expect(big.rejected[0]).toContain('1 MB');
  });
  it('a blacklist blocks only its types', () => {
    const black = { validate: { attachedValidationType: 'blacklist', blacklistAttachment: 'exe' } };
    expect(checkFiles(black, [], [{ name: 'x.exe', size: 1, type: '' }, { name: 'y.pdf', size: 1, type: '' }]).accepted.map((x) => x.name)).toEqual(['y.pdf']);
  });
});

describe('list limits and multi values', () => {
  it('defaults, invalid values and max below min', () => {
    expect(listLimits({})).toEqual({ min: 1, max: 100 });
    expect(listLimits({ minimumRepetitions: 'x', maximumRepetitions: -2 })).toEqual({ min: 1, max: 100 });
    expect(listLimits({ minimumRepetitions: 3, maximumRepetitions: 2 })).toEqual({ min: 3, max: 3 });
  });
  it('parses multi values in every stored shape', () => {
    expect(parseMulti(['a'])).toEqual(['a']);
    expect(parseMulti('["a","b"]')).toEqual(['a', 'b']);
    expect(parseMulti('a, b')).toEqual(['a', 'b']);
    expect(parseMulti(null)).toEqual([]);
    expect(parseMulti(5)).toEqual([5]);
  });
});

describe('the viewer with every component', () => {
  let form: any;
  let container: HTMLElement;
  afterEach(() => { form?.destroy(); container?.remove(); });

  it('imports, validates and submits', async () => {
    container = document.createElement('div');
    document.body.append(container);
    form = new Form({ container, additionalModules: viewerModules });
    await form.importSchema({
      type: 'default',
      components: [
        { type: 'dropdown', key: 'team', label: 'Team', validate: { required: true }, dropdown_config: { data_source: 'manual', static_values: [{ label: 'A', value: 'a' }] } },
        { type: 'datetime', key: 'day', label: 'Day', subtype: 'date', validate: { required: true } },
        { type: 'fileupload', key: 'files', label: 'Files' },
        { type: 'dynamiclist', path: 'rows', isRepeating: true, allowAddRemove: true, defaultRepetitions: 1, minimumRepetitions: 1, maximumRepetitions: 2, components: [{ type: 'textfield', key: 'x', label: 'X' }] }
      ]
    }, { day: '2026-03-14T09:30' });
    await new Promise((r) => setTimeout(r, 20));
    const { data, errors } = form.submit();
    expect(Object.keys(errors)).toEqual([expect.stringContaining('')]);
    expect(data.day).toBe('2026-03-14');
    expect(data.files).toEqual([]);
    expect(container.querySelector('[data-testid="list-limit"]')?.textContent).toContain('1 of 2');
  });
});

import { fromCsv, gridProblems, parseCsv, toCsv } from '../../src/formjs/fields/grid';
import { filterRows } from '../../src/formjs/fields/datatable';

describe('grid', () => {
  const cols = [
    { key: 'task', label: 'Task', required: true },
    { key: 'hours', label: 'Hours', type: 'number' as const, rule: 'max' },
    { key: 'code', label: 'Code', pattern: '^[A-Z]{2}$' }
  ];
  const rule = (_e: string, v: unknown) => (v as number) <= 12;
  it('finds required, type, pattern and rule problems', () => {
    const p = gridProblems(cols, [{ task: '', hours: 'x', code: 'ab' }, { task: 'a', hours: 14, code: 'AB' }], rule);
    expect(p.map((x) => `${x.row}:${x.col}`)).toEqual(['0:task', '0:hours', '0:code', '1:hours']);
  });
  it('a bad pattern is ignored, not thrown', () => {
    expect(gridProblems([{ key: 'c', pattern: '([' }], [{ c: 'x' }], rule)).toEqual([]);
  });
  it('CSV round trip with quotes, commas, new lines and the formula guard', () => {
    const rows = [{ task: 'a, "b"\nc', hours: 2, code: '=SUM(A1)' }];
    const csv = toCsv(cols, rows);
    expect(csv).toContain("'=SUM(A1)");
    expect(parseCsv(csv)).toHaveLength(2);
    expect(fromCsv(cols, csv)).toEqual([{ task: 'a, "b"\nc', hours: 2, code: '=SUM(A1)' }]);
  });
  it('import matches headers by key or label, case-insensitively', () => {
    expect(fromCsv(cols, 'HOURS,task\n3,x')).toEqual([{ task: 'x', hours: 3, code: null }]);
  });
});

describe('table+ rows', () => {
  it('row filter and search over the shown columns', () => {
    const rows = [{ id: 1, s: 'open', n: 'North' }, { id: 2, s: 'closed', n: 'South' }, { id: 3, s: 'open', n: 'South' }];
    expect(filterRows(rows, (r) => r.s === 'open', '', [{ key: 'n' }]).map((r) => r.id)).toEqual([1, 3]);
    expect(filterRows(rows, () => true, 'sou', [{ key: 'n' }]).map((r) => r.id)).toEqual([2, 3]);
    expect(filterRows(rows, () => true, 'open', [{ key: 'n' }])).toEqual([]);
  });
});
