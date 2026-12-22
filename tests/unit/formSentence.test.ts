import { describe, expect, it } from 'vitest';
import { changeBody, describe as words, draftToChange, openForm, type OpenForm } from '../../src/assistant/formFile';
import { readSentences, withChoice } from '../../src/assistant/formSentence';
import { answerRule } from '../../src/assistant/ask';
import { getFormFields } from '../../src/formjs/tools';

const SCHEMA = { type: 'default', id: 'trip', components: [
  { type: 'select', key: 'kind', label: 'Kind of trip', values: [{ label: 'By plane', value: 'air' }, { label: 'By train', value: 'rail' }, { label: 'By car', value: 'road' }] },
  { type: 'number', key: 'days', label: 'Number of days' }, { type: 'checkbox', key: 'visa', label: 'Needs a visa' },
  { type: 'textfield', key: 'reason', label: 'Reason' }, { type: 'textfield', key: 'hotel', label: 'Hotel name' },
  { type: 'datetime', key: 'leave_on', label: 'First day', subtype: 'date' }, { type: 'datetime', key: 'back_on', label: 'Last day', subtype: 'date' },
  { type: 'textfield', key: 'work_phone', label: 'Work phone' }, { type: 'textfield', key: 'home_phone', label: 'Home phone' },
  { type: 'dynamiclist', path: 'stops', label: 'Stops', components: [{ type: 'textfield', key: 'city', label: 'City' }, { type: 'checkbox', key: 'night', label: 'Stay the night' }] }
] };
const form = (() => { const r = openForm(JSON.stringify(SCHEMA), 'trip.form'); if (!r.ok) throw new Error(r.why); return r.form; })() as OpenForm;
const read = (text: string) => {
  const r = readSentences(form, text);
  return [...r.drafts.map((d) => { const c = draftToChange(form, d); if (!('change' in c)) return c.missing; return `${words(form, c.change)} | ${changeBody(form, c.change)}`; }), ...r.problems.map((p) => `? ${p.message}`)];
};

