import type { ComponentProps } from 'react';
import './star-rating.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  max?: number;
  size?: 'small' | 'large';
  disabled?: boolean;
};

/** Press the same star again to take the rating away. */
export function StarRating({ value, onChange, max = 5, size = 'small', disabled, ...rest }: Props) {
  return (
    <div {...rest} role="group" className={'star-rating ' + size}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" aria-label={n + ' of ' + max} aria-pressed={n === value} disabled={disabled}
          className={n <= (value ?? 0) ? 'on' : ''} onClick={() => onChange(n === value ? null : n)}>★</button>
      ))}
    </div>
  );
}
