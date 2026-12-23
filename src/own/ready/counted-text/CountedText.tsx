import type { ComponentProps } from 'react';
import './counted-text.css';

type Props = Omit<ComponentProps<'textarea'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  most?: number;
  rows?: number;
  disabled?: boolean;
};

/** A text area that says how many characters are left. */
export function CountedText({ value, onChange, most = 200, rows = 3, disabled, ...rest }: Props) {
  const left = most - value.length;
  return (
    <div className="counted-text">
      <textarea {...rest} rows={rows} maxLength={most} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} />
      <progress max={most} value={value.length} aria-hidden="true" />
      <span className={left <= most / 10 ? 'few' : ''}>{left} left</span>
    </div>
  );
}
