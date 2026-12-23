// @vitest-environment jsdom
// "My form" in Ask: open a file, fill in a sentence, check it, get the changed form back.
// Every result is compared with a real, running Form.js form.
import { afterEach, describe, expect, it } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';
import { evaluate, unaryTest } from '@bpmn-io/feelin';
import starter from '../../src/samples/starter-service-request.form.json';
import incident from '../../src/samples/incident-work-step.form.json';
import { OR_EMPTY, applyChange, changeBody, draftToChange, examplesFor, opsOf, describe as say, downloadName, fieldAt, formText, openForm, review, rowsFor, rulesIn, setRule, sourcesFor, targetsFor, type Change, type Engine, type OpenForm } from '../../src/assistant/formFile';
import { fieldsAround, previewSchema } from '../../src/assistant/formPreview';

Element.prototype.scrollIntoView ??= () => {}; // jsdom has none, the Form.js drop-down calls it
const engine: Engine = {
  test: (body, data) => (unaryTest(body, data as any) as any).value === true,
  value: (body, data) => (evaluate(body, data as any) as any).value
};
const SCHEMA = {
  type: 'default', id: 'Order', schemaVersion: 19,
  components: [
    { id: 'f1', type: 'select', key: 'kind', label: 'Kind', values: [{ label: 'New', value: 'new' }, { label: 'Change', value: 'change' }, { label: 'Other', value: 'other' }] },
    { id: 'f2', type: 'textfield', key: 'reason', label: 'Reason' },
    { id: 'f3', type: 'number', key: 'amount', label: 'Amount' },
    { id: 'f4', type: 'taglist', key: 'areas', label: 'Areas', values: [{ label: 'North', value: 'n' }, { label: 'South', value: 's' }] },
    { id: 'f5', type: 'datetime', subtype: 'datetime', key: 'start', dateLabel: 'Start' },
    { id: 'f6', type: 'datetime', subtype: 'datetime', key: 'end', dateLabel: 'End' },
    { id: 'f7', type: 'checkbox', key: 'agree', label: 'Agree' },
    { id: 'g1', type: 'group', label: 'Address', path: 'address', components: [{ id: 'f8', type: 'textfield', key: 'city', label: 'City' }, { id: 'f9', type: 'textfield', key: 'street', label: 'Street' }] },
    { id: 'l1', type: 'dynamiclist', label: 'Items', path: 'items', components: [{ id: 'f10', type: 'textfield', key: 'item', label: 'Item' }, { id: 'f11', type: 'textfield', key: 'note', label: 'Note' }] },
    { id: 'f12', type: 'select', key: 'size', label: 'Size', values: [{ label: 'Small "S"', value: 's' }, { label: 'Large', value: 'l' }, { label: 'Huge', value: 'xl' }] },
    { id: 'b1', type: 'button', label: 'Submit', action: 'submit' }
  ]
};
const open = (schema: any = SCHEMA): OpenForm => { const r = openForm(JSON.stringify(schema, null, 2), 'order.form'); if (!r.ok) throw new Error(r.why); return r.form; };
const at = (f: OpenForm, name: string) => (f.fields.find((x) => x.name === name) || f.fields.find((x) => x.label === name))!.at;
const change = (f: OpenForm, effect: Change['effect'], target: string, parts: any[], options?: unknown[]): Change => ({ target: at(f, target), effect, parts: parts.map((p, i) => ({ join: i ? 'and' : null, ...p, key: at(f, p.key), ...(['is before', 'is after'].includes(p.op) ? { value: at(f, p.value) } : {}) })), options });

let running: any[] = [];
afterEach(() => { running.forEach((x) => x.destroy()); running = []; });
/** the form as a user sees it */
async function run(schema: any, data: Record<string, unknown> = {}) {
  const container = document.body.appendChild(document.createElement('div'));
  const form: any = new Form({ container });
  running.push(form);
  const { warnings } = await form.importSchema(schema, data);
  await new Promise((r) => setTimeout(r, 30));
  return { form, warnings, shows: (label: string) => [...container.querySelectorAll('label')].some((l) => l.textContent!.startsWith(label)), container };
}

