/**
 * Latest Binding helpers: like Binding, but a field name in the expression resolves to the
 * last non-empty value in the record history when the form's own value is empty.
 *
 * Source: ../utils/latestBinding.ts (a host helper next to src/formjs/), used by
 * extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js.
 * Renamed: "ticket variables" are "record variables"; `activity_id` is `step_id`.
 * Changed: the "live" keys (always read from the form, never from history) are passed in
 * instead of being one hard-coded domain key. The default is `action`.
 */

export interface RecordVariable {
  name: string;
  latest_value?: unknown;
  last_updated?: string;
  history?: { value: unknown; time: string; step_id?: string }[];
}

/** FEEL words and helpers that are never field names. */
const FEEL_RESERVED = new Set([
  'if', 'then', 'else', 'null', 'true', 'false', 'and', 'or', 'not', 'in', 'date', 'time', 'now', 'today',
  'for', 'return', 'between', 'some', 'every', 'satisfies', 'instance', 'of', 'function'
]);

export const DEFAULT_LIVE_KEYS = ['action'];
export const LATEST_BINDING_HELPERS = new Set(['latestOf', 'isSet']);

export function isEmptyValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

export function hasLatestBinding(c: any): boolean {
  return !!c && typeof c.latestBindingExpression === 'string' && c.latestBindingExpression.trim().length > 0;
}

/** Names in the expression that may be field keys (string literals removed first). */
export function extractKeys(expression: string, liveKeys: Iterable<string> = DEFAULT_LIVE_KEYS): string[] {
  const live = new Set(liveKeys);
  const clean = expression.replace(/^\s*=/, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, ' ');
  const names = clean.match(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g) || [];
  return [...new Set(names.filter((n) => !FEEL_RESERVED.has(n.toLowerCase()) && !live.has(n) && !LATEST_BINDING_HELPERS.has(n)))];
}

type Timed = { value: unknown; time: number };

function timedValues(variable: RecordVariable | undefined): Timed[] {
  if (!variable) return [];
  const fromHistory = (variable.history || [])
    .filter((h) => !isEmptyValue(h.value))
    .map((h) => ({ value: h.value, time: new Date(h.time).getTime() || 0 }));
  if (fromHistory.length) return fromHistory;
  if (!isEmptyValue(variable.latest_value)) {
    return [{ value: variable.latest_value, time: variable.last_updated ? new Date(variable.last_updated).getTime() || 0 : 0 }];
  }
  return [];
}

/** Last non-empty value of `key`, optionally only among `allowed` values. */
export function latestValue(variables: RecordVariable[], key: string, allowed?: unknown[]): unknown {
  const variable = variables.find((v) => v.name === key);
  const only = Array.isArray(allowed) && allowed.length ? new Set(allowed.map(String)) : null;
  let best: Timed | null = null;
  for (const entry of timedValues(variable)) {
    if (only && !only.has(String(entry.value))) continue;
    if (!best || entry.time > best.time) best = entry;
  }
  return best?.value;
}

/** Newest non-empty value across several keys (the "never clear" fallback). */
export function latestAmong(variables: RecordVariable[], keys: string[]): unknown {
  let best: Timed | null = null;
  for (const key of keys) {
    for (const entry of timedValues(variables.find((v) => v.name === key))) {
      if (!best || entry.time >= best.time) best = entry;
    }
  }
  return best?.value;
}

/**
 * FEEL helpers for Latest Binding expressions:
 *   latestOf(name)          last submitted non-empty value of a variable
 *   latestOf(name, [a, b])  the same, only among those values
 *   isSet(name)             the live form value is present
 * isSet is needed because FEEL says `"" != null` is true.
 */
export function latestHelpers(formData: Record<string, unknown>, variables: RecordVariable[]) {
  return {
    latestOf: (key: unknown, allowed?: unknown[]) => {
      if (typeof key !== 'string' || !key) return null;
      const value = latestValue(variables, key, allowed);
      return isEmptyValue(value) ? null : value;
    },
    isSet: (key: unknown) => typeof key === 'string' && !!key && !isEmptyValue(formData[key])
  };
}

/**
 * The context for one Latest Binding expression: the base context, then the raw form data,
 * then each referenced key with an empty form value replaced by its latest history value,
 * then the live keys from the form, then the helpers (last, so nothing shadows them).
 */
export function buildLatestBindingContext(
  formData: Record<string, unknown>,
  expression: string,
  variables: RecordVariable[],
  base: Record<string, unknown> = {},
  liveKeys: Iterable<string> = DEFAULT_LIVE_KEYS
): Record<string, unknown> {
  const context: Record<string, unknown> = { ...base, ...formData };
  for (const key of extractKeys(expression, liveKeys)) {
    if (!isEmptyValue(formData[key])) continue;
    const latest = latestValue(variables, key);
    context[key] = isEmptyValue(latest) ? null : latest;
  }
  for (const key of liveKeys) context[key] = formData[key] === undefined ? null : formData[key];
  return Object.assign(context, latestHelpers(formData, variables));
}
