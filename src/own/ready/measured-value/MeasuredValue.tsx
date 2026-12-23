import type { ComponentProps } from 'react';
import './measured-value.css';

type Measured = { value: number; ok: boolean };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Measured | null;
  onChange: (value: Measured | null) => void;
  least?: number;
  most?: number;
  unit?: string;
  step?: number;
  disabled?: boolean;
};

/** A reading and the range it should be in. A value outside is kept and marked, so your process can act on it. */
export function MeasuredValue({ value, onChange, least = 4, most = 6, unit = 'bar', step = 0.1, disabled, ...rest }: Props) {
  const width = most - least || 1, place = (n: number) => Math.min(100, Math.max(0, ((n - least + width) / (3 * width)) * 100));
  return (
    <div {...rest} role="group" className="measured-value">
      <div>
        <input type="number" aria-label={`Value in ${unit}`} step={step} disabled={disabled} value={value?.value ?? ''} onChange={(e) => { const n = Number(e.target.value); onChange(e.target.value === '' ? null : { value: n, ok: n >= least && n <= most }); }} />
        <span aria-hidden="true">{unit}</span>
        <i aria-hidden="true"><b />{value && <em className={value.ok ? '' : 'out'} style={{ left: `${place(value.value)}%` }} />}</i>
      </div>
      <p role="status">{!value ? `It should be between ${least} and ${most} ${unit}.` : value.ok ? '✓ In the range' : <strong>{value.value < least ? 'Below' : 'Above'} the range of {least} to {most} {unit}</strong>}</p>
    </div>
  );
}
