/**
 * The FEEL context every Form Logics rule sees.
 *
 * Source: extention/FeelContextProvider.js and extention/feelContextVariables.js.
 * Renamed: the host's "ticket" keys are "record" keys here (ticket -> record,
 * ticket_info -> record_info, and the record_* keys). The host event
 * `ticket.context.set` is `record.context.set`.
 *
 * Build order (later steps win):
 *   1. host keys, only where no form field (and no data key) has the same key;
 *   2. form data, coerced by field type (see coerceFormValue);
 *   3. `record` and `record_info` (host context merged with a nested `data.record` object);
 *   4. the helpers `now()` and `today()`, last (so a field called `now` is shadowed).
 */
import { date as feelDate } from 'feelin';
import { allComponents } from '../runtime/schema';
import { temporalKind, toFeelTemporal } from './temporal';

/** Host keys a form can always use. Missing ones are null, so FEEL never sees "unknown". */
export const RECORD_KEYS = [
  'record_number',
  'record_title',
  'record_status',
  'record_steps',
  'assignees',
  'creator',
  'creator_group',
  'create_time',
  'due_status'
] as const;

/** Second names the host may send for two of the keys above. */
export const RECORD_ALIASES = ['current_steps', 'owners'] as const;

/** Helper names added to every context. */
export const CONTEXT_HELPERS = ['now', 'today'] as const;

export type HostContext = Record<string, unknown>;

/**
 * Coerce one form value for FEEL, the way the source did:
 * - null/undefined -> null;
 * - date, time and datetime fields -> feelin temporals;
 * - any other string that reads as a number -> a number.
 *
 * Edge case (kept from the source, on purpose): "007" becomes 7 and "+100" becomes 100,
 * so leading zeros and plus signs are lost. Compare such codes as numbers, or keep them
 * out of rules. A numeric string then also stops being equal to "" (`7 = ""` is null).
 */
export function coerceFormValue(value: unknown, field?: { type?: string; subtype?: string }): unknown {
  if (value === null || value === undefined) return null;
  const kind = temporalKind(field);
  if (kind) return toFeelTemporal(value, kind);
  if (typeof value === 'string' && value !== '') {
    const n = Number(value);
    return Number.isNaN(n) ? value : n;
  }
  return value;
}

function toList(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return value.split(',').map((s) => s.trim()).filter(Boolean);
  return value == null ? null : [value];
}

/** Normalise what the host sends: fixed keys first (null when missing), aliases mirrored. */
export function normalizeHostContext(input: HostContext = {}): HostContext {
  const steps = input.record_steps ?? input.current_steps ?? null;
  const assignees = toList(input.assignees ?? input.owners);
  const created = input.create_time;
  const createTime = typeof created === 'string'
    ? toFeelTemporal(created, created.includes('T') ? 'datetime' : 'date')
    : created ?? null;
  const out: HostContext = {};
  for (const key of RECORD_KEYS) out[key] = input[key] ?? null;
  // Extra keys the host sends are kept, so `record.anything` works.
  for (const [key, value] of Object.entries(input)) if (!(key in out)) out[key] = value;
  out.record_steps = steps;
  out.current_steps = steps;
  out.assignees = assignees;
  out.owners = assignees;
  out.create_time = createTime ?? null;
  return out;
}

function localDateString(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface BuildOptions {
  /** The (runtime) schema, used for field types and the "a form field owns this key" check. */
  schema?: { components?: any[] } | null;
  /** The normalised host context (see normalizeHostContext). */
  host?: HostContext;
  /** Put every schema key in the context as null first (Binding uses this). */
  includeSchemaFields?: boolean;
  /** Add now() and today(). Default true. */
  includeDefaultHelpers?: boolean;
}

/** Pure version of FeelContextProvider.buildContext. */
export function buildFeelContext(data: Record<string, unknown> = {}, options: BuildOptions = {}): Record<string, unknown> {
  const { schema, host = {}, includeSchemaFields = false, includeDefaultHelpers = true } = options;
  const context: Record<string, unknown> = {};
  const fields = new Map<string, any>();
  for (const c of allComponents(schema?.components || [])) if (c.key) fields.set(c.key, c);

  if (includeSchemaFields) for (const key of fields.keys()) context[key] = null;

  // 1. host keys, unless a form field or a data key already uses the name
  const reserved = new Set([...fields.keys(), ...Object.keys(data || {})]);
  const hostKeys = new Set([...RECORD_KEYS, ...RECORD_ALIASES, ...Object.keys(host)]);
  for (const key of hostKeys) if (!reserved.has(key)) context[key] = host[key] ?? null;

  // 2. form data, coerced by field type
  for (const [key, value] of Object.entries(data || {})) context[key] = coerceFormValue(value, fields.get(key));

  // 3. record / record_info
  const nested = data?.record && typeof data.record === 'object' && !Array.isArray(data.record) ? data.record as HostContext : {};
  const record = { ...host, ...nested };
  context.record_info = record;
  if (!reserved.has('record') || Object.keys(nested).length > 0) context.record = record;

  // 4. helpers last
  if (includeDefaultHelpers) {
    context.now = () => feelDate();
    context.today = () => feelDate(localDateString());
  }
  return context;
}

/**
 * didi service. Holds the latest host context (from `record.context.set`) and builds
 * contexts for the evaluators.
 */
export class FeelContextProvider {
  static $inject = ['eventBus'];
  private host: HostContext = normalizeHostContext({});

  constructor(eventBus: { on(event: string, cb: (e: any) => void): void }) {
    // Payload: `{ context: {...} }`, or (like the source) the keys themselves.
    eventBus.on('record.context.set', (event: any) => this.setHostContext(event && 'context' in event ? event.context : event));
  }

  setHostContext(context: HostContext | null | undefined) {
    const clean: HostContext = {};
    // The event bus adds its own keys (type, cancelBubble, ...) to a flat payload.
    for (const [key, value] of Object.entries(context || {})) {
      if (!['type', 'cancelBubble', 'defaultPrevented', 'returnValue'].includes(key) && typeof value !== 'function') clean[key] = value;
    }
    this.host = normalizeHostContext(clean);
  }

  getHostContext(): HostContext {
    return this.host;
  }

  buildContext(data: Record<string, unknown> = {}, options: Omit<BuildOptions, 'host'> = {}) {
    return buildFeelContext(data, { ...options, host: this.host });
  }
}

/** Names for editor autocomplete: the schema's own variables plus the host keys. */
export function feelVariableNames(schemaVariables: string[] = []): string[] {
  return [...new Set([...schemaVariables, ...RECORD_KEYS, 'record', 'record_info', ...CONTEXT_HELPERS])];
}
