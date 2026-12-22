/**
 * Date & time (override of the built-in `datetime` type) with a neutral picker: the browser's
 * own date, time and date-time inputs (keyboard and screen-reader support included).
 *
 * Stored values, as in the source (components/DateTime/DateTime.tsx):
 *   subtype "date"      "YYYY-MM-DD"
 *   subtype "time"      "HH:mm:ss"
 *   subtype "datetime"  "YYYY-MM-DD HH:mm:ss"   (a space, not the ISO "T")
 * Values written by the built-in field ("HH:mm", "YYYY-MM-DDTHH:mm") are read too. The FEEL
 * context turns all of them into FEEL dates and times (reference/feel-context), so
 * `validation_rules` such as `=value <= now()` work on them.
 *
 * Changed on purpose (blueprint §9): `required` is read from `validate.required` (the source
 * read `field.required`, which the panel never writes); the picker is neutral; the built-in
 * panel entries (subtype, labels, "disallow past dates") keep working.
 */
import { Description, Errors, Label, Datetime } from '@bpmn-io/form-js-viewer';
import { fieldClass, html } from './core';

export type DateKind = 'date' | 'time' | 'datetime';
export const kindOf = (field: any): DateKind => (field?.subtype === 'time' ? 'time' : field?.subtype === 'datetime' ? 'datetime' : 'date');

const pad = (n: number) => String(n).padStart(2, '0');

/** Browser input value -> stored value. */
export function toStored(kind: DateKind, input: string): string | null {
  if (!input) return null;
  if (kind === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : null;
  if (kind === 'time') {
    const m = input.match(/^(\d{2}):(\d{2})(?::(\d{2}))?/);
    return m ? `${m[1]}:${m[2]}:${m[3] ?? '00'}` : null;
  }
  const m = input.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  return m ? `${m[1]} ${m[2]}:${m[3]}:${m[4] ?? '00'}` : null;
}

/** Stored value (or a built-in / ISO value) -> browser input value. */
export function toInput(kind: DateKind, stored: unknown): string {
  if (stored === null || stored === undefined || stored === '') return '';
  if (stored instanceof Date) return toInput(kind, `${stored.getFullYear()}-${pad(stored.getMonth() + 1)}-${pad(stored.getDate())} ${pad(stored.getHours())}:${pad(stored.getMinutes())}:${pad(stored.getSeconds())}`);
  const s = String(stored);
  if (kind === 'date') return s.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '';
  if (kind === 'time') {
    const m = s.match(/(?:^|[T ])(\d{2}):(\d{2})(?::(\d{2}))?/);
    return m ? `${m[1]}:${m[2]}${m[3] ? ':' + m[3] : ''}` : '';
  }
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  return m ? `${m[1]}T${m[2]}:${m[3]}${m[4] ? ':' + m[4] : ''}` : (s.match(/^\d{4}-\d{2}-\d{2}$/) ? `${s}T00:00` : '');
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

export function DateTimeField(props: any) {
  const { field, value, disabled, readonly, errors = [], domId, onBlur, onFocus } = props;
  const kind = kindOf(field);
  const required = !!field.validate?.required;
  const label = field.label || (kind === 'time' ? field.timeLabel : field.dateLabel);
  const min = field.disallowPassedDates && kind !== 'time' ? (kind === 'date' ? today() : `${today()}T00:00`) : undefined;
  const type = kind === 'datetime' ? 'datetime-local' : kind;
  const onInput = (e: any) => props.onChange({ value: toStored(kind, e.target.value) });
  return html`
    <div class=${fieldClass('datetime', { errors, disabled, readonly }, 'fg-datetime')}>
      <${Label} htmlFor=${domId} label=${label} required=${required} />
      <div class="fjs-input-group fg-datetime-group">
        <input id=${domId} class="fjs-input" type=${type} step=${kind === 'date' ? undefined : 1} min=${min}
          value=${toInput(kind, value)} disabled=${disabled} readOnly=${readonly} required=${required}
          aria-describedby=${`${domId}-description ${domId}-error-message`} aria-invalid=${errors.length ? 'true' : undefined}
          onChange=${onInput} onBlur=${() => onBlur?.()} onFocus=${() => onFocus?.()} />
      </div>
      <${Description} id=${`${domId}-description`} description=${field.description} />
      <${Errors} id=${`${domId}-error-message`} errors=${errors} />
    </div>`;
}

DateTimeField.config = {
  ...Datetime.config,
  name: 'Date & time', // the Palette reads `name` before `label`
  label: 'Date & time',
  // form-js checks the value it is given; ours are the stored strings above.
  sanitizeValue: ({ value, formField }: any) => {
    const kind = kindOf(formField);
    return toStored(kind, toInput(kind, value));
  }
};
