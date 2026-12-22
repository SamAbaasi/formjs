/**
 * Lesson step checks (content/meta/lesson-format.md). A check reads the running form or the
 * FEEL playground, never the clicks, so any way of reaching the state counts.
 */
import { collectLogicRows } from '../formjs/explain';
import type { PlaygroundRun } from '../feel/playground';

export type StateProperty = 'required' | 'readonly' | 'disabled' | 'hidden';

export interface Check {
  kind: 'selected' | 'schema' | 'data' | 'submitErrors' | 'state' | 'feelResult' | 'feelExpression' | 'feelClean' | 'build' | 'palette' | 'labError';
  field?: string;
  path?: string;
  equals?: unknown;
  present?: boolean;
  absent?: boolean;
  includes?: string;
  excludes?: string;
  property?: StateProperty;
  /** compare lab only: which form the state check reads (default extended) */
  side?: 'standard' | 'extended';
}

export interface Step {
  title: string;
  text?: string;
  hint?: string;
  check?: Check;
}

export interface Lab {
  type: 'studio' | 'feel' | 'inspector' | 'compare' | 'build';
  /** build lab: what is built, a component (rating.ts, the default) or an evaluator (evaluator.ts) */
  kit?: 'component' | 'evaluator';
  /** build lab: the choices it starts with */
  start?: Record<string, unknown>;
  sample?: string;
  mode?: 'standard' | 'extended';
  select?: string;
  fields?: string[];
  example?: string;
  expression?: string;
  context?: Record<string, unknown>;
}

export interface CheckContext {
  schema?: any;
  data?: Record<string, unknown>;
  selectedKey?: string | null;
  lastSubmit?: { errors: Record<string, unknown> } | null;
  state?: (field: string, property: StateProperty, side?: 'standard' | 'extended') => boolean | undefined;
  feel?: { expression: string; run: PlaygroundRun } | null;
  /** build lab: the reader's choices, the Palette labels and the lab's error (if any) */
  build?: Record<string, unknown>;
  palette?: string[];
  labError?: string | null;
  /** bumped by a lab when the running form re-evaluated, so checks that read it run again */
  tick?: number;
}

/** A component by key (or id), anywhere in the schema (groups, dynamic lists, tables). */
export function findComponent(schema: any, field: string): any | undefined {
  const walk = (list: any[] = []): any => {
    for (const c of list) {
      if (c?.key === field || c?.id === field) return c;
      const inner = walk(c?.components);
      if (inner) return inner;
    }
    return undefined;
  };
  return walk(schema?.components);
}

/** Value at a dot path ("validate.required", "address.city", "values.0.label"). */
export function getPath(obj: any, path: string): unknown {
  return path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj);
}

function normalise(v: unknown): unknown {
  if (v && typeof v === 'object' && (v as any).isLuxonDateTime) return (v as any).toISO();
  if (Array.isArray(v)) return v.map(normalise);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as object).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, normalise(x)]));
  return v;
}

export function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalise(a ?? null)) === JSON.stringify(normalise(b ?? null));
}

const filled = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);
const squash = (s: string) => s.replace(/\s+/g, '');

/** Does the check pass now? False when it cannot be told yet (e.g. nothing submitted). */
export function runCheck(check: Check, ctx: CheckContext): boolean {
  switch (check.kind) {
    case 'selected':
      return !!ctx.selectedKey && ctx.selectedKey === check.field;
    case 'schema': {
      const c = findComponent(ctx.schema, check.field!);
      if (!c) return !!check.absent && check.path === undefined;
      const value = check.path ? getPath(c, check.path) : c;
      if (check.absent) return !filled(value);
      if (check.present) return filled(value);
      return sameValue(value, check.equals);
    }
    case 'data':
      return !!ctx.data && sameValue(getPath(ctx.data, check.field!), check.equals);
    case 'submitErrors': {
      if (!ctx.lastSubmit) return false;
      const has = (key: string) => {
        const c = findComponent(ctx.schema, key);
        const e = ctx.lastSubmit!.errors[c?.id ?? key] ?? ctx.lastSubmit!.errors[key];
        return Array.isArray(e) ? e.length > 0 : !!e;
      };
      if (check.includes && !has(check.includes)) return false;
      if (check.excludes && has(check.excludes)) return false;
      return true;
    }
    case 'state':
      return ctx.state?.(check.field!, check.property!, check.side) === check.equals;
    case 'feelResult':
      return !!ctx.feel?.run.ok && sameValue(ctx.feel.run.value, check.equals);
    case 'feelExpression':
      return !!ctx.feel && squash(ctx.feel.expression).includes(squash(check.includes || ''));
    case 'feelClean': {
      const f = ctx.feel;
      return !!f && squash(f.expression.replace(/^=/, '')) !== '' && f.run.check.errors.length === 0 && f.run.check.warnings.length === 0;
    }
    case 'build':
      return !!ctx.build && sameValue(ctx.build[check.path!], check.equals);
    case 'palette':
      return !!ctx.palette && ctx.palette.some((l) => l.toLowerCase() === String(check.includes).toLowerCase());
    case 'labError':
      return check.absent ? !ctx.labError : !!ctx.labError && ctx.labError.toLowerCase().includes(String(check.includes).toLowerCase());
    default:
      return false;
  }
}

/**
 * Which steps are done: a checked step passes when its check passes and every earlier checked
 * step is done (so a later step cannot pass first); a reading step is done when marked, or
 * when a checked step after it passed.
 * `sticky` keeps steps passed earlier (the reader's progress).
 */
export function stepsDone(steps: Step[], ctx: CheckContext, sticky: Set<number>): Set<number> {
  const done = new Set<number>();
  let blocked = false;
  steps.forEach((s, i) => {
    if (!s.check) {
      if (sticky.has(i)) done.add(i);
      return;
    }
    if (!blocked && (sticky.has(i) || runCheck(s.check, ctx))) done.add(i);
    else blocked = true;
  });
  // a reading step before a step that passed was read
  const last = Math.max(-1, ...[...done].filter((i) => steps[i].check));
  steps.forEach((s, i) => { if (!s.check && i < last) done.add(i); });
  return done;
}

type Get = (name: string) => any;

/**
 * A field's effective state in a running viewer. With Form Logics the evaluators know it
 * (static OR rule, form read-only first); without, form-js's own rules: form readOnly >
 * field disabled, `readonly` may be a FEEL unary test, `conditional.hide`, static required.
 */
export function effectiveState(get: Get, field: string, property: StateProperty): boolean | undefined {
  const registry = get('formFieldRegistry');
  const c = registry?.getAll?.().find((f: any) => f.key === field || f.id === field);
  if (!c) return undefined;
  if (get('formAccess')) {
    const row = collectLogicRows(get, { properties: [property], all: true }).find((r) => r.id === (c.key || c.id));
    if (row) return row.effective;
  }
  const form = get('form');
  const { properties = {}, data = {} } = form?._getState?.() || {};
  const checker = get('conditionChecker');
  switch (property) {
    case 'disabled':
      return !properties.readOnly && !!(properties.disabled || c.disabled);
    case 'readonly':
      if (properties.readOnly) return true;
      if (typeof c.readonly === 'string' && c.readonly.startsWith('=')) return checker?.check(c.readonly, data) === true;
      return !!c.readonly;
    case 'required':
      return !!c.validate?.required;
    case 'hidden': {
      const instance = get('formFieldInstanceRegistry')?.getAll?.().find((i: any) => i.id === c.id);
      if (instance) return !!instance.hidden;
      return !!c.conditional?.hide && checker?.check(c.conditional.hide, data) === true;
    }
  }
}
