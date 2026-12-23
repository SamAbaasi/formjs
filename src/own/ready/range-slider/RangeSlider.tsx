import type { CSSProperties, ComponentProps } from 'react';
import './range-slider.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number[];
  onChange: (value: number[]) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
};

/** A lowest and a highest number. The value is a list of the two. */
export function RangeSlider({ value, onChange, min = 0, max = 100, step = 1, unit = '', disabled, ...rest }: Props) {
  const [low, high] = value.length === 2 ? value : [min, max];
  const at = (n: number) => (max > min ? ((n - min) / (max - min)) * 100 : 0) + '%';
  const end = (label: string, n: number, set: (n: number) => number[]) => (
    <input type="range" aria-label={label} min={min} max={max} step={step} value={n} disabled={disabled} onChange={(e) => onChange(set(Number(e.target.value)))} />
  );
  return (
    <div {...rest} role="group" className="range-slider">
      <div style={{ '--low': at(low), '--high': at(high) } as CSSProperties}>
        {end('From', low, (n) => [Math.min(n, high), high])}
        {end('To', high, (n) => [low, Math.max(n, low)])}
      </div>
      <output>{low} – {high}{unit && ' ' + unit}</output>
    </div>
  );
}
