/**
 * Guided typing for the rule reader: "what may come next at this position".
 * It walks the text along the reader's own sentence shape
 *     EFFECT field (and field)*  when|only when|unless  field TEST [value]  ((and|or) field TEST [value])*
 * and offers the form's own fields, the tests that fit the field's type and the option labels.
 * A sentence put together from these suggestions is one the reader understands (see guide.test.ts).
 * Free text is still allowed: when the text leaves this shape the list is simply empty.
 */
import { NO_VALUE, type ReaderField } from './ruleReader';

export type SuggestionKind = 'effect' | 'field' | 'when' | 'test' | 'value' | 'join' | 'number' | 'done';
export interface Suggestion { kind: SuggestionKind; /** what the list shows */ label: string; /** what is put into the text (replaces the last `replace` characters) */ insert: string; replace: number }
export interface Guide { complete: boolean; suggestions: Suggestion[]; /** what is expected here, in words */ hint: string }

const EFFECTS = ['Show', 'Hide', 'Require', 'Do not require', 'Lock', 'Disable', 'Enable'];
const WHENS = ['when', 'only when', 'unless', 'if'];
const TESTS: Record<string, [string, 'none' | 'option' | 'options' | 'number' | 'range' | 'date'][]> = {
  choice: [['is', 'option'], ['is not', 'option'], ['is one of', 'options'], ['is empty', 'none'], ['is filled in', 'none']],
  number: [['is more than', 'number'], ['is at least', 'number'], ['is less than', 'number'], ['is at most', 'number'], ['is between', 'range'], ['is', 'number'], ['is empty', 'none'], ['is filled in', 'none']],
  checkbox: [['is checked', 'none'], ['is not checked', 'none']],
  list: [['includes', 'option'], ['does not include', 'option'], ['is empty', 'none'], ['is filled in', 'none']],
  date: [['is in the past', 'none'], ['is in the future', 'none'], ['is before', 'date'], ['is after', 'date'], ['is empty', 'none'], ['is filled in', 'none']],
  text: [['is empty', 'none'], ['is filled in', 'none']]
};
const kindOf = (f: ReaderField) => (f.type === 'select' || f.type === 'radio' ? 'choice' : f.type === 'checklist' || f.type === 'taglist' ? 'list' : f.type === 'datetime' ? 'date' : f.type === 'number' || f.type === 'checkbox' ? f.type : 'text');
/** a label goes in quotes unless it is plain words that mean nothing to the reader */
const RISKY = /\b(?:and|or|not|no|is|are|if|when|then|only|by|in|on|at|of|for|to|has|have|under|over|above|below|before|after|between|than|set|given|filled|empty|selected|checked|one|both|either|neither|else|otherwise|unless|until|i|this|that|it|me|my|you|need|show|hide|make|still|already|up|down|off|true|false|yes|a|an|the|none|other|sure|more|less|most|least)\b|[^a-z0-9 ]/;
const write = (label: string) => (RISKY.test(label.toLowerCase()) ? `"${label}"` : label);