describe('opening a file', () => {
  it('says what is wrong with a file that is not a form', () => {
    const why = (t: string) => { const r = openForm(t, 'x'); return r.ok ? 'ok' : r.why; };
    expect(why('<?xml version="1.0"?><bpmn/>')).toContain('XML');
    expect(why('{"a":')).toContain('not valid JSON');
    expect(why('{"a":1}')).toContain('no "components"');
    expect(why('[]')).toContain('no "components"');
    expect(why('null')).toContain('no "components"');
    expect(why('{"components":[]}')).toContain('no fields');
    expect(why('{"components":[null,5,{"type":"textfield","key":"a"}]}')).toBe('ok');
  });
  it('gives the file back as it was, also its indentation', () => {
    for (const text of [JSON.stringify(SCHEMA), JSON.stringify(SCHEMA, null, 2) + '\n', JSON.stringify(SCHEMA, null, '\t')]) {
      const r = openForm(text, 'a.form');
      expect(r.ok && formText(r.form)).toBe(text);
    }
    expect([downloadName('a.form'), downloadName('b.json'), downloadName('c')]).toEqual(['a-with-rules.form', 'b-with-rules.json', 'c-with-rules.form']);
  });
  it('knows how a rule reads each field: groups with a path, list rows', () => {
    const f = open();
    expect(sourcesFor(f).map((x) => x.name)).toEqual(['kind', 'reason', 'amount', 'areas', 'start', 'end', 'agree', 'address.city', 'address.street', 'size']);
    expect(sourcesFor(f, fieldAt(f, at(f, 'note'))).map((x) => x.name)).toContain('item'); // same row
    expect(sourcesFor(f, fieldAt(f, at(f, 'reason'))).map((x) => x.name)).not.toContain('item'); // from outside there is no "item"
    expect(sourcesFor(f, fieldAt(f, at(f, 'Address'))).map((x) => x.name)).not.toContain('address.city'); // a group cannot depend on what is in it
    expect(targetsFor(f, 'require').map((x) => x.label)).not.toContain('Submit');
  });
});

