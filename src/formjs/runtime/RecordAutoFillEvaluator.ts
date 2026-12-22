/**
 * Record auto-fill: copy a value from a record into a field.
 *
 * Source: extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js (and its editor side,
 * fieldTypes/common/propertiesPanel/(record auto-fill provider).js).
 * Renamed to the neutral domain word: the schema key is `recordAutoFill`; the behaviours
 * are `current_record` / `another_record`; the keys are `currentRecordFieldName` and
 * `recordFieldKey`.
 *
 * Schema (all optional except `behavior`):
 *   recordAutoFill: {
 *     behavior: 'current_record' | 'another_record',
 *     condition: '=FEEL',              // fill only when true
 *     currentRecordFieldName: 'name' | '=FEEL',   // current_record: which record field
 *     recordFieldKey: 'picker_key',    // another_record: the form field holding the record id
 *     fieldName: 'name',               // another_record: which field of that record
 *     populateOptions: boolean         // another_record: the value becomes the options
 *   }
 *
 * Kept from the source: when the picked record changes, the dependent fields are cleared
 * first; another-record lookups are cached; with `populateOptions` the value becomes the
 * field's options (on the runtime schema copy) instead of its value.
 *
 * Changed:
 * - records come from the mock RecordHistory service, not the host's APIs;
 * - FEEL only (the source fell back to `new Function`);
 * - `current_record` works: in the source it was never evaluated, because only
 *   another-record fields were in its watch map. It fills an empty field on load and
 *   when the record context changes, and never overwrites a user's value;
 * - the record type and step pickers of the source editor are not needed at runtime and
 *   are not required here.
 */
import { evaluateFeel, isExpression, toBoolean } from '../feel/engine';
import type { FeelContextProvider } from '../feel/context';
import type { FormAccess } from './formAccess';
import type { MockRecord, RecordHistory } from './recordHistory';
import { allComponents, type Component } from './schema';
import { isEmptyValue, latestValue } from './latestBinding';
import { sameValue } from './bindingEvaluators';

type Bus = { on(event: string, cb: (e: any) => void): void; fire(event: string, payload?: any): void };

export interface RecordAutoFillConfig {
  behavior?: '' | 'current_record' | 'another_record';
  condition?: string;
  currentRecordFieldName?: string;
  recordFieldKey?: string;
  fieldName?: string;
  populateOptions?: boolean;
}

const OPTION_TYPES = ['select', 'radio', 'checklist', 'taglist'];

/** Turn a record value into what a field of this type stores. */
export function formatForField(value: unknown, c: Component): unknown {
  if (value === null || value === undefined || value === '') return null;
  const asList = (v: unknown) => {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') {
      try { const parsed = JSON.parse(v); if (Array.isArray(parsed)) return parsed; } catch { /* not JSON */ }
      return v.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [v];
  };
  switch (c.type) {
    case 'number': {
      const n = typeof value === 'string' ? Number(value) : value;
      return typeof n === 'number' && !Number.isNaN(n) ? n : value;
    }
    case 'checklist':
    case 'taglist':
      return asList(value);
    case 'select':
    case 'radio':
      return Array.isArray(value) ? (value[0] ?? null) : String(value);
    case 'checkbox':
      return value === true || value === 'true';
    default:
      return value;
  }
}

function recordId(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  const v = value as any;
  return v.record_id || v.record_number || null;
}

function readField(record: MockRecord | null, name: string): unknown {
  if (!record || !name) return undefined;
  if (record.fields && name in record.fields) return record.fields[name];
  return latestValue(record.variables || [], name);
}

export class RecordAutoFillEvaluator {
  static $inject = ['eventBus', 'formAccess', 'feelContextProvider', 'recordHistory'];
  private lastIds = new Map<string, string | null>();
  private fetched = new Map<string, string>(); // the record and mapping each target last looked up
  private cache = new Map<string, Promise<MockRecord | null>>();
  private pending = 0;
  private filledCurrent = new WeakSet<object>();

  constructor(
    protected eventBus: Bus,
    protected access: FormAccess,
    protected contextProvider: FeelContextProvider,
    protected records: RecordHistory
  ) {
    eventBus.on('record.context.set', () => { this.filledCurrent = new WeakSet(); this.cache.clear(); });
  }

  private targets() {
    const schema = this.access.getSchema();
    return allComponents(schema?.components || []).filter((c) => c.key && c.recordAutoFill?.behavior);
  }

