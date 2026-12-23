import type { CSSProperties, ComponentProps } from 'react';
import './number-slider.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
};

/** The number is in sight while you move the handle. */
export function NumberSlider({ value, onChange, min = 0, max = 100, step = 1, unit = '', disabled, ...rest }: Props) {
  const at = value ?? min, part = max > min ? ((at - min) / (max - min)) * 100 : 0;
  return (
    <div className="number-slider">
      <input {...rest} type="range" min={min} max={max} step={step} value={at} disabled={disabled} style={{ '--part': part + '%' } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{value === null ? '–' : value + (unit && ' ' + unit)}</output>
    </div>
  );
}
