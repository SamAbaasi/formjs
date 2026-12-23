import type { ComponentProps } from 'react';
import './two-lists.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  options: Option[];
  leftTitle?: string;
  rightTitle?: string;
  disabled?: boolean;
};

/** Press an option to move it to the other list. The value is the right list. */
export function TwoLists({ value, onChange, options, leftTitle = 'Available', rightTitle = 'Chosen', disabled, ...rest }: Props) {
  const list = (title: string, shown: Option[], next: (v: string) => string[]) => (
    <div>
      <p>{title} ({shown.length})</p>
      <ul>{shown.map((o) => <li key={o.value}><button type="button" disabled={disabled} onClick={() => onChange(next(o.value))}>{o.label}</button></li>)}</ul>
    </div>
  );
  return (
    <div {...rest} role="group" className="two-lists">
      {list(leftTitle, options.filter((o) => !value.includes(o.value)), (v) => [...value, v])}
      {list(rightTitle, options.filter((o) => value.includes(o.value)), (v) => value.filter((x) => x !== v))}
    </div>
  );
}
