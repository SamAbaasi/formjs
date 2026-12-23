import type { ComponentProps } from 'react';
import './chip-choice.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  options: Option[];
  most?: number;
  disabled?: boolean;
};

/** Several options as chips. "most" limits how many can be chosen; 0 is no limit. */
export function ChipChoice({ value, onChange, options, most = 0, disabled, ...rest }: Props) {
  const full = most > 0 && value.length >= most;
  return (
    <div {...rest} role="group" className="chip-choice">
      {options.map((o) => {
        const on = value.includes(o.value);
        return <button key={o.value} type="button" disabled={disabled || (full && !on)} aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}>{o.label}</button>;
      })}
    </div>
  );
}
