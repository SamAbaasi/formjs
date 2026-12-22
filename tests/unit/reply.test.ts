import { unguarded } from '../../src/assistant/about';
import { holds } from '../../src/assistant/ruleReader';
import { describe, expect, it } from 'vitest';
import { openForm, readerFields, sourcesFor } from '../../src/assistant/formFile';
import { reply } from '../../src/assistant/ask';

const open = (components: unknown[]) => { const r = openForm(JSON.stringify({ type: 'default', id: 'trip', components }), 'trip.form'); if (!r.ok) throw new Error(r.why); return r.form; };
const form = open([
  { type: 'select', key: 'kind', label: 'Kind of trip', values: [{ label: 'By plane', value: 'air' }, { label: 'By train', value: 'rail' }] },
  { type: 'number', key: 'days', label: 'Number of days' }, { type: 'checkbox', key: 'visa', label: 'Needs a visa' },
  { type: 'textfield', key: 'reason', label: 'Reason', conditional: { hide: '=kind != "air"' } },
  { type: 'textfield', key: 'hotel', label: 'Hotel <b>*name*</b>', validate: { required: true } },
  { type: 'textfield', key: 'work_phone', label: 'Work phone' }, { type: 'textfield', key: 'home_phone', label: 'Home phone' }
]);
const ctx = { label: form.name, fields: readerFields(form).filter((x) => sourcesFor(form).some((s) => s.name === x.key)) };
const say = async (...messages: string[]) => { let r = await reply(messages[0], ctx, undefined, form); for (const m of messages.slice(1)) r = await reply(m, ctx, r.talk, form); return r.a as any; };

describe('a conversation in Ask', () => {
  it('goes on from the last rule', async () => {
    const a = await say('require the home phone when kind of trip is by plane', 'also when number of days is more than 5', 'no, make it read only instead');
    expect([a.kind, a.rule.use, a.rule.target, a.rule.body]).toEqual(['rule', 'readonly', 'home_phone', 'kind = "air" or (days != null and days > 5)']);
    expect(a.lead).toBe('Changed:');
  });
  it('asks back, takes the answer in words, and gives the choices as whole messages', async () => {
    const q = await say('lock the phone when needs a visa is checked');
    expect(q.picks.map((p: any) => p.label)).toEqual(['Work phone', 'Home phone']);
    expect((await say('lock the phone when needs a visa is checked', 'the home one')).rule.target).toBe('home_phone');
    expect((await say(q.picks[0].say)).rule.target).toBe('work_phone');
  });
  it('hands "add it" and "undo" to the panel', async () => {
    expect(await say('lock the home phone when needs a visa is checked', 'yes, add it')).toEqual({ kind: 'add' });
    expect(await say('undo')).toEqual({ kind: 'undo' });
  });
  it('knows the form', async () => {
    expect((await say('what rules are there?')).md).toContain('has 1 rule');
    expect((await say('when is the reason hidden?')).md.replace(/["\\]/g, '')).toBe('Hide Reason when Kind of trip is not By plane');
    expect((await say('which fields are there?')).md).toContain('7 fields');
    expect((await say('why is the hotel name required?')).md).toContain('switch in the form');
    expect((await say('when is the home phone hidden?')).md).toContain('No rule does that');
  });
  it('shows labels of a file as text only', async () => {
    const md = (await say('which fields are there?')).md as string;
    expect(md).not.toContain('<b>');
  });
  it('answers small talk, and says what it is', async () => {
    expect((await say('hello')).md).toContain('Tell me what a field should do');
    expect((await say('are you an AI?')).md).toContain('not a language model');
  });
});

describe('values and options', () => {
  it('reads a value for the opened form, and adds nothing by itself', async () => {
    const a = await say('set reason to "none" when needs a visa is checked');
    expect([a.kind, a.card.property, a.card.key, a.card.expression, a.card.status]).toEqual(['card', 'value', 'feelExpression', '=if visa = true then "none" else null', 'ok']);
    expect(await say('set reason to "none" when needs a visa is checked', 'yes, add it')).toEqual({ kind: 'add' });
  });
  it('offers only some options', async () => {
    const a = await say('offer only By train in kind of trip when needs a visa is checked');
    expect(a.card.property).toBe('options');
    expect(a.card.expression).toBe('=if visa = true then [{label: "By train", value: "rail"}] else [{label: "By plane", value: "air"}, {label: "By train", value: "rail"}]');
  });
  it('says what is wrong instead of guessing', async () => {
    const a = await say('set number of days to "many" when needs a visa is checked');
    expect(a.kind).toBe('unknown');
  });
  it('a condition stays a condition', async () => {
    expect((await say('lock the hotel name when needs a visa is checked')).kind).not.toBe('card');
  });
});

describe('in Persian', () => {
  it('answers in Persian, with the same rule', async () => {
    const r = await reply('«Reason» را اجباری کن وقتی «Needs a visa» تیک خورده باشد', ctx, undefined, form);
    const a = r.a as any;
    expect(r.fa).toBe(true);
    expect([a.kind, a.rule.use, a.rule.target, a.rule.body]).toEqual(['rule', 'required', 'reason', 'visa = true']);
    expect(a.rows.map((x: any) => x.result)).toContain('اجباری است');
  });
});

describe('a guard against null', () => {
  it('is not said to people, and means the same', () => {
    const more = { field: 'days', op: 'gt' as const, value: 3 };
    expect(unguarded({ and: [{ field: 'days', op: 'filled' }, more] })).toEqual(more);
    for (const days of [null, 0, 3, 4]) expect(holds({ and: [{ field: 'days', op: 'filled' }, more] }, { days })).toBe(holds(more, { days }));
    const two = { and: [{ field: 'reason', op: 'filled' as const }, more] };
    expect(unguarded(two)).toEqual(two);
  });
});
