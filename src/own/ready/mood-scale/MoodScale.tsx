import type { ComponentProps } from 'react';
import './mood-scale.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  lowLabel?: string;
  highLabel?: string;
  disabled?: boolean;
};

const MOUTHS = ['M8 17q4-4 8 0', 'M8 16.5q4-2 8 0', 'M8 16h8', 'M8 15q4 2.5 8 0', 'M7.5 14q4.5 5 9 0'];

/** Five faces: 1 is the worst, 5 is the best. */
export function MoodScale({ value, onChange, lowLabel = 'Bad', highLabel = 'Great', disabled, ...rest }: Props) {
  return (
    <div {...rest} role="group" className="mood-scale">
      {MOUTHS.map((mouth, i) => (
        <button key={i} type="button" disabled={disabled} aria-pressed={value === i + 1} onClick={() => onChange(value === i + 1 ? null : i + 1)}
          aria-label={i + 1 + ' of 5' + (i === 0 ? ', ' + lowLabel : i === 4 ? ', ' + highLabel : '')}>
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" /><path d={'M9 9v1m6-1v1' + mouth} />
          </svg>
        </button>
      ))}
      <span aria-hidden="true">{lowLabel}</span><span aria-hidden="true">{highLabel}</span>
    </div>
  );
}
