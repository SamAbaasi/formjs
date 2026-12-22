/**
 * An in-memory, mock "record history" for the viewer: the current record's host keys, its
 * variable history, and other records that Record auto-fill can read from.
 *
 * Source: replaces the host calls in extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js
 * (record lookup by number, variable history) and the host events `record.context.set` /
 * `record.variables.set` used by FeelContextProvider.js and LatestBindingEvaluator.js.
 * Renamed to the neutral domain word "record". Nothing here talks to a server.
 *
 * Events it fires (on `form.init`, and whenever `load()` is called):
 *   record.context.set    { context }     -> FeelContextProvider (host keys, `record`)
 *   record.variables.set  { variables }   -> LatestBindingEvaluator
 */
import type { RecordVariable } from './latestBinding';

export interface MockRecord {
  /** host keys for the current record, or the record's own fields for other records */
  fields?: Record<string, unknown>;
  /** variable history */
  variables?: RecordVariable[];
}

export interface RecordHistoryData {
  /** the record this form belongs to (its host keys) */
  record?: Record<string, unknown>;
  /** the current record's variable history */
  history?: RecordVariable[];
  /** other records by id (for Record auto-fill "another record") */
  otherRecords?: Record<string, MockRecord | Record<string, unknown>>;
}

/** A small neutral default, so the Studio shows something without setup. */
export const DEFAULT_RECORD_DATA: RecordHistoryData = {
  record: {
    record_number: 'REC-1001',
    record_title: 'Printer offline on floor 2',
    record_status: 'open',
    record_phases: ['Triage'],
    assigned_groups: ['agent_a', 'agent_b'],
    creator: 'agent_c',
    creator_main_group: 'service_desk',
    create_time: '2026-01-05T09:00:00Z',
    sla_status: 'on_time'
  },
  history: [
    { name: 'resolution', history: [{ value: 'Restarted the print spooler.', time: '2026-01-04T16:20:00Z', step_id: 'Fix' }] },
    { name: 'minutes_spent', history: [{ value: 25, time: '2026-01-04T16:20:00Z', step_id: 'Fix' }] }
  ],
  otherRecords: {
    'REC-0999': { fields: { record_status: 'closed', resolution: 'Replaced the toner.' } }
  }
};

// One shared mock for the page, so a Studio remount keeps what the user typed.
let shared: RecordHistoryData = structuredClone(DEFAULT_RECORD_DATA);

export function getSharedRecordData(): RecordHistoryData {
  return structuredClone(shared);
}

export function setSharedRecordData(data: RecordHistoryData) {
  shared = structuredClone(data || {});
}

type Bus = { on(event: string, cb: (e: any) => void): void; fire(event: string, payload?: any): void };

export class RecordHistory {
  static $inject = ['eventBus'];
  private data: RecordHistoryData = getSharedRecordData();

  constructor(private eventBus: Bus) {
    // Every other service has subscribed by the time the form fires `form.init`.
    eventBus.on('form.init', () => this.publish());
  }

  /** Replace the mock data (and tell the evaluators). */
  load(data: RecordHistoryData) {
    this.data = structuredClone(data || {});
    this.publish();
  }

  getData(): RecordHistoryData {
    return structuredClone(this.data);
  }

  getRecord(): Record<string, unknown> {
    return { ...(this.data.record || {}) };
  }

  getVariables(): RecordVariable[] {
    return [...(this.data.history || [])];
  }

  /** Look up another record (async, like the real lookup it stands in for). */
  async findRecord(id: unknown): Promise<MockRecord | null> {
    const key = typeof id === 'string' ? id : (id as any)?.record_id ?? (id as any)?.record_number;
    const found = key ? this.data.otherRecords?.[String(key)] : undefined;
    if (!found) return null;
    // Accept `{ fields, variables }` or a plain `{ name: value }` map.
    const rec = found as MockRecord;
    return 'fields' in rec || 'variables' in rec ? rec : { fields: found as Record<string, unknown> };
  }

  private publish() {
    this.eventBus.fire('record.context.set', { context: this.getRecord() });
    this.eventBus.fire('record.variables.set', { variables: this.getVariables() });
  }
}