  private conditionHolds(config: RecordAutoFillConfig, context: Record<string, unknown>) {
    if (!config.condition || !String(config.condition).trim()) return true;
    const expr = isExpression(config.condition) ? config.condition : `=${config.condition}`;
    const outcome = evaluateFeel(expr, context);
    return outcome.ok && toBoolean(outcome.value);
  }

  private lookup(id: string) {
    if (!this.cache.has(id)) this.cache.set(id, this.records.findRecord(id));
    return this.cache.get(id)!;
  }

  /** Sync part, called on every change. Starts lookups; they write when they resolve. */
  evaluateAll(): boolean {
    // A read-only form shows a completed step: no lookups, no writes.
    if (this.access.isReadOnly()) return false;
    const data = this.access.getData();
    const context = this.contextProvider.buildContext(data, { schema: this.access.getSchema() });
    const updates: Record<string, unknown> = {};

    for (const c of this.targets()) {
      const config = c.recordAutoFill as RecordAutoFillConfig;
      if (config.behavior === 'current_record') {
        if (this.filledCurrent.has(c) || !isEmptyValue(data[c.key!])) continue;
        if (!this.conditionHolds(config, context)) continue;
        const nameExpr = String(config.currentRecordFieldName || '').trim();
        const name = isExpression(nameExpr) ? evaluateFeel(nameExpr, context) : { ok: true as const, value: nameExpr };
        if (!name.ok || typeof name.value !== 'string' || !name.value) continue;
        const record = this.records.getRecord();
        const value = name.value in record ? record[name.value] : latestValue(this.records.getVariables(), name.value);
        this.filledCurrent.add(c);
        const formatted = formatForField(value, c);
        if (!isEmptyValue(formatted)) updates[c.key!] = formatted;
      }

      if (config.behavior === 'another_record' && config.recordFieldKey) {
        const pickerKey = String(config.recordFieldKey).replace(/^\s*=\s*/, '').trim();
        const id = recordId(data[pickerKey]);
        const seenKey = `${c.key}<-${pickerKey}`;
        const last = this.lastIds.get(seenKey);
        if (last !== id) {
          this.lastIds.set(seenKey, id);
          this.fetched.delete(seenKey);
          // A different record: clear first, like the source.
          if (last !== undefined && !isEmptyValue(data[c.key!])) updates[c.key!] = emptyFor(c);
        }
        if (!id || !config.fieldName) continue;
        // Once per record and mapping, when the condition holds: a mapping finished later still fills.
        const wanted = `${id}|${config.fieldName}`;
        if (this.fetched.get(seenKey) === wanted || !this.conditionHolds(config, context)) continue;
        this.fetched.set(seenKey, wanted);
        this.fetchAndFill(c, config, id);
      }
    }

    if (!Object.keys(updates).length) return false;
    this.access.setData(updates);
    return true;
  }

  private async fetchAndFill(c: Component, config: RecordAutoFillConfig, id: string) {
    this.pending++;
    try {
      const record = await this.lookup(id);
      // The picker may have changed while we waited.
      const pickerKey = String(config.recordFieldKey).replace(/^\s*=\s*/, '').trim();
      if (recordId(this.access.getData()[pickerKey]) !== id) return;
      const value = readField(record, config.fieldName!);
      if (value === undefined) return;
      if (config.populateOptions && OPTION_TYPES.includes(c.type!)) {
        const list = formatForField(value, { type: 'checklist' }) as unknown[];
        c.values = list.map((v) => ({ label: String(v), value: String(v) }));
        this.access.rerender();
        return;
      }
      const formatted = formatForField(value, c) ?? emptyFor(c);
      if (!sameValue(this.access.getData()[c.key!], formatted)) this.access.setData({ [c.key!]: formatted });
    } finally {
      this.pending--;
      this.eventBus.fire('recordAutoFill.done', { key: c.key, id });
    }
  }

  /** True while a lookup is running (tests and the Studio can wait for it). */
  isBusy() {
    return this.pending > 0;
  }
}

/** The cleared value: '' for a text field, whose input keeps showing the old text when given null
 *  (seen on form-js 1.21.2 and 2.3.0); null for the rest, which clear on null. */
function emptyFor(c: Component): unknown {
  return c.type === 'textfield' ? '' : null;
}
