/**
 * FEEL evaluation for every Form Logics rule.
 *
 * Source: extention/FeelEngine.js, plus the "FEEL first, then JavaScript" helper that each
 * file in extention/FeelRuntimeEvaluator/* repeats.
 *
 * Behaviour change: FEEL only. The source ran the same text again through `new Function`
 * when FEEL threw or returned null. That ran schema text as page JavaScript and turned FEEL
 * syntax such as `and`/`or` into JavaScript errors. Here an error is reported as an error,
 * and null stays null.
 */
import { evaluate, parseExpression, unaryTest } from 'feelin';

const isDateTime = (v: unknown) => !!v && typeof v === 'object' && (v as any).isLuxonDateTime === true;

/**
 * `date and time(x)` that also accepts a value that is already a date-time.
 *
 * Behaviour change: Form Logics turns datetime fields into FEEL date-times before a rule
 * runs, and plain FEEL returns null for `date and time(<date-time>)`. Stock form-js keeps
 * the same field as text, where `date and time(x)` is the right call. Accepting both lets
 * one rule work in Standard and Extended mode. Every other call goes to the built-in.
 */
function dateAndTime(...args: unknown[]): unknown {
  if (args.length === 1 && isDateTime(args[0])) return args[0];
  if (args.length === 2) return evaluate('date and time(a, b)', { a: args[0], b: args[1] });
  return evaluate('date and time(a)', { a: args[0] });
}

/** Built-ins the Field Guide adds or relaxes. A field never shadows them (keys have no spaces). */
export const FEEL_BUILTINS: Record<string, unknown> = { 'date and time': dateAndTime };

export type FeelOutcome = { ok: true; value: unknown } | { ok: false; error: string };

/** Trim and remove ONE leading "=" (schema values are stored as "=expression"). */
export function stripEquals(expression: string): string {
  const trimmed = String(expression ?? '').trim();
  return trimmed.startsWith('=') ? trimmed.slice(1).trim() : trimmed;
}

/** A schema value that holds a FEEL expression: a string starting with "=" and more. */
export function isExpression(value: unknown): value is string {
  return typeof value === 'string' && value.trim().startsWith('=') && stripEquals(value).length > 0;
}

/**
 * Evaluate a FEEL expression (with or without its leading "=") against a context.
 * Never throws: a syntax error or a non-value result comes back as `{ ok: false }`.
 */
export function evaluateFeel(expression: string, context: Record<string, unknown> = {}): FeelOutcome {
  const body = stripEquals(expression);
  if (!body) return { ok: false, error: 'The expression is empty.' };
  if (body.startsWith('=')) return { ok: false, error: 'The expression starts with "=" twice. Remove one "=".' };
  try {
    const value = evaluate(body, { ...FEEL_BUILTINS, ...context });
    // `==x` and similar parse as a FEEL unary test and return a function, not a value.
    if (typeof value === 'function') return { ok: false, error: 'The result is a function, not a value.' };
    return { ok: true, value };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

/** Parse only (no evaluation). Used by the tools and the trap linter. */
export function parseFeel(expression: string) {
  return parseExpression(stripEquals(expression), {});
}

/**
 * One truthiness rule for every boolean rule (disabled, readonly, required, hidden, ...):
 * `true`, the string "true" (any case) and non-zero numbers are true; everything else,
 * including null, "false", other strings and lists, is false.
 *
 * Behaviour change: the source used a different rule per evaluator (for example, Disabled
 * treated any non-empty string except "false" as true, Readonly only "true").
 */
export function toBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0 && !Number.isNaN(value);
  if (typeof value === 'string') return value.trim().toLowerCase() === 'true';
  return false;
}

/** A FEEL value as FEEL writes it: dates "2026-01-02", durations "P1D" (used for display). */
export function feelString(value: unknown): string {
  try {
    const text = evaluate('string(v)', { v: value });
    if (typeof text === 'string') return text;
  } catch { /* not a FEEL value */ }
  return String(value);
}

/**
 * Does a Hide rule hide the field? Form.js runs `conditional.hide` as a unary test, and there
 * a null result counts as a match. So `minutes > 5` hides the field while `minutes` is empty.
 * An error shows the field.
 */
export function hides(expression: string, context: Record<string, unknown> = {}): boolean {
  const outcome = evaluateFeel(expression, context);
  if (!outcome.ok) return false;
  if (toBoolean(outcome.value)) return true;
  try {
    return (unaryTest(stripEquals(expression), { ...FEEL_BUILTINS, ...context }) as unknown) === true;
  } catch {
    return false;
  }
}