describe('sentences become rules that a real form follows', () => {
  const YESTERDAY = new Date(Date.now() - 86400000).toISOString().slice(0, 16) + 'Z', TOMORROW = new Date(Date.now() + 86400000).toISOString().slice(0, 16) + 'Z';
  const cases: [string, (f: OpenForm) => Change, string, [Record<string, unknown>, boolean][]][] = [
    ['Show Reason only when Kind is Other', (f) => change(f, 'show', 'reason', [{ key: 'kind', op: 'is', value: 'other' }]), 'kind != "other"', [[{ kind: 'other' }, true], [{ kind: 'new' }, false], [{}, false]]],
    ['Hide Reason when Kind is New', (f) => change(f, 'hide', 'reason', [{ key: 'kind', op: 'is', value: 'new' }]), 'kind = "new"', [[{ kind: 'new' }, false], [{ kind: 'other' }, true], [{}, true]]],
    ['Show Reason only when Kind is one of New, Change', (f) => change(f, 'show', 'reason', [{ key: 'kind', op: 'is one of', value: ['new', 'change'] }]), 'not(kind in ("new", "change"))', [[{ kind: 'new' }, true], [{ kind: 'change' }, true], [{ kind: 'other' }, false], [{}, false]]],
    ['Show Reason only when Kind is one of New, Change and Size is Large', (f) => change(f, 'show', 'reason', [{ key: 'kind', op: 'is one of', value: ['new', 'change'] }, { key: 'size', op: 'is', value: 'l' }]), 'not((kind in ("new", "change")) and size = "l")', [[{ kind: 'new', size: 'l' }, true], [{ kind: 'new', size: 's' }, false], [{ kind: 'other', size: 'l' }, false], [{}, false]]],
    ['Hide Reason when Kind is New or Kind is empty', (f) => change(f, 'hide', 'reason', [{ key: 'kind', op: 'is', value: 'new' }, { key: 'kind', op: 'is empty', join: 'or' }]), 'kind = "new" or (kind = null or kind = "")', [[{ kind: 'new' }, false], [{}, false], [{ kind: 'other' }, true]]],
    ['Hide Reason when Start is in the past', (f) => change(f, 'hide', 'reason', [{ key: 'start', op: 'is before now' }]), 'start != null and date and time(start) < now()', [[{ start: YESTERDAY }, false], [{ start: TOMORROW }, true], [{}, true]]],
    ['Show Reason only when End is before Start', (f) => change(f, 'show', 'reason', [{ key: 'end', op: 'is before', value: 'start' }]), 'not(end != null and start != null and date and time(end) < date and time(start))', [[{ start: TOMORROW, end: YESTERDAY }, true], [{ start: YESTERDAY, end: TOMORROW }, false], [{ start: TOMORROW }, false]]],
    ['Show Reason only when Areas includes South', (f) => change(f, 'show', 'reason', [{ key: 'areas', op: 'contains', value: 's' }]), 'areas = null or not(list contains(areas, "s"))', [[{ areas: ['s'] }, true], [{ areas: ['n', 's'] }, true], [{ areas: ['n'] }, false], [{}, false]]],
    ['Hide Reason when Amount is more than 5', (f) => change(f, 'hide', 'reason', [{ key: 'amount', op: '>', value: '5' }]), 'amount != null and amount > 5', [[{ amount: 9 }, false], [{ amount: 5 }, true], [{}, true]]],
    ['Show Reason only when Agree is checked', (f) => change(f, 'show', 'reason', [{ key: 'agree', op: 'is checked' }]), 'agree != true', [[{ agree: true }, true], [{ agree: false }, false], [{}, false]]],
    ['Show Reason only when City is filled in', (f) => change(f, 'show', 'reason', [{ key: 'address.city', op: 'is filled' }]), 'address.city = null or address.city = ""', [[{ address: { city: 'x' } }, true], [{ address: { city: '' } }, false], [{}, false]]]
  ];
  for (const [words, make, feel, outcomes] of cases) {
    it(words, async () => {
      const f = open();
      const c = make(f);
      expect(say(f, c)).toBe(words);
      expect(changeBody(f, c)).toBe(feel);
      const r = review(f, c);
      expect([r.stop, r.key, r.extension]).toEqual([null, 'conditional.hide', false]);
      const next = applyChange(f, c, { existing: 'both', upstream: true });
      expect(rulesIn(next).flatMap((x) => x.problems)).toEqual([]);
      for (const [data, visible] of outcomes) {
        const live = await run(next.schema, data);
        expect([words, data, live.shows('Reason')]).toEqual([words, data, visible]);
      }
      const rows = rowsFor(f, c, engine);
      expect(new Set(rows.map((x) => x.on)).size, 'the table shows both outcomes').toBe(2);
      expect(f.schema).toEqual(SCHEMA); // the opened form is not touched
    });
  }

  it('Lock: read only while the rule is true, and not because a field is empty', async () => {
    const f = open();
    const c = change(f, 'lock', 'reason', [{ key: 'amount', op: '>', value: 5 }]);
    const next = applyChange(f, c, { existing: 'both', upstream: false });
    expect(next.schema.components[1].readonly).toBe('=amount != null and amount > 5');
    for (const [data, locked] of [[{ amount: 9 }, true], [{ amount: 1 }, false], [{}, false]] as const) {
      const live = await run(next.schema, data);
      expect([data, (live.container.querySelector('input[id*="-f2"]') as HTMLInputElement).readOnly]).toEqual([data, locked]);
    }
  });

  it('Offer only some options: Form.js shows those, and all of them otherwise', async () => {
    const f = open();
    const c = change(f, 'offer', 'size', [{ key: 'kind', op: 'is', value: 'new' }], ['s', 'l']);
    expect(say(f, c)).toBe('Offer only Small "S", Large in Size when Kind is New');
    const next = applyChange(f, c, { existing: 'replace', upstream: false });
    expect(next.schema.components[9].values).toBeUndefined();
    expect(fieldAt(next, at(next, 'size'))!.options!.map((o) => o.value)).toEqual(['s', 'l', 'xl']); // still known for the next rule
    expect(rowsFor(f, c, engine).map((r) => [r.given, r.result])).toEqual([['Kind: New', 'Small "S", Large'], ['Kind: Change', 'Small "S", Large, Huge'], ['Kind is empty', 'Small "S", Large, Huge']]);
    for (const [data, options] of [[{ kind: 'new' }, ['Small "S"', 'Large']], [{ kind: 'other' }, ['Small "S"', 'Large', 'Huge']]] as const) {
      const live = await run(next.schema, data);
      const box = [...live.container.querySelectorAll('.fjs-form-field-select')].find((x) => x.textContent!.includes('Size'))!;
      (box.querySelector('.fjs-input-group') as HTMLElement).dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      (box.querySelector('input') as HTMLElement).focus();
      await new Promise((r) => setTimeout(r, 30));
      expect([...box.querySelectorAll('.fjs-dropdownlist-item')].map((x) => x.textContent!.trim())).toEqual(options);
    }
  });

  it('a rule in a list row reads its own row', async () => {
    const f = open();
    const c = change(f, 'show', 'note', [{ key: 'item', op: 'is filled' }]);
    const next = applyChange(f, c, { existing: 'both', upstream: true });
    const live = await run(next.schema, { items: [{ item: 'a' }, { item: '' }] });
    expect(next.schema.components[8].components[1].conditional.hide).toBe('=this.item = null or this.item = ""');
    expect([...live.container.querySelectorAll('label')].filter((l) => l.textContent === 'Note')).toHaveLength(1);
  });

  it('a list in a list: the outer row is "parent", and a rule outside cannot read a row', async () => {
    const f = open({ type: 'default', id: 'n', components: [
      { id: 'a', type: 'textfield', key: 'top', label: 'Top' },
      { id: 'l', type: 'dynamiclist', label: 'Teams', path: 'teams', components: [{ id: 'b', type: 'textfield', key: 'team', label: 'Team' }, { id: 'm', type: 'dynamiclist', label: 'People', path: 'people', components: [{ id: 'c', type: 'textfield', key: 'person', label: 'Person' }, { id: 'd', type: 'textfield', key: 'phone', label: 'Phone' }] }] }
    ] });
    const c = change(f, 'show', 'phone', [{ key: 'team', op: 'is', value: 'x' }, { key: 'person', op: 'is filled' }, { key: 'top', op: 'is', value: 't' }]);
    expect(changeBody(f, c)).toBe('not(parent.team = "x" and (this.person != null and this.person != "") and top = "t")');
    const next = applyChange(f, c, { existing: 'both', upstream: true });
    const live = await run(next.schema, { top: 't', teams: [{ team: 'x', people: [{ person: 'p' }, { person: '' }] }, { team: 'y', people: [{ person: 'p' }] }] });
    expect([...live.container.querySelectorAll('label')].filter((l) => l.textContent === 'Phone')).toHaveLength(1);
    expect(rulesIn(next).flatMap((r) => r.problems)).toEqual([]);
    expect(review(f, change(f, 'show', 'top', [{ key: 'team', op: 'is', value: 'x' }])).stop).toContain('is in a list');
  });

  it('Require and Disable go to the keys of the extension and say so', () => {
    const f = open();
    const c = change(f, 'require', 'reason', [{ key: 'kind', op: 'is', value: 'other' }]);
    expect(review(f, c).extension).toBe(true);
    expect(applyChange(f, c, { existing: 'both', upstream: false }).schema.components[1].requiredExpression).toBe('=kind = "other"');
  });
});

