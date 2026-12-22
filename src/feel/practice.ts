/**
 * Practice for the FEEL playground: short tasks in plain words, checked case by case with the
 * engine the forms use. The expected results are not typed by hand: the model solution
 * produces them, so a different expression that behaves the same passes too.
 */
import { stripEquals, toBoolean } from '../formjs/feel/engine';
import { playgroundContext, runPlayground, showValue, USES, type FeelExample, type PlaygroundField, type UseId } from './playground';

export interface Challenge {
  id: string;
  level: 1 | 2 | 3;
  title: string;
  /** what the rule has to do, as a colleague would ask for it */
  task: string;
  use: UseId;
  target: string;
  fields: PlaygroundField[];
  cases: Record<string, unknown>[];
  solution: string;
  /** text already in the editor (a broken rule to repair) */
  start?: string;
  hints: string[];
  why: string;
}

const choice = (key: string, ...options: string[]): PlaygroundField => ({ key, type: 'select', options });
const PRIORITY = choice('priority', 'low', 'high', 'critical');

export const CHALLENGES: Challenge[] = [
  {
    id: 'P01', level: 1, title: 'Say when', use: 'required', target: 'impact_note', fields: [PRIORITY],
    task: 'The impact note is required when the priority is critical.',
    cases: [{ priority: 'critical' }, { priority: 'high' }, { priority: 'low' }, { priority: null }],
    solution: 'priority = "critical"',
    hints: ['Compare the field key with a text in double quotes.', 'One = compares in FEEL. There is no ==.'],
    why: 'A rule is a question. "= true" at the end adds nothing.'
  },
  {
    id: 'P02', level: 1, title: 'Turn it around', use: 'hide', target: 'account_name', fields: [choice('needs_access', 'Yes', 'No')],
    task: 'Show the account name only when access is needed ("Yes"). Before anything is chosen it stays hidden.',
    cases: [{ needs_access: 'Yes' }, { needs_access: 'No' }, { needs_access: null }],
    solution: 'needs_access != "Yes"',
    hints: ['Hide is negative logic: write when the field must be hidden.', 'An empty choice is null, and null != "Yes" is true.'],
    why: '"Show when Yes" becomes "hide when not Yes". It also covers the empty choice; needs_access = "No" does not.'
  },
  {
    id: 'P03', level: 1, title: 'Both at once', use: 'required', target: 'manager', fields: [choice('type', 'Incident', 'Request'), PRIORITY],
    task: 'A manager is required for an Incident with priority critical. One of the two is not enough.',
    cases: [{ type: 'Incident', priority: 'critical' }, { type: 'Incident', priority: 'low' }, { type: 'Request', priority: 'critical' }, { type: null, priority: null }],
    solution: 'type = "Incident" and priority = "critical"',
    hints: ['Join two comparisons with a word, not with &&.'],
    why: 'FEEL uses the words and / or. The step table on the right shows each part on its own.'
  },
  {
    id: 'P04', level: 1, title: 'Lock it', use: 'readonly', target: 'amount', fields: [{ key: 'approved', type: 'checkbox' }, choice('status', 'open', 'closed')],
    task: 'The amount can no longer be edited once the box "approved" is ticked, or when the status is closed.',
    cases: [{ approved: true, status: 'open' }, { approved: false, status: 'closed' }, { approved: false, status: 'open' }, { approved: null, status: null }],
    solution: 'approved = true or status = "closed"',
    hints: ['A checkbox is true or false, without quotes.', 'Either condition is enough: or.'],
    why: 'approved = true is safe when the box was never touched (null).'
  },
  {
    id: 'P05', level: 2, title: 'One of a few', use: 'hide', target: 'survey_file', fields: [choice('change_type', 'Relocation', 'Upgrade', 'Tuning', 'Repair')],
    task: 'Show the survey file only for a Relocation or an Upgrade.',
    cases: [{ change_type: 'Relocation' }, { change_type: 'Upgrade' }, { change_type: 'Tuning' }, { change_type: 'Repair' }, { change_type: null }],
    solution: 'not(change_type in ("Relocation", "Upgrade"))',
    hints: ['x in ("a", "b") is true when x is one of them.', 'Put the whole test in not( … ). "x not in" is not FEEL.'],
    why: 'not(x in (…)) reads well and grows well. Two != joined with and also works.'
  },
  {
    id: 'P06', level: 2, title: 'Empty has two faces', use: 'required', target: 'email', fields: [{ key: 'phone', type: 'textfield' }],
    task: 'The email is required when there is no phone number.',
    cases: [{ phone: null }, { phone: '' }, { phone: '555 0100' }],
    solution: 'phone = null or phone = ""',
    hints: ['A field nobody touched is null.', 'A text that was typed and deleted again can be "".'],
    why: 'Check null and "" for text. For numbers and dates null is enough.'
  },
  {
    id: 'P07', level: 2, title: 'Look inside a list', use: 'required', target: 'comment', fields: [{ key: 'reasons', type: 'taglist', options: ['Busy', 'Too far', 'Other'] }],
    task: 'A comment is required when "Other" is one of the chosen reasons.',
    cases: [{ reasons: ['Other'] }, { reasons: ['Busy', 'Other'] }, { reasons: ['Busy'] }, { reasons: [] }, { reasons: null }],
    solution: 'reasons != null and list contains(reasons, "Other")',
    hints: ['A tag list gives a list, so = "Other" is not the question.', 'list contains(list, element), and guard against null first.'],
    why: 'reasons = "Other" passes only when it is the single choice: a bug that hides well.'
  },
  {
    id: 'P08', level: 2, title: 'Repair the rule', use: 'hide', target: 'new_owner', fields: [choice('request_type', 'Change owner', 'New account', 'Close account')],
    task: 'Show the new owner only for "Change owner" and "New account". The rule below looks right and never works. Repair it.',
    start: 'request_type not in ("Change owner", "New account")',
    cases: [{ request_type: 'Change owner' }, { request_type: 'New account' }, { request_type: 'Close account' }, { request_type: null }],
    solution: 'not(request_type in ("Change owner", "New account"))',
    hints: ['FEEL names may contain spaces: it reads "request_type not" as one unknown name.'],
    why: 'Move not to the front and wrap the test: not(x in (…)).'
  },
  {
    id: 'P09', level: 2, title: 'Calculate', use: 'binding', target: 'total', fields: [{ key: 'quantity', type: 'number' }, { key: 'price', type: 'number' }],
    task: 'The total is quantity times price. While one of them is empty, the total is 0.',
    cases: [{ quantity: 3, price: 20 }, { quantity: 0, price: 20 }, { quantity: null, price: 20 }, { quantity: 3, price: null }],
    solution: 'if quantity = null or price = null then 0 else quantity * price',
    hints: ['if … then … else … always needs its else.', 'Anything times null is null, not 0.'],
    why: 'A binding returns the value itself, so decide what an empty input should give.'
  },
  {
    id: 'P10', level: 3, title: 'Pick a text', use: 'binding', target: 'answer_within', fields: [PRIORITY],
    task: 'Fill "answer within": "4 hours" for critical, "1 day" for high, "3 days" for everything else.',
    cases: [{ priority: 'critical' }, { priority: 'high' }, { priority: 'low' }, { priority: null }],
    solution: 'if priority = "critical" then "4 hours" else if priority = "high" then "1 day" else "3 days"',
    hints: ['Chain them: if … then … else if … then … else …'],
    why: 'The last else also answers for null.'
  },
  {
    id: 'P11', level: 3, title: 'Any of them', use: 'readonly', target: 'message', fields: [{ key: 'groups', type: 'taglist', options: ['SUPPORT', 'EXT_A', 'EXT_B'] }],
    task: 'The message is read-only as soon as one of the groups is external (its name starts with "EXT_").',
    cases: [{ groups: ['SUPPORT'] }, { groups: ['SUPPORT', 'EXT_A'] }, { groups: ['EXT_A', 'EXT_B'] }, { groups: [] }, { groups: null }],
    solution: 'groups != null and (some g in groups satisfies starts with(g, "EXT_"))',
    hints: ['some x in list satisfies test', 'starts with(text, "EXT_") tests one text.'],
    why: 'some … satisfies asks a question of every element and stops at the first yes.'
  },
  {
    id: 'P12', level: 3, title: 'Before and after', use: 'required', target: 'date_reason', fields: [{ key: 'start_date', type: 'datetime', subtype: 'date' }, { key: 'end_date', type: 'datetime', subtype: 'date' }],
    task: 'Ask for a reason when the end date is before the start date. If one of the dates is missing, do not ask.',
    cases: [{ start_date: '2026-03-10', end_date: '2026-03-01' }, { start_date: '2026-03-10', end_date: '2026-03-20' }, { start_date: '2026-03-10', end_date: '2026-03-10' }, { start_date: '2026-03-10', end_date: null }, { start_date: null, end_date: null }],
    solution: 'start_date != null and end_date != null and end_date < start_date',
    hints: ['The playground (like the form rules here) already gives you dates, not texts.', 'Compare them with <.'],
    why: 'Say what happens with a missing date instead of leaving it to null.'
  }
];

