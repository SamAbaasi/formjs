import { describe, expect, it } from 'vitest';
import { answerCheck, checkTopic, wantsCheck } from '../../src/assistant/askCheck';
import { reply, type Answer } from '../../src/assistant/ask';
import { openForm, readerFields, rowsFor, type OpenForm } from '../../src/assistant/formFile';
import { bothSides } from '../../src/feel/bothSides';
import { autoCases } from '../../src/feel/playground';
import { startsOwnServer } from '../../scripts/contribute/check-page.mjs';

const open = (components: any[]): OpenForm => { const r = openForm(JSON.stringify({ type: 'default', components }), 'trip.form'); if (!r.ok) throw new Error(r.why); return r.form; };
const priority = { type: 'select', key: 'priority', label: 'Priority', values: ['Lowest', 'Low', 'Medium', 'High', 'Urgent', 'Critical'].map((label) => ({ label, value: label.toLowerCase() })) };
const phone = { type: 'textfield', key: 'phone', label: 'Phone', conditional: { hide: '=priority != "critical"' }, validate: { required: true } };
const name = { type: 'textfield', key: 'name', label: 'Name', validate: { required: true } };
const form = open([priority, phone, name, { type: 'button', key: 'go', label: 'Send', action: 'submit' }]);
const say = async (q: string, f: OpenForm | null = form) => (await reply(q, f && { label: f.name, fields: readerFields(f) as any }, { rules: [] }, f)).a as Answer & { md: string; check?: any };

describe('questions for the check', () => {
  it.each([
    ['Analyze this form and tell me why the Submit button is disabled', 'why'], ["why can't I submit?", 'why'], ['what stops the form from being sent?', 'why'], ['the submit button does not work', 'why'],
    ['write test cases for my form', 'tests'], ['make tests', 'tests'], ['check my form', 'mistakes'], ['please review this form', 'mistakes'], ['what is wrong with my form?', 'mistakes'], ['are there conflicts in my rules?', 'mistakes'],
    ['does my form run in plain Form.js?', 'plain'], ['does this form need the extension?', 'plain'],
    // about Form.js in general, a greeting, a rule
    ['how do I submit a form?', null], ['what is FEEL?', null], ['hide the phone when priority is low', null], ['can Form.js run in Camunda?', null], ['how do I validate an email?', null]
  ])('%s → %s', (q, topic) => { expect(checkTopic(q)).toBe(topic); });
  it.each([['چرا فرم ارسال نمیشه؟', 'why'], ['فرم من رو چک کن', 'mistakes'], ['برای قانون‌ها تست بنویس', 'tests'], ['سلام', null], ['وقتی اولویت بالا بود تلفن را مخفی کن', null]])('%s → %s', (q, topic) => { expect(checkTopic(q, true)).toBe(topic); });

  it('are answered about the opened form, with the place to see more', async () => {
    const why = await say("why can't I submit?");
    expect([why.kind, why.check]).toEqual(['say', { tab: 'why', at: '3' }]);
    expect(why.md).toContain('does not lock a Submit button because of errors');
    expect(why.md).toContain('- Name: Field is required.');
    expect(why.md).not.toContain('Phone');
    expect((await say('check my form')).md).toBe('I found no mistake in **trip.form**, and no rules that work against each other.');
    expect((await say('make tests')).md).toContain('I made 2 test cases');
    expect((await say('does my form need the extension?')).md).toContain('known to plain Form.js');
    expect(await say('why is the phone hidden?')).toMatchObject({ kind: 'say', check: { tab: 'why', at: '1' } });
    // nothing found: the button does not promise a repair
    expect((await say('فرم من رو چک کن')).check).toEqual({ tab: 'mistakes', clean: true });
    expect((await say('check my form', open([{ ...name, validate: { minLength: 9, maxLength: 2 } }]))).check).toEqual({ tab: 'mistakes' });
  });
  it('lead to the Check page while no form is open, and only when that is what was asked', async () => {
    expect(await say('check my form', null)).toMatchObject({ kind: 'say', check: { tab: 'mistakes' } });
    expect((await say('write test cases for my form', null)).check).toEqual({ tab: 'tests' });
    expect((await say('فرم من رو چک کن', null)).check).toEqual({ tab: 'mistakes' });
    for (const q of ['I get an error in my form: Cannot read properties of undefined', 'how do I validate an email?', 'how do I test a form?', 'why is my field disabled?', 'hide the phone when priority is low']) expect([q, wantsCheck(q)]).toEqual([q, null]);
  });
  it('shows text from a file as text', async () => {
    const bad = open([{ ...name, label: '<img src=x onerror=alert(1)>', validate: { min: 'x', required: true, pattern: '[' } }]);
    for (const t of ['mistakes', 'why', 'tests', 'plain'] as const) expect((await answerCheck(t, bad)).md).not.toContain('<img');
  });
  it('voice and text are answered apart', async () => { expect((await say('is my voice sent to Google?', null)).md).toContain('This page never gets the sound'); });
});