describe('rules that touch each other', () => {
  const one = (f: OpenForm, effect: Change['effect'], target: string, key: string, value: string) => change(f, effect, target, [{ key, op: 'is', value }]);
  it('keeps the rule that is there, or replaces it', () => {
    const f = applyChange(open(), one(open(), 'hide', 'reason', 'kind', 'new'), { existing: 'both', upstream: false });
    const c = one(f, 'hide', 'reason', 'size', 'l');
    expect(review(f, c).existing).toBe('=kind = "new"');
    expect(applyChange(f, c, { existing: 'both', upstream: false }).schema.components[1].conditional.hide).toBe('=(kind = "new") or (size = "l")');
    expect(applyChange(f, c, { existing: 'replace', upstream: false }).schema.components[1].conditional.hide).toBe('=size = "l"');
  });
  it('refuses a circle, also through a group', () => {
    let f = applyChange(open(), one(open(), 'show', 'reason', 'kind', 'other'), { existing: 'both', upstream: false });
    expect(review(f, one(f, 'show', 'kind', 'reason', 'x')).stop).toContain('wait for each other');
    f = applyChange(open(), one(open(), 'show', 'Address', 'kind', 'other'), { existing: 'both', upstream: false });
    expect(review(f, one(f, 'show', 'kind', 'address.city', 'x')).stop).toContain('wait for each other');
    expect(() => applyChange(f, one(f, 'show', 'kind', 'address.city', 'x'), { existing: 'both', upstream: false })).toThrow();
  });
  it('a chain of three: a field stays hidden with the field it reads', async () => {
    const chain = (upstream: boolean) => {
      let f = applyChange(open(), one(open(), 'show', 'size', 'kind', 'other'), { existing: 'both', upstream });
      f = applyChange(f, one(f, 'show', 'reason', 'size', 'l'), { existing: 'both', upstream });
      expect(review(f, one(f, 'show', 'City', 'reason', 'x')).upstream!.labels).toEqual(['Reason']);
      return applyChange(f, one(f, 'show', 'address.city', 'reason', 'x'), { existing: 'both', upstream }).schema;
    };
    // the values of the hidden fields are still in the data, as after a change of mind
    const data = { kind: 'new', size: 'l', reason: 'x' };
    const live = await run(chain(true), data);
    expect([live.shows('Size'), live.shows('Reason'), live.shows('City')]).toEqual([false, false, false]);
    const plain = await run(chain(false), data);
    expect([plain.shows('Size'), plain.shows('Reason'), plain.shows('City')]).not.toEqual([false, false, false]); // why the box is ticked
  });
});