export function nextWords(text: string, fields: ReaderField[]): Guide {
  const named = fields.filter((f) => f.label);
  const lower = text.replace(/\s+/g, ' ').replace(/^ /, '').toLowerCase();
  let at = 0;
  const rest = () => lower.slice(at);
  /** the longest of `items` that the text continues with, followed by a space */
  const take = <T>(items: T[], say: (x: T) => string[]): T | null => {
    let best: { x: T; n: number } | null = null;
    for (const x of items) for (const s of say(x)) { const w = s.toLowerCase() + ' '; if (rest().startsWith(w) && (!best || w.length > best.n)) best = { x, n: w.length }; }
    if (best) at += best.n;
    return best ? best.x : null;
  };
  const offer = (kind: SuggestionKind, labels: [string, string][], hint: string, more: Suggestion[] = []): Guide => {
    const typed = rest();
    const fits = labels.filter(([label, insert]) => insert.toLowerCase().startsWith(typed) || label.toLowerCase().startsWith(typed) || (typed.length > 1 && label.toLowerCase().split(' ').some((w) => w.startsWith(typed))));
    return { complete: false, hint, suggestions: [...fits.map(([label, insert]) => ({ kind, label, insert: insert + ' ', replace: typed.length })), ...(typed ? [] : more)] };
  };
  const fieldSay = (f: ReaderField) => [`"${f.label}"`, f.label!];
  const fieldList = (fs: ReaderField[]): [string, string][] => fs.map((f) => [f.label!, write(f.label!)]);
  /** "the" and "my" before a field are read over */
  const takeField = (fs: ReaderField[]) => { const f = take(fs, fieldSay); const the = !f && rest().match(/^(?:the|my|this) /); if (!the) return f; at += the[0].length; return take(fs, fieldSay); };
  const optionSay = (o: { label: string }) => [`"${o.label}"`, o.label];

  const effect = take(EFFECTS, (e) => [e]);
  if (!effect) return offer('effect', EFFECTS.map((e) => [e, e]), 'Start with what should happen.');
  const targets: ReaderField[] = [];
  const able = effect === 'Show' || effect === 'Hide' ? named : named.filter((f) => !NO_VALUE.has(f.type));
  for (;;) {
    const left = able.filter((x) => !targets.includes(x));
    const f = takeField(left);
    if (!f) return offer('field', fieldList(left), 'Which field?');
    targets.push(f);
    if (!take(['and'], (x) => [x])) break;
  }
  if (!take(WHENS, (w) => [w])) return offer('when', [...WHENS.map((w) => [w, w] as [string, string]), ['and (one more field)', 'and']], 'When?');
  const sources = named.filter((f) => !NO_VALUE.has(f.type) && !targets.includes(f) && !(f.list && !targets.every((t) => t.list === f.list)));
  let joined: string | null = null;
  for (;;) {
    const f = takeField(sources);
    if (!f) return offer('field', fieldList(sources), 'Which field decides it?');
    const tests = TESTS[kindOf(f)];
    const test = take(tests, (t) => [t[0]]);
    // "is" is also the start of "is not", "is empty" …: keep offering those while nothing follows
    if (!test) return offer('test', tests.map((t) => [t[0], t[0]]), `What about "${f.label}"?`);
    const [, wants] = test;
    const options = f.options || [];
    if (wants === 'option' || wants === 'options') {
      if (!take(options, optionSay)) return offer('value', options.map((o) => [o.label, write(o.label)]), 'Which option?');
      if (wants === 'options') {
        const more = (): Guide | null => { while (rest().startsWith(', ')) { at += 2; if (!take(options, optionSay)) return offer('value', options.map((o) => [o.label, write(o.label)]), 'Which option?'); } return null; };
        const m = more();
        if (m) return m;
      }
    } else if (wants === 'number' || wants === 'range') {
      const num = () => { const m = rest().match(/^-?\d+(?:\.\d+)? /); if (m) at += m[0].length; return !!m; };
      const ask = (hint: string): Guide => ({ complete: false, hint, suggestions: /^-?[\d.]*$/.test(rest()) ? [{ kind: 'number', label: 'a number', insert: '', replace: 0 }] : [] });
      if (!num()) return ask('Type a number.');
      if (wants === 'range') { if (!take(['and'], (x) => [x])) return offer('join', [['and', 'and']], 'Up to which number?'); if (!num()) return ask('Type the upper number.'); }
    } else if (wants === 'date') {
      const dates = sources.filter((x) => x.type === 'datetime' && x !== f);
      if (!take(['today'], (x) => [x]) && !takeField(dates)) return offer('field', [...fieldList(dates), ['today', 'today']], 'Before or after what?');
    }
    const joins: string[] = joined ? [joined] : ['and', 'or'];
    const j: string | null = take(joins, (x) => [x]);
    if (!j) {
      const typed = rest();
      const fits = joins.filter((x) => x.startsWith(typed));
      if (typed && !fits.length) return { complete: false, hint: '', suggestions: [] };
      return { complete: !typed, hint: 'This is a whole rule. Add more with and / or, or stop here.', suggestions: [...fits.map((x) => ({ kind: 'join' as const, label: x, insert: x + ' ', replace: typed.length })), ...(typed ? [] : [{ kind: 'done' as const, label: 'done', insert: '', replace: 0 }])] };
    }
    joined = j; // and / or are not mixed: the reader would have to ask which parts belong together
  }
}

/** The text after a suggestion was picked. */
export const applySuggestion = (text: string, s: Suggestion) => { const t = text.replace(/\s+/g, ' ').replace(/^ /, ''); return (s.replace ? t.slice(0, t.length - s.replace) : t.length && !t.endsWith(' ') ? t + ' ' : t) + s.insert; };