describe('the table of an answer', () => {
  it('has the case in which the field is shown and the one in which it is hidden', async () => {
    const a = await say('show the name only when priority is critical');
    const rows = (a as any).rows as { given: string; result: string }[];
    expect(rows.length).toBeLessThanOrEqual(6);
    expect(rows.find((r) => r.given === 'priority: "critical"')?.result).toMatch(/shown/);
    expect(rows.some((r) => /hidden/.test(r.result))).toBe(true);
  });
  it('tries the values a rule names, whatever their place or size', () => {
    const f = (type: string, options?: string[]) => [{ key: 'x', label: 'X', type, options }] as any;
    const values = (rule: string, fields: any) => autoCases(rule, fields).map((c) => c.data.x);
    expect(values('=x > 1000', f('number'))).toEqual([null, 999, 1000, 1001]);
    expect(values('=x = "abc"', f('textfield'))).toEqual(['', 'abc', 'text', null]);
    expect(values('=x = "f"', f('select', ['a', 'b', 'c', 'd', 'e', 'f']))).toEqual(['a', 'b', 'c', 'f', '', null]);
    expect(values('=x = null', f('select', ['a', 'b', 'c', 'd', 'e', 'f']))).toEqual(['a', 'b', 'c', 'd', '', null]);
  });
  it('keeps every result when it is cut', () => {
    expect(bothSides([1, 2, 3, 4, 5, 6, 7, 8], (n) => n > 7, 3)).toEqual([1, 2, 8]);
    expect(bothSides([1, 2], () => 0, 3)).toEqual([1, 2]);
    expect(bothSides([1, 2, 3, 4], (n) => n, 2)).toEqual([1, 2]);
  });
  it('so does the table of a rule that is being built', () => {
    const many = open([priority, { ...priority, key: 'b', label: 'B' }, { type: 'textfield', key: 't', label: 'T' }]);
    const part = (key: string) => ({ key, op: 'is one of', value: ['lowest', 'low', 'medium', 'high'] });
    const rows = rowsFor(many, { effect: 'hide', target: '2', join: 'and', parts: [part('0'), part('1')] } as any, { test: (_b, d: any) => d.priority === 'high' && d.b === 'high', value: () => null }, 12);
    expect([rows.length, rows.filter((r) => r.on).length]).toEqual([12, 1]);
  });
});

describe('the button for VS Code', () => {
  const link = (o: object) => `vscode:mcp/install?${encodeURIComponent(JSON.stringify(o))}`;
  const own = { name: 'formjs', command: 'npx', args: ['-y', 'https://samabaasi.github.io/formjs/mcp/formjs-field-guide.tgz#0.2.0'] };
  it('may start this server and nothing else', () => {
    expect(startsOwnServer(link(own))).toBe(true);
    for (const o of [{ ...own, command: 'sh' }, { ...own, env: { A: '1' } }, { ...own, args: ['-y', 'https://example.com/x.tgz#1.0.0'] }, { ...own, args: [...own.args, '--x'] }]) expect(startsOwnServer(link(o))).toBe(false);
    for (const h of ['vscode:mcp/install?x', 'vscode:extension/a.b', 'javascript:alert(1)']) expect(startsOwnServer(h)).toBe(false);
  });
});
