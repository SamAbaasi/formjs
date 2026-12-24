/**
 * Not in the source. A select, radio, checklist or tag list takes a value out again when it
 * is not one of its options (form-js: `useCleanupSingleSelectValue`). A rule would write it
 * again, the field would take it out again, and the page would hang.
 *
 * So: when such a field gave the same value back three times, and nothing else in the form
 * changed in between, the value is not written any more. Any other change starts afresh,
 * and so does a new schema. A field answers at once: a value that goes later than that was
 * taken out by the reader, and the rule may write it again.
 */
import { allComponents } from './schema';

const TRIES = 3;
const AT_ONCE = 1000; // ms
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** empty now, or a list with fewer entries than we wrote */
const takenOut = (now: unknown, written: unknown) => now === null || now === undefined || now === ''
  || (Array.isArray(now) && Array.isArray(written) && now.every((v) => written.some((w) => same(v, w))));

export class RefusedValues {
  /** a copy: form-js changes its data object in place */
  private left: Record<string, unknown> = {};
  private written = new Map<string, unknown>();
  private times = new Map<string, number>();
  private writtenAt = 0;
  private components: unknown;

  /** Call this after every change of the form data. */
  see(now: Record<string, unknown>, schema: { components?: any[] } | null, byRule: boolean) {
    const before = this.left;
    this.left = { ...now };
    if (schema?.components !== this.components) {
      this.components = schema?.components;
      return this.times.clear();
    }
    if (byRule) return;
    const changed = Object.keys({ ...before, ...now }).filter((key) => !same(before[key], now[key]));
    if (!changed.length) return;
    const lists = new Set(allComponents(schema?.components || []).filter((c) => c.values || c.valuesKey || c.valuesExpression).map((c) => c.key));
    const refused = (key: string) => lists.has(key) && this.written.has(key) && same(before[key], this.written.get(key)) && takenOut(now[key], before[key]);
    if (Date.now() - this.writtenAt < AT_ONCE && changed.every(refused)) changed.forEach((key) => this.times.set(key, (this.times.get(key) || 0) + 1));
    else this.times.clear();
  }

  /** What a rule wants to write, without the values a field has just refused. */
  leaveOut(patch: Record<string, unknown>) {
    const values = Object.fromEntries(Object.entries(patch).filter(([key, value]) => (this.times.get(key) || 0) < TRIES || !same(value, this.written.get(key))));
    Object.entries(values).forEach(([key, value]) => this.written.set(key, value));
    if (Object.keys(values).length) this.writtenAt = Date.now();
    return values;
  }
}
