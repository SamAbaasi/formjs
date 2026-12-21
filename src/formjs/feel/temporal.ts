/**
 * Dates between form data (strings) and FEEL (feelin temporals, which are Luxon DateTimes).
 *
 * Source: extention/FeelContextProvider.js (toFeelTemporal) and
 * extention/FeelRuntimeEvaluator/BindingEvaluator.js (_serializeTemporalForForm).
 *
 * Behaviour change: results are written in form-js's own datetime formats ("2026-01-01",
 * "12:30", "2026-01-01T12:30"). The source wrote "YYYY-MM-DD HH:mm:ss" for its custom
 * date picker, which the built-in form-js datetime field does not read.
 */
import { date as feelDate } from 'feelin';

export type FieldLike = { type?: string; subtype?: string };

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_START = /^\d{4}-\d{2}-\d{2}/;
const TIME_START = /^\d{2}:\d{2}/;

/** The kind of temporal a field holds: 'date', 'time', 'datetime' or null (not a date field). */
export function temporalKind(field?: FieldLike): 'date' | 'time' | 'datetime' | null {
  if (!field) return null;
  if (field.type === 'date') return 'date';
  if (field.type === 'time') return 'time';
  if (field.type === 'datetime') {
    if (field.subtype === 'date') return 'date';
    if (field.subtype === 'time') return 'time';
    return 'datetime';
  }
  return null;
}

export function isTemporal(value: unknown): value is { toFormat(f: string): string; isLuxonDateTime: true } {
  return !!value && typeof value === 'object' && (value as any).isLuxonDateTime === true;
}

/** A form string (or Date) to a FEEL temporal. Values that do not look like dates pass through. */
export function toFeelTemporal(value: unknown, kind: 'date' | 'time' | 'datetime' | null): unknown {
  if (value === null || value === undefined || value === '') return value;
  if (value instanceof Date) return feelDate(value.toISOString());
  if (typeof value !== 'string') return value;
  try {
    if ((kind === 'date' || kind === 'datetime') && DATE_START.test(value)) {
      // "2026-01-01 10:00" (space) is normalised to the ISO "T" form first.
      return feelDate(value.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/, '$1T$2'));
    }
    if (kind === 'time' && TIME_START.test(value)) return feelDate(undefined, value);
  } catch {
    return value;
  }
  return value;
}

/** A FEEL temporal (or date-like string) to the string form-js stores for this field. */
export function serializeTemporal(value: unknown, field?: FieldLike): unknown {
  const kind = temporalKind(field);
  if (!kind || value === null || value === undefined || value === '') return value;
  if (isTemporal(value)) {
    if (kind === 'date') return value.toFormat('yyyy-MM-dd');
    if (kind === 'time') return value.toFormat('HH:mm');
    return value.toFormat("yyyy-MM-dd'T'HH:mm");
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return serializeTemporal(feelDate(value.toISOString()), field);
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (kind === 'date') return DATE_START.test(s) ? s.slice(0, 10) : s;
    if (kind === 'time') {
      const m = s.match(/(\d{2}):(\d{2})/);
      return m ? `${m[1]}:${m[2]}` : s;
    }
    const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
    if (m) return DATE_ONLY.test(s) ? `${m[1]}T00:00` : `${m[1]}T${m[2]}:${m[3]}`;
    return s;
  }
  return value;
}