describe('the sentence to fill in', () => {
  it('offers eight examples from the form itself, and each of them works', () => {
    const f = open();
    const list = examplesFor(f).map((d) => { const r = draftToChange(f, d); if (!('change' in r)) throw new Error(r.missing); return r.change; });
    expect(list.map((c) => say(f, c))).toEqual([
      'Show Reason only when Kind is New', 'Show Amount only when Kind is one of New, Change', 'Show Areas only when Kind is New and Size is Large', 'Hide Start when Kind is Change or is still empty',
      'Require End when Reason is empty', 'Lock Agree when Start is in the past', 'Show Address only when Areas includes North', 'Offer only Small "S", Large in Size when Kind is New'
    ]);
    for (const c of list) {
      expect(new Set(rowsFor(f, c, engine).map((r) => r.on)).size, say(f, c)).toBe(2);
      expect(rulesIn(applyChange(f, c, { existing: 'both', upstream: true })).flatMap((r) => r.problems)).toEqual([]);
    }
  });
  it('each condition has its own and / or: "and" is read first, and the sentence shows it with brackets', async () => {
    const f = open();
    const r = draftToChange(f, { effect: 'show', target: at(f, 'reason'), join: 'and', options: [], conds: [{ field: at(f, 'kind'), op: 'is', value: 'new' }, { field: at(f, 'size'), op: 'is', value: 'l' }, { field: at(f, 'agree'), op: 'is checked', join: 'or' }] });
    if (!('change' in r)) throw new Error(r.missing);
    expect(say(f, r.change)).toBe('Show Reason only when (Kind is New and Size is Large) or Agree is checked');
    for (const [data, visible] of [[{ kind: 'new', size: 'l' }, true], [{ kind: 'new', size: 's' }, false], [{ kind: 'change', agree: true }, true], [{}, false]] as [any, boolean][]) {
      expect([data, (await run(applyChange(f, r.change, { existing: 'both', upstream: true }).schema, data)).shows('Reason')]).toEqual([data, visible]);
    }
  });
  it('"still empty, or is" stays together with other conditions', async () => {
    const f = open();
    const r = draftToChange(f, { effect: 'hide', target: at(f, 'reason'), join: 'and', options: [], conds: [{ field: at(f, 'kind'), op: OR_EMPTY, value: 'new' }, { field: at(f, 'size'), op: 'is', value: 'l' }] });
    if (!('change' in r)) throw new Error(r.missing);
    expect(changeBody(f, r.change)).toBe('(kind = "new" or kind = null or kind = "") and size = "l"');
    for (const [data, visible] of [[{ size: 'l' }, false], [{ kind: 'new', size: 'l' }, false], [{ kind: 'new' }, true], [{ kind: 'other', size: 'l' }, true]] as const) {
      expect([data, (await run(applyChange(f, r.change, { existing: 'both', upstream: true }).schema, data)).shows('Reason')]).toEqual([data, visible]);
    }
  });
  it('says what is missing', () => {
    const f = open();
    const m = (d: any) => { const r = draftToChange(f, { effect: 'show', target: '', join: 'and', conds: [], options: [], ...d }); return 'missing' in r ? r.missing : 'ok'; };
    const kind = at(f, 'kind'), reason = at(f, 'reason');
    expect(m({})).toContain('field that changes');
    expect(m({ target: reason, conds: [{ field: '', op: 'is' }] })).toContain('depends on');
    expect(m({ target: reason, conds: [{ field: kind, op: 'is' }] })).toBe('Choose a value for Kind.');
    expect(m({ target: reason, conds: [{ field: kind, op: 'is one of', value: [] }] })).toBe('Choose a value for Kind.');
    expect(m({ target: reason, conds: [{ field: at(f, 'amount'), op: '>', value: 'x' }] })).toBe('Amount needs a number.');
    expect(m({ effect: 'offer', target: at(f, 'size'), conds: [{ field: kind, op: 'is', value: 'new' }] })).toContain('Tick the options');
    expect(m({ effect: 'offer', target: at(f, 'size'), options: ['s', 'l', 'xl'], conds: [{ field: kind, op: 'is', value: 'new' }] })).toContain('nothing changes');
    expect(opsOf(f, fieldAt(f, at(f, 'start'))).map((o) => o.words)).toEqual(['is in the past', 'is in the future', 'is before', 'is after', 'is empty', 'is filled in']);
  });
});

