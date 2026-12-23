// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { sentenceToRule } from '../../src/assistant/rules';
import { openForm } from '../../src/assistant/formFile';
import { lintForm } from '../../src/assistant/formCheck';
import { ERRORS, SAID, SHOWN, WRONG } from '../../src/pages/homeScenes';
import { READY } from '../../src/own/ready';

const ISSUES = import.meta.glob('../../content/issue/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('the samples on the home page', () => {
  for (const s of SAID) it(`is what Ask answers: ${s.say}`, () => {
    const r = sentenceToRule(s.say);
    if (!r.ok) throw new Error(r.why);
    expect([{ hide: 'Hide', required: 'Required' }[r.rule.use as 'hide'], '=' + r.rule.body]).toEqual([s.key, s.feel]);
  });

  it('are the mistakes that Check finds, in its words', () => {
    const file = openForm(JSON.stringify({ type: 'default', components: [
      { type: 'number', id: 'amount', key: 'amount', label: 'Amount', validate: { min: 10, max: 2 } },
      { type: 'textfield', id: 'phone', key: 'phone', label: 'Phone' },
      { type: 'textfield', id: 'phone', key: 'phone2', label: 'Phone' },
      { type: 'textfield', id: 'code', key: 'code', label: 'Code', validate: { pattern: '/[0-9]+/' } }
    ] }), 'request.form');
    if (!file.ok) throw new Error(file.why);
    const found = lintForm(file.form);
    for (const w of WRONG) {
      const f = found.find((x) => x.message.toLowerCase().startsWith(w.what.toLowerCase().replace(/\.$/, '').slice(0, 26)));
      expect(f, w.what).toBeTruthy();
      expect(JSON.stringify(f)).toContain(w.fix);
    }
  });

  it('are real issues, with their titles', () => {
    for (const e of ERRORS) {
      const text = Object.entries(ISSUES).find(([file]) => file.replace(/^.*\/\d+-|\.md$/g, '') === e.to.replace('/issues/', ''))?.[1];
      expect(text, e.to).toBeTruthy();
      expect(text).toContain(`title: "${e.title}"`);
      expect(text).toContain(`area: ${e.area}`);
      expect(text!.replace(/`/g, '')).toContain(e.symptom.split(' ').slice(0, 2).join(' '));
    }
  });

  it('are ready components that exist', () => { for (const name of SHOWN) expect(READY.map((r) => r.name)).toContain(name); });
});
