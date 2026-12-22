import { describe, expect, it } from 'vitest';
import { follow, type Talk } from '../../src/assistant/talk';
import { describeRule, readRequest, type ReadRule, type ReaderField } from '../../src/assistant/ruleReader';

const F: ReaderField[] = [
  { key: 'kind', label: 'Kind of trip', type: 'select', options: [{ label: 'By plane', value: 'air' }, { label: 'By train', value: 'rail' }, { label: 'By car', value: 'road' }] },
  { key: 'days', label: 'Number of days', type: 'number' }, { key: 'visa', label: 'Needs a visa', type: 'checkbox' },
  { key: 'reason', label: 'Reason', type: 'textfield' }, { key: 'hotel', label: 'Hotel name', type: 'textfield' },
  { key: 'work_phone', label: 'Work phone', type: 'textfield' }, { key: 'home_phone', label: 'Home phone', type: 'textfield' },
  { key: 'status', label: 'Status', type: 'radio', options: [{ label: 'Open', value: 'open' }, { label: 'Closed', value: 'closed' }, { label: 'On hold', value: 'hold' }] }
];
const say = (r: ReadRule) => describeRule(r, F).replace(/"/g, '');
/** Says the sentences one after the other, the way the panel does. */
function talkOf(...said: string[]) {
  let talk: Talk = { rules: [] };
  let out: string[] = [];
  for (const s of said) {
    const f = follow(s, talk, F);
    if (f?.kind === 'rules') { talk = { rules: f.rules }; out = f.rules.map(say); continue; }
    if (f) { out = [f.kind === 'choose' ? `? ${f.picks.map((p) => p.label).join(' | ')}` : f.kind === 'say' ? `! ${f.text}` : f.kind]; continue; }
    const r = readRequest(s, F);
    const p = r.problems[0];
    talk = r.rules.length ? { rules: r.rules } : { rules: talk.rules, ...(p?.choices?.length ? { open: { sentence: s, text: p.text, choices: p.choices } } : {}) };
    out = r.rules.length ? r.rules.map(say) : [`new ${p?.kind}`];
  }
  return out;
}
const FIRST = 'show the reason when kind of trip is by plane';

describe('a conversation about one rule', () => {
  const cases: [string, string[], string[]][] = [
    ['one more case', [FIRST, 'also when number of days is more than 5'], ['Show Reason only when Kind of trip is By plane or Number of days is more than 5']],
    ['a narrower rule', [FIRST, 'but only if needs a visa is checked'], ['Show Reason only when Kind of trip is By plane and Needs a visa is checked']],
    ['another option, without its field', [FIRST, 'or by train'], ['Show Reason only when Kind of trip is By plane or Kind of trip is By train']],
    ['an exception', [FIRST, 'unless the status is closed'], ['Show Reason only when Kind of trip is By plane and Status is not Closed']],
    ['and when: asks which one', [FIRST, 'and when needs a visa is checked'], ['? Both must be true | One is enough']],
    ['the same for another field', [FIRST, 'the same for the hotel name'], ['Show Hotel name only when Kind of trip is By plane']],
    ['the same for two', [FIRST, 'do the same with hotel name and home phone please'], ['Show Hotel name only when Kind of trip is By plane', 'Show Home phone only when Kind of trip is By plane']],
    ['too', [FIRST, 'hotel name too'], ['Show Hotel name only when Kind of trip is By plane']],
    ['asks which phone', [FIRST, 'same for the phone'], ['? Work phone | Home phone']],
    ['another effect', [FIRST, 'no, make it required instead'], ['Require Reason when Kind of trip is By plane']],
    ['one more rule for it', [FIRST, 'and lock it when the status is closed'], ['Lock Reason when Status is Closed']],
    ['the opposite', [FIRST, 'no, the other way round'], ['Hide Reason when Kind of trip is By plane']],
    ['a wrong value', [FIRST, 'no, by train'], ['Show Reason only when Kind of trip is By train']],
    ['a wrong value, both named', [FIRST, 'I meant by car, not by plane'], ['Show Reason only when Kind of trip is By car']],
    ['a wrong number', ['hide the hotel name when number of days is less than 2', 'change 2 to 3'], ['Hide Hotel name when Number of days is less than 3']],
    ['a wrong target', [FIRST, 'hotel name instead of reason'], ['Show Hotel name only when Kind of trip is By plane']],
    ['a new condition', [FIRST, 'no, when number of days is more than 5'], ['Show Reason only when Number of days is more than 5']],
    ['three steps', [FIRST, 'or by train', 'the same for hotel name', 'actually make it required'], ['Require Hotel name when Kind of trip is By plane or Kind of trip is By train']],
    ['add', [FIRST, 'yes, add it to my form'], ['add']],
    ['take back', [FIRST, 'never mind'], ['undo']],
    ['a new request is not a follow-up', [FIRST, 'lock the hotel name when the status is on hold'], ['Lock Hotel name when Status is On hold']]
  ];
  for (const [name, said, want] of cases) it(name, () => expect(talkOf(...said)).toEqual(want));
});

describe('the answer to a question back', () => {
  const ASK = 'hide the phone when the status is closed';
  const cases: [string, string[]][] = [
    ['home phone', ['Hide Home phone when Status is Closed']], ['the second one', ['Hide Home phone when Status is Closed']], ['the work one', ['Hide Work phone when Status is Closed']],
    ['both', ['Hide Work phone when Status is Closed', 'Hide Home phone when Status is Closed']], ['neither', ['! Then say the rule again, with the name as it is written on the form.']]
  ];
  for (const [text, want] of cases) it(text, () => expect(talkOf(ASK, text)).toEqual(want));
});

describe('what it does not take for a follow-up', () => {
  for (const s of ['what is FEEL?', 'how do I hide a field?', 'and what is a unary test', 'write me a poem', 'no idea'])
    it(s, () => { const [out] = talkOf(FIRST, s); expect(out.startsWith('new') || out.startsWith('!'), out).toBe(true); });
});