export const challengeById = (id: string | null | undefined) => CHALLENGES.find((c) => c.id === id);

/** A challenge in the shape the playground already knows, so the truth table and the Studio hand-off work as usual. */
export function asExample(c: Challenge): FeelExample {
  return {
    id: c.id, level: c.level, property: c.use, on: c.target, plain: c.task, expression: c.solution, fields: c.fields, context: c.cases[0],
    cases: c.cases.map((data) => ({ data, expected: outcome(c, c.solution, data).value }))
  };
}

function outcome(c: Challenge, body: string, data: Record<string, unknown>) {
  const run = runPlayground('=' + stripEquals(body), playgroundContext(data, c.fields), c.fields);
  const rule = USES.find((u) => u.id === c.use)!.boolean;
  return { ok: run.ok, value: run.ok ? (rule ? toBoolean(run.value) : run.value) : null };
}

export interface GradedCase { data: Record<string, unknown>; pass: boolean; got: string; expected: string }

/** Every case with what the reader's expression gives and what the task asks for. */
export function grade(c: Challenge, body: string): { cases: GradedCase[]; passed: number; done: boolean } {
  const empty = !stripEquals(body).trim();
  const cases = c.cases.map((data) => {
    const want = outcome(c, c.solution, data);
    const got = empty ? { ok: false, value: null } : outcome(c, body, data);
    return { data, pass: got.ok && showValue(got.value) === showValue(want.value), got: got.ok ? showValue(got.value) : 'error', expected: showValue(want.value) };
  });
  const passed = cases.filter((x) => x.pass).length;
  return { cases, passed, done: passed === cases.length };
}

const WORDS: Record<Exclude<UseId, 'binding'>, [string, string]> = {
  hide: ['hidden', 'shown'], required: ['required', 'optional'], readonly: ['read-only', 'editable'], disabled: ['disabled', 'enabled']
};

/** "When priority is null, the field must be optional; with yours it is required." */
export function explainCase(c: Challenge, g: GradedCase): string {
  const when = c.fields.map((f) => `${f.key} is ${showValue(g.data[f.key] ?? null)}`).join(' and ');
  if (c.use === 'binding') return `When ${when}, the value must be ${g.expected}; yours gives ${g.got}.`;
  const word = (v: string) => WORDS[c.use as Exclude<UseId, 'binding'>][v === 'true' ? 0 : 1];
  return `When ${when}, the field must be ${word(g.expected)}; ${g.got === 'error' ? 'your expression has an error' : `with yours it is ${word(g.got)}`}.`;
}

// ---------- progress (this browser only) ----------

const KEY = 'fg-feel-practice-v1';
export function solvedIds(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
export function markSolved(id: string): string[] {
  const all = [...new Set([...solvedIds(), id])];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private window */ }
  return all;
}
