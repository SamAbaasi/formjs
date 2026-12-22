import { describe, expect, it } from 'vitest';
import fixture from './fixtures/assistant-rules.json';
import { repairFeel, sentenceToRule } from '../../src/assistant/rules';
import { playgroundContext, runPlayground, type PlaygroundField } from '../../src/feel/playground';
import { toBoolean } from '../../src/formjs/feel/engine';
import { validateFeel } from '../../src/formjs/tools';

const fields = fixture.fields as PlaygroundField[];
const VALUES: Record<string, unknown[]> = {
  priority: ['low', 'high', 'critical', null], status: ['open', 'closed', null], visitor_count: [null, 0, 5, 7, 10, 11], reasons: [null, [], ['Other'], ['Busy', 'Other'], ['Too far']],
  approved: [true, false, null], phone: [null, '', '555'], due_date: [null, '2020-01-01', '2099-01-01'], comment: [null, '', 'x'], quantity: [null, 0, 3], price: [null, 0, 20]
};
/** same outcome for every combination of the fields either rule reads */
function same(a: string, b: string, use: string) {
  const read = Object.keys(VALUES).filter((k) => new RegExp(`\\b${k}\\b`).test(a + ' ' + b));
  let rows: Record<string, unknown>[] = [{}];
  for (const k of read) rows = rows.flatMap((r) => VALUES[k].map((v) => ({ ...r, [k]: v })));
  return rows.every((data) => {
    const ctx = playgroundContext(data, fields);
    const [x, y] = [a, b].map((e) => { const r = runPlayground('=' + e, ctx, fields); return !r.ok ? 'error' : use === 'binding' ? r.value : toBoolean(r.value); });
    return Object.is(x, y);
  });
}

for (const set of ['dev', 'holdout'] as const) {
  describe(`sentences to rules (${set})`, () => {
    for (const [sentence, use, feel] of fixture[set]) {
      it(sentence, () => {
        const r = sentenceToRule(sentence, fields);
        expect(r.ok, r.ok ? '' : r.why).toBe(true);
        if (!r.ok) return;
        expect(r.rule.use).toBe(use);
        const check = validateFeel('=' + r.rule.body, fields);
        expect([...check.errors, ...check.warnings], r.rule.body).toEqual([]);
        expect(same(r.rule.body, feel, use), `${r.rule.body}  should behave like  ${feel}`).toBe(true);
      });
    }
  });
}

describe('what it does not understand', () => {
  for (const sentence of fixture.refuse) it(`refuses: ${sentence}`, () => expect(sentenceToRule(sentence, fields).ok).toBe(false));
  it('names a value that is not an option instead of hiding it', () => {
    const r = sentenceToRule('hide comment when priority is urgent', fields);
    expect(r.ok && r.rule.notes.join(' ')).toContain('"urgent" is not one of the options of priority: low, high, critical');
  });
  it('without a form it guesses keys and says so', () => {
    const r = sentenceToRule('show the reason when request type is other');
    expect(r.ok && r.rule.body).toBe('request_type != "other"');
    expect(r.ok && r.rule.notes.join(' ')).toContain('guessed');
  });
});

describe('repairs JavaScript habits and known traps', () => {
  for (const [bad, good] of [
    ['priority == "critical" && status != "closed"', 'priority = "critical" and status != "closed"'],
    ['priority not in ("low", "high")', 'not(priority in ("low", "high"))'],
    ["status === 'closed' || approved", 'status = "closed" or approved'],
    ['reasons.includes("Other")', 'list contains(reasons, "Other")'],
    ['status = "a == b"', 'status = "a == b"']
  ]) it(bad, () => expect(repairFeel(bad)).toBe(good));
});

it.each([['Hide the comment when status is closed', 'status = "closed"'], ['Show the note when analysis is open', 'analysis != "open"']])('keeps the last letter of a field it does not know: %s', (sentence, rule) => {
  const result = sentenceToRule(sentence);
  expect(result.ok ? result.rule.body : result.why).toContain(rule);
});
