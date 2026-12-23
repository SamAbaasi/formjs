import type { ComponentProps } from 'react';
import './code-boxes.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  boxes?: number;
  letters?: boolean;
  disabled?: boolean;
};

/** A code from a message or a card. It is one input, so pasting and autofill work. */
export function CodeBoxes({ value, onChange, boxes = 6, letters = false, disabled, ...rest }: Props) {
  const clean = (text: string) => text.toUpperCase().replace(letters ? /[^A-Z0-9]/g : /\D/g, '').slice(0, boxes);
  return (
    <div className="code-boxes">
      {Array.from({ length: boxes }, (_, i) => <span key={i} aria-hidden="true" className={i === Math.min(value.length, boxes - 1) ? 'next' : ''}>{value[i] ?? ''}</span>)}
      <input {...rest} type="text" inputMode={letters ? 'text' : 'numeric'} autoComplete="one-time-code" disabled={disabled} value={value} onChange={(e) => onChange(clean(e.target.value))} />
    </div>
  );
}
