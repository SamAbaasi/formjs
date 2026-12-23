import type { ComponentProps } from 'react';
import './yes-no.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: boolean | null;
  onChange: (value: boolean | null) => void;
  yesLabel?: string;
  noLabel?: string;
  disabled?: boolean;
};

/** Unlike a checkbox it knows "not answered yet": the value is true, false or null. */
export function YesNo({ value, onChange, yesLabel = 'Yes', noLabel = 'No', disabled, ...rest }: Props) {
  return (
    <div {...rest} role="group" className="yes-no">
      {[true, false].map((is) => (
        <button key={String(is)} type="button" disabled={disabled} aria-pressed={value === is} onClick={() => onChange(value === is ? null : is)}>{is ? yesLabel : noLabel}</button>
      ))}
    </div>
  );
}
