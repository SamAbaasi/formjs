import type { ComponentProps } from 'react';
import './score-scale.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  lowLabel?: string;
  highLabel?: string;
  disabled?: boolean;
};

/** One number in a row, such as "How likely is it, from 0 to 10?" */
export function ScoreScale({ value, onChange, min = 0, max = 10, lowLabel = 'Not likely', highLabel = 'Very likely', disabled, ...rest }: Props) {
  const numbers = Array.from({ length: Math.max(0, max - min) + 1 }, (_, i) => min + i);
  return (
    <div {...rest} role="group" className="score-scale">
      <div>
        {numbers.map((n) => (
          <button key={n} type="button" disabled={disabled} aria-pressed={n === value} onClick={() => onChange(n === value ? null : n)}>{n}</button>
        ))}
      </div>
      <p><span>{lowLabel}</span><span>{highLabel}</span></p>
    </div>
  );
}
