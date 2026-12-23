import type { ComponentProps } from 'react';
import './button-choice.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  disabled?: boolean;
};

/** One of a few options, all of them in sight. */
export function ButtonChoice({ value, onChange, options, disabled, ...rest }: Props) {
  return (
    <div {...rest} role="group" className="button-choice">
      {options.map((o) => (
        <button key={o.value} type="button" disabled={disabled} aria-pressed={o.value === value} onClick={() => onChange(o.value === value ? '' : o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