describe('the running form beside a rule', () => {
  const knows = (t: string) => !['company_map', 'company_box'].includes(t);
  const schema = { type: 'default', id: 'p', components: [
    { type: 'select', key: 'team', label: 'Team', valuesKey: 'teams' }, { type: 'company_map', key: 'place', label: 'Place' }, { type: 'company_box', id: 'box', label: 'Box' },
    { type: 'group', id: 'g', label: 'Part', conditional: { hide: '=team = "x"' }, components: [{ type: 'textfield', key: 'a', label: 'A', conditional: { hide: '=team = "y"' } }, { type: 'textfield', key: 'b', label: 'B' }] },
    { type: 'iframe', url: 'https://example.com/x' }, { type: 'image', source: 'https://example.com/x.png' }, { type: 'html', content: '<p style="background:url(https://example.com/y.png)">Hi<img src="https://example.com/z.png"></p>' }, { type: 'text', text: 'See ![x](https://example.com/w.png)' }
  ] };
  it('shows only the fields of the rule, without the Hide rules of others', () => {
    const f = open(schema);
    const p = previewSchema(f, fieldsAround(f, fieldAt(f, '3.0')!, '=team = "y"'), knows, '3.0');
    expect(p.schema.components.map((c: any) => [c.type, c.key || c.label, c.conditional, c.components?.map((x: any) => [x.key, x.conditional])])).toEqual([['textfield', 'team', undefined, undefined], ['group', 'Part', undefined, [['a', { hide: '=team = "y"' }]]]]);
    expect([p.off, p.swapped, p.extended]).toEqual([1, ['Team'], false]);
  });
  it('loads nothing from another server and keeps unknown components usable', () => {
    const p = previewSchema(open(schema), null, knows);
    expect(JSON.stringify(p.schema)).not.toContain('example.com');
    expect(p.schema.components.map((c: any) => c.type)).toEqual(['textfield', 'textfield', 'group', 'text', 'text', 'html', 'text']);
    expect(p.swapped).toEqual(['Team', 'Place']);
  });
});

describe('the rules that are already in a form', () => {
  it('in a list row: a bare name reads nothing, "this." is suggested', () => {
    const schema = structuredClone(SCHEMA) as any;
    schema.components[8].components[1].conditional = { hide: '=item = "item"' };
    const [r] = rulesIn(open(schema));
    expect(r.problems[0].message).toBe('"item" is in the same list row. Write this.item, otherwise it is always empty.');
    expect(r.fixed).toBe('=this.item = "item"');
  });
  it('finds none wrong in the samples that ship with the guide', () => {
    for (const s of [starter, incident]) expect(rulesIn(open(s)).filter((r) => r.problems.some((p) => p.level === 'error')).map((r) => r.expression)).toEqual([]);
  });
  it('explains and repairs the usual ones', () => {
    const schema = structuredClone(SCHEMA) as any;
    schema.components[1].conditional = { hide: '=kind == "new" && size != "l"' };
    schema.components[9].conditional = { hide: '=kind not in ("new", "other")' };
    schema.components[2].conditional = { hide: '=customer_type = "vip"' };
    const f = open(schema);
    const [a, b, c] = ['reason', 'size', 'amount'].map((n) => rulesIn(f).find((r) => r.field.name === n)!);
    expect(a.fixed).toBe('=kind = "new" and size != "l"');
    expect(b.fixed).toBe('=not(kind in ("new", "other"))');
    expect([c.problems, c.outside]).toEqual([[], ['customer_type']]); // the process may set it
    expect(c.fixed).toBeNull();
    expect(rulesIn(setRule(f, a.field.at, a.key, a.fixed!)).find((r) => r.field.name === 'reason')!.problems).toEqual([]);
  });
});
