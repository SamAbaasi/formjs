/** What Ask says first in each part of the site: one line beside the button, and questions to start from. */
import type { PlaygroundField } from '../feel/playground';
import type { FormContext } from './bridge';

export interface Hint { section: string; text: string; action: string; tab: 'ask' | 'form'; starters: string[] }

/** stands for a rule written with the fields of the form on the page */
const RULE = 'Show the comment only when priority is critical';
const GENERAL = [RULE, 'priority == "high" && status != "closed"', 'Why does disabled have no effect on my custom field?', 'How do I write a custom component?'];

const HINTS: [RegExp, Hint][] = [
  [/^\/feel/, { section: 'feel', tab: 'ask', text: 'Describe a rule and I write the FEEL. Or paste one and I check it.', action: 'Write a rule', starters: [RULE, 'priority == "high" && status != "closed"', 'How do I compare two dates in FEEL?', 'Which names can a FEEL expression read?'] }],
  [/^\/logic/, { section: 'logic', tab: 'ask', text: 'Wondering why a field is locked or hidden? Ask me.', action: 'Ask about logic', starters: ['Why does disabled have no effect on my custom field?', 'What wins, the read-only switch or the rule?', RULE, 'Why do my rules skip fields inside a group?'] }],
  [/^\/studio/, { section: 'studio', tab: 'form', text: 'I can add a rule to this form. Say which field should change, and when.', action: 'Add a rule', starters: GENERAL }],
  [/^\/(learn|book)/, { section: 'learn', tab: 'ask', text: 'Stuck on this step? Ask me in your own words.', action: 'Ask a question', starters: ['How do I write a custom component?', 'What is a properties provider?', 'How do I add an fx toggle to a property?', 'No provider for form'] }],
  [/^\/issues/, { section: 'issues', tab: 'ask', text: 'Not your error? Paste it here and I look for it.', action: 'Paste an error', starters: ['No provider for "form"', 'Invalid hook call', 'My field type is not registered', 'My select loses its saved value'] }],
  [/^\/components/, { section: 'components', tab: 'ask', text: 'Not sure which component fits? Describe what you need.', action: 'Ask about components', starters: ['How do I load select options from an API?', 'How do I write a custom component?', 'How do I upload files with a form?', 'Which component shows a table?'] }],
  [/^\/(articles|docs|reference)/, { section: 'read', tab: 'ask', text: 'Looking for one detail? Ask, and I open the right page.', action: 'Ask a question', starters: GENERAL }],
  [/^\/?$/, { section: 'home', tab: 'form', text: 'Have a form? Open it here and add rules in plain words. It stays in your browser.', action: 'Try it with my form', starters: GENERAL }]
];
export const hintFor = (path: string): Hint | null => HINTS.find(([r]) => r.test(path))?.[1] || null;
export function startersFor(path: string, form?: FormContext | null) {
  const of = form?.fields.find((f) => (f.options?.length || 0) > 1 && f.type !== 'checklist' && f.type !== 'taglist');
  const other = form?.fields.find((f) => f !== of && f.type !== 'checkbox');
  const name = (f: PlaygroundField) => (f.label || f.key.replace(/_/g, ' ')).toLowerCase();
  const own = of ? `Show the ${other ? name(other) : 'comment'} only when ${name(of)} is ${of.options![0]}` : RULE;
  return (hintFor(path)?.starters || GENERAL).map((s) => (s === RULE ? own : s));
}

/** The same first rule in Persian, with the names that are on the form. */
export function starterFa(form?: FormContext | null): string | null {
  const of = form?.fields.find((f) => (f.options?.length || 0) > 1 && f.type !== 'checklist' && f.type !== 'taglist');
  const other = form?.fields.find((f) => f !== of && f.type !== 'checkbox');
  return of && other ? `«${other.label || other.key}» را نشان بده وقتی «${of.label || of.key}» برابر «${of.options![0]}» باشد` : null;
}

const KEY = 'fg-ask-hint-v1';
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (v: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: the hint may come back */ } };
/** "*": Ask was used, so the reader knows it; no more hints anywhere. */
export const hintSeen = (section: string) => { const v = read(); return v.includes('*') || v.includes(section); };
export const markHint = (section: string) => { const v = read(); if (!v.includes(section)) write([...v, section]); };