describe('a sentence becomes the rule on the page', () => {
  const cases: [string, string[]][] = [
    ['show the reason when kind of trip is by plane', ['Show Reason only when Kind of trip is By plane | kind != "air"']],
    ['Reason is mandatory if the number of days is more than 5', ['Require Reason when Number of days is more than 5 | days != null and days > 5']],
    // the opposite of a number test also holds while the number is empty
    ['Hide the hotel name unless number of days is more than 1', ['Show Hotel name only when Number of days is more than 1 | not(days != null and days > 1)']],
    ['lock the first day when the reason is empty and the visa is checked', ['Lock First day when Reason is empty and Needs a visa is checked | (reason = null or reason = "") and visa = true']],
    ['require the hotel name when either kind of trip is by train or by plane, and number of days is at least 2',
      ['Require Hotel name when Kind of trip is one of By train, By plane and Number of days is at least 2 | (kind in ("rail", "air")) and (days != null and days >= 2)']],
    ['hide city when stay the night is not checked', ['Hide City when Stay the night is not checked | this.night != true']]
  ];
  for (const [text, want] of cases) it(text, () => expect(read(text)).toEqual(want));

  it('one message may hold several rules', () => {
    const r = read('Show the reason when kind of trip is by car. Lock the hotel name when the visa is checked.');
    expect(r.map((x) => x.split(' | ')[0])).toEqual(['Show Reason only when Kind of trip is By car', 'Lock Hotel name when Needs a visa is checked']);
  });
  it('asks back when two fields fit, and reads the answer', () => {
    const text = 'show the phone when needs a visa is checked';
    const [p] = readSentences(form, text).problems;
    expect(p.choices).toEqual(['Work phone', 'Home phone']);
    expect(read(withChoice(text, p.text, 'Home phone')!)[0]).toContain('Show Home phone only when Needs a visa is checked');
  });
  it('knows a long label in full, although the page shows it shortened', () => {
    const long = 'Name of the person we should call when nobody is at home';
    const r = openForm(JSON.stringify({ type: 'default', components: [{ type: 'textfield', key: 'call', label: long }, { type: 'checkbox', key: 'visa', label: 'Needs a visa' }] }), 'x.form');
    if (!r.ok) throw new Error(r.why);
    const { drafts, problems } = readSentences(r.form, `require ${long.toLowerCase()} only if needs a visa is checked`);
    expect([problems, drafts.map((d) => [d.effect, d.target])]).toEqual([[], [['require', '0']]]);
  });
  it('hides a whole group, tells two equal labels apart by their section, and knows when a field is visible', () => {
    const r = openForm(JSON.stringify({ type: 'default', components: [
      { type: 'checkbox', key: 'visa', label: 'Needs a visa' },
      { type: 'group', label: 'Passport details', components: [{ type: 'textfield', key: 'pass_no', label: 'Number' }] },
      { type: 'group', label: 'Car details', components: [{ type: 'textfield', key: 'plate', label: 'Number' }] },
      { type: 'textfield', key: 'embassy', label: 'Embassy', conditional: { hide: '=visa != true' } }, { type: 'textfield', key: 'note', label: 'Remark' }] }), 'x.form');
    if (!r.ok) throw new Error(r.why);
    const say = (t: string) => { const x = readSentences(r.form, t); return [...x.drafts.map((d) => { const c = draftToChange(r.form, d); return 'change' in c ? `${words(r.form, c.change)} | ${changeBody(r.form, c.change)}` : c.missing; }), ...x.problems.map((p) => `? ${p.choices.join(', ')}`)]; };
    expect(say('show the passport details only when needs a visa is checked')).toEqual(['Show Passport details only when Needs a visa is checked | visa != true']);
    expect(say('require the number in the car details section when needs a visa is checked')).toEqual(['Require Number (plate) when Needs a visa is checked | visa = true']);
    expect(say('lock the remark when the embassy is visible')).toEqual(['Lock Remark when Needs a visa is checked | visa = true']);
    expect(say('require the passport details when needs a visa is checked')[0]).toMatch(/\?|cannot|not required/);
  });
  it('refuses what is not in the form, and a list row read from outside', () => {
    for (const text of ['show the invoice when kind of trip is by plane', 'show the reason when kind of trip is by boat', 'show the reason when it feels right', 'show the reason when stay the night is checked']) {
      const r = readSentences(form, text);
      expect([text, r.drafts.length, r.problems.length > 0]).toEqual([text, 0, true]);
    }
  });
});

describe('the same reader behind "Ask a question"', () => {
  const here = { label: 'the form on this page', fields: getFormFields(SCHEMA) };
  it('knows the options by their labels, and gives every rule of a message', () => {
    const a = answerRule('Show the reason when kind of trip is by plane. Require the hotel name when number of days is at least 2.', here);
    if (a.kind !== 'rule') throw new Error(JSON.stringify(a));
    expect([a, ...(a.next || [])].map((x) => [x.rule.use, x.rule.target, x.rule.body])).toEqual([['hide', 'reason', 'kind != "air"'], ['required', 'hotel', 'days != null and days >= 2']]);
    expect(a.rows.map((r) => r.given)).toContain('kind: "air"');
  });
  it('writes the condition with the real options when only the target is not in the form', () => {
    const a = answerRule('show the file only when kind of trip is by plane or by train', here);
    if (a.kind !== 'rule') throw new Error(JSON.stringify(a));
    expect([a.rule.target, a.rule.body]).toEqual(['file', 'not(kind in ("air", "rail"))']);
    expect(a.rule.notes[0]).toContain('no field called "file"');
  });
  it('still answers a calculation, and an example for fields the form does not have', () => {
    const sum = answerRule('set the total to days * 2', here);
    expect(sum.kind === 'rule' && sum.rule.use).toBe('binding');
    const other = answerRule('hide the invoice when status is closed', here);
    expect(other.kind === 'rule' && other.rule.notes[0]).toContain('example');
  });
});
