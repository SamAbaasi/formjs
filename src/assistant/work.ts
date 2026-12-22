/**
 * The form the reader opened, with the changes so far. Ask and the Check page work on the same one.
 * Kept while the site is open; nothing is stored.
 */
import { useSyncExternalStore } from 'react';
import { applyChange, describe, draftToChange, nameOf, readerFields, review, fieldAt, mark, sourcesFor, type OpenForm } from './formFile';
import { ruleToDraft } from './formSentence';
import { provideOpened } from './bridge';
import type { ReadRule } from './ruleReader';
import type { CheckStart } from './askCheck';

export interface Step { form: OpenForm; did: string; /** the same words with the names of the fields marked, see `mark` */ marked?: string }
export interface Work { first: OpenForm; steps: Step[] }
let kept: Work | null = null;
const listeners = new Set<() => void>();
export const onWork = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
const keptWork = () => kept;
export const keep = (w: Work | null) => { kept = w; listeners.forEach((l) => l()); };
export const useWork = () => useSyncExternalStore(onWork, keptWork, keptWork);

/** What Ask wants to show on the Check page, which may be open already. */
let start: CheckStart | null = null;
export const showInCheck = (s: CheckStart) => { start = s; listeners.forEach((l) => l()); };
export const takeCheckStart = () => { const s = start; start = null; return s; };

export const openedForm = () => (kept ? kept.steps[kept.steps.length - 1]?.form || kept.first : null);

provideOpened(() => { const f = openedForm(); return f && { label: f.name, fields: readerFields(f).filter((x) => sourcesFor(f).some((s) => s.name === x.key)) }; });

export type Added = { ok: true; did: string[]; form: string; steps: number } | { ok: false; why: string } | { ok: false; field: string; existing: string };
/** Puts rules from the conversation into the opened form: all of them, or none. */
export function addRules(rules: ReadRule[], existing?: 'both' | 'replace'): Added {
  const start = openedForm();
  if (!kept || !start) return { ok: false, why: 'Open your form first. Then I can put the rule in it, and you can download it.' };
  let form = start;
  const steps: Step[] = [];
  for (const r of rules) {
    const d = ruleToDraft(form, r);
    if ('why' in d) return { ok: false, why: d.why };
    const c = draftToChange(form, d);
    if (!('change' in c)) return { ok: false, why: c.missing };
    const check = review(form, c.change);
    if (check.stop) return { ok: false, why: check.stop };
    if (check.existing && !existing) return { ok: false, field: nameOf(form, fieldAt(form, c.change.target)!), existing: check.existing };
    const did = describe(form, c.change);
    const marked = describe(form, c.change, mark);
    form = applyChange(form, c.change, { existing: existing || 'both', upstream: true });
    steps.push({ form, did, marked });
  }
  const next = { ...kept, steps: [...kept.steps, ...steps] };
  keep(next);
  return { ok: true, did: steps.map((s) => s.did), form: form.name, steps: next.steps.length };
}
/** One more step: a form that was made and checked elsewhere. */
export function addStep(form: OpenForm, did: string): number {
  if (!kept) return 0;
  keep({ ...kept, steps: [...kept.steps, { form, did }] });
  return keptWork()!.steps.length;
}
export function undoLast(): string | null {
  const last = kept?.steps.at(-1);
  if (!kept || !last) return null;
  keep({ ...kept, steps: kept.steps.slice(0, -1) });
  return last.did;
}
