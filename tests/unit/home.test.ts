import { describe, expect, it } from 'vitest';
import { sentenceToRule } from '../../src/assistant/rules';
import { SAID } from '../../src/pages/Home';

describe('the samples on the home page', () => {
  for (const s of SAID) it(`is what Ask answers: ${s.say}`, () => {
    const r = sentenceToRule(s.say);
    if (!r.ok) throw new Error(r.why);
    expect([{ hide: 'Hide', required: 'Required' }[r.rule.use as 'hide'], '=' + r.rule.body]).toEqual([s.key, s.feel]);
  });
});
