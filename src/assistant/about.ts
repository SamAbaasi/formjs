/** Questions about the form itself, and the few words that belong to any conversation. */
import { componentAt, nameIn, nameOf, rulesIn, sourcesFor, type FormField, type OpenForm } from './formFile';
import { feelToCond } from './feelToCond';
import { wordsOf } from './formSentence';
import { describeRule, readRequest, type Cond, type Effect, type ReaderField } from './ruleReader';
import { clean, makeRule } from './talk';

const EFFECT: Record<string, Effect> = { 'conditional.hide': 'hide', requiredExpression: 'require', readonly: 'lock', readonlyExpression: 'lock', disabledExpression: 'disable' };
const DOES: Record<string, string> = { hide: 'hidden', require: 'required', lock: 'read only', disable: 'disabled' };

const SMALL: [RegExp, string][] = [
  [/^(?:hi|hello|hey|hey there|hi there|good (?:morning|afternoon|evening)|salam|salaam)$/i, 'Hello! Tell me what a field should do and when, for example: "require the phone when priority is high". You can also ask me about Form.js.'],
  [/^(?:thanks|thank you|thx|great,? thanks|thanks a lot|thank you (?:so|very) much|perfect,? thanks?)$/i, 'You are welcome. Tell me the next rule when you are ready.'],
  [/^(?:are you (?:an? )?(?:ai|bot|robot|chat ?gpt|human|language model|llm)|who are you|what are you|is this (?:an? )?ai)\??$/i, 'I am a small program inside this page, not a language model. I know the fields of your form, FEEL and this guide. What you type is not sent anywhere.'],
  [/\b(?:voice|microphone|mic|speech|sound|recording)\b.*\b(?:sent|send|stored?|saved?|recorded|private|privacy|google|go|goes)\b|\b(?:send|store|record|save)\b.*\b(?:voice|speech)\b/i, 'Your voice is handled apart from what you type. Your browser turns speech into text, and most browsers send the sound to a speech service for that: Chrome to Google. This page never gets the sound, only the text. It starts only when you press the microphone. What you type is not sent anywhere.'],
  [/^(?:help|what can (?:you|i) (?:do|say|ask)(?: here)?|how does this work|how do i use (?:this|you)|what now)\??$/i, 'Say a rule: "show the reason when status is closed". Go on from there: "also when …", "the same for the comment", "make it required instead", "undo". Ask about your form: "what rules are there?", "when is the reason hidden?". Or paste a FEEL expression and I check it.']
];
/** Labels come from a file of the reader: they are shown as text, never as Markdown or HTML. */
export const plain = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!).replace(/([\\*_`[\]#|~])/g, '\\$1');
const code = (s: string) => `\`${s.replace(/`/g, "'").replace(/\s+/g, ' ')}\``;
export const smallTalk = (text: string): string | null => SMALL.find(([re]) => re.test(clean(text)))?.[1] ?? null;

/** "x is filled in and x is more than 3" says the same as "x is more than 3": the guard is for FEEL, not for people. */
export function unguarded(c: Cond): Cond {
  if ('or' in c) return { or: c.or.map(unguarded) };
  if ('not' in c) return { not: unguarded(c.not) };
  if (!('and' in c)) return c;
  const all = c.and.map(unguarded);
  const rest = all.filter((x) => !('op' in x && x.op === 'filled' && all.some((y) => 'op' in y && y.field === x.field && ['eq', 'gt', 'ge', 'lt', 'le'].includes(y.op))));
  return rest.length === 1 ? rest[0] : { and: rest };
}

/** Every rule of the form in words, where it is a plain condition; otherwise the expression itself. */
function rulesInWords(form: OpenForm) {
  const { fields, at } = wordsOf(form);
  const keyOf = new Map([...at].map(([k, v]) => [v, k]));
  return rulesIn(form).map((r) => {
    const effect = EFFECT[r.key];
    const sources = sourcesFor(form, r.field);
    const reader = (name: string): ReaderField | null => { const s = sources.find((x) => nameIn(x, r.field) === name); return s ? fields.find((f) => f.key === keyOf.get(s.at)) || null : null; };
    const c = effect ? feelToCond(r.expression, reader) : { skip: '' };
    const said = effect && !('skip' in c) ? describeRule(makeRule(keyOf.get(r.field.at)!, effect, unguarded(c)), fields) : null;
    const reads = sources.filter((s) => { const n = nameIn(s, r.field)!; return new RegExp(`(^|[^\\w.])${n.replace(/[.$]/g, '\\$&')}(?![\\w])`).test(r.expression); });
    return { ...r, effect, said, reads };
  });
}

/** "why is the phone hidden": the name of the field, and what is asked about it. */
const whyAsked = (t: string) => {
  return t.match(/^(?:when|why|under what condition|in which case)s? (?:is|are|does|do|will|would|can|can't|isn't|don't|doesn't)(?:n't)? (?:i (?:not )?(?:see|edit|change) )?(.+?)(?: (?:be |get |become |not )*(hidden|visible|shown|show|appear|disappear|there|required|mandatory|optional|locked|read ?only|disabled|enabled|editable|greyed out|grayed out))?$/i)
    || t.match(/^what (?:decides|controls|changes|affects|happens to|hides|locks|shows|is wrong with) (.+?)()$/i);
};
/** The field of the opened form that such a question is about. */
export function askedField(text: string, form: OpenForm): string | undefined {
  const asked = whyAsked(clean(text).replace(/\?+$/, '').trim());
  return asked ? fieldIn(asked[1], form)?.at : undefined;
}

const LIMIT = 12;
/** An answer about the opened form, or null when the question is about something else. */
export function aboutForm(text: string, form: OpenForm | null): string | null {
  if (!form) return null;
  const t = clean(text).replace(/\?+$/, '').trim();
  const name = `**${plain(form.name)}**`;
  const label = (f: FormField) => plain(nameOf(form, f));
  if (/^(?:what|which|list|show|show me|tell me|give me)?\b.*\bfields\b.*$/i.test(t) && /^(?:what|which|list|show|tell|give|how many)\b/i.test(t) && !/\b(?:when|if)\b/i.test(t)) {
    const list = form.fields.filter((f) => f.key);
    return `${name} has ${list.length} fields: ${list.slice(0, 25).map(label).join(', ')}${list.length > 25 ? ` and ${list.length - 25} more` : ''}.`;
  }
  const rules = rulesInWords(form);
  const words = (r: (typeof rules)[number]) => (r.said ? plain(r.said) : `${label(r.field)}: ${code(r.expression)}`);
  const line = (r: (typeof rules)[number]) => `- ${words(r)}`;
  if (/^(?:what|which|list|show|show me|tell me|explain|how many)\b.*\b(?:rules?|logic|conditions?)\b/i.test(t) && !/\b(?:when|if)\b/i.test(t) || /^explain (?:my|this|the) form$/i.test(t)) {
    const about = fieldIn(t.replace(/^.*?\b(?:for|on|about|of)\b/i, ''), form);
    const some = about ? rules.filter((r) => r.field.at === about.at || r.reads.includes(about)) : rules;
    if (!some.length) return about ? `No rule changes ${label(about)}, and no rule reads it.` : `${name} has no rules yet. Tell me the first one.`;
    return `${about ? `${some.length} ${some.length === 1 ? 'rule has' : 'rules have'} to do with ${label(about)}` : `${name} has ${some.length} ${some.length === 1 ? 'rule' : 'rules'}`}:\n\n${some.slice(0, LIMIT).map(line).join('\n')}${some.length > LIMIT ? `\n- and ${some.length - LIMIT} more; the Check page lists all of them` : ''}`;
  }
  const asked = whyAsked(t);
  if (asked) {
    const f = fieldIn(asked[1], form);
    if (!f) return null;
    const word = (asked[2] || '').toLowerCase();
    const kind: Effect | null = /hidden|visible|show|appear|there/.test(word) ? 'hide' : /required|mandatory|optional/.test(word) ? 'require' : /lock|read|edit|grey|gray/.test(word) ? 'lock' : /disabled|enabled/.test(word) ? 'disable' : null;
    const own = rules.filter((r) => r.field.at === f.at && (!kind || r.effect === kind || (kind === 'lock' && r.effect === 'disable')));
    if (own.length) return own.map(words).join('\n\n');
    const c = componentAt(form.schema, f.at);
    const always = kind === 'require' ? c?.validate?.required === true : kind === 'lock' ? c?.readonly === true || c?.disabled === true : kind === 'disable' ? c?.disabled === true : false;
    return always ? `${label(f)} is always ${DOES[kind!]}: it is a switch in the form, not a rule.` : `No rule does that to ${label(f)}. Do you want one? Say it, for example: "${kind === 'require' ? 'require' : kind === 'lock' ? 'lock' : 'hide'} ${plain(f.label)} when …".`;
  }
  return null;
}

/** The one field that a phrase names. */
function fieldIn(phrase: string, form: OpenForm): FormField | null {
  const { fields, at } = wordsOf(form);
  const p = phrase.trim();
  if (!p) return null;
  const r = readRequest(`hide ${p} when "Zzswitch" is checked`, [...fields, { key: 'zz_source', label: 'Zzswitch', type: 'checkbox' }]);
  return r.rules.length === 1 && !r.problems.length ? form.fields.find((f) => f.at === at.get(r.rules[0].target)) || null : null;
}
