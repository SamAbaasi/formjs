import type { ComponentProps } from 'react';
import './number-stepper.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
};

/** Minus, the number, plus: for small amounts such as people or pieces. */
export function NumberStepper({ value, onChange, min = 0, max = 10, step = 1, disabled, ...rest }: Props) {
  const now = value ?? min, to = (n: number) => onChange(Math.min(max, Math.max(min, Number(n.toFixed(6)))));
  return (
    <div {...rest} role="group" className="number-stepper">
      <button type="button" aria-label="Less" disabled={disabled || now <= min} onClick={() => to(now - step)}>−</button>
      <output aria-live="polite">{value ?? '–'}</output>
      <button type="button" aria-label="More" disabled={disabled || now >= max} onClick={() => to(value === null ? min + step : now + step)}>+</button>
    </div>
  );
}
