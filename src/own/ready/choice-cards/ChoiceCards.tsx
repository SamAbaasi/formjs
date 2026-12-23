import type { ComponentProps } from 'react';
import './choice-cards.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  columns?: number;
  disabled?: boolean;
};

/** One option per card. In "Express - tomorrow before noon" the second part goes on its own line. */
export function ChoiceCards({ value, onChange, options, columns = 2, disabled, ...rest }: Props) {
  return (
    <div {...rest} role="group" className="choice-cards" style={{ gridTemplateColumns: `repeat(${Math.max(1, columns)}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const [title, ...more] = o.label.split(' - ');
        return (
          <button key={o.value} type="button" disabled={disabled} aria-pressed={o.value === value} onClick={() => onChange(o.value === value ? '' : o.value)}>
            <b>{title}</b>{more.length > 0 && <span>{more.join(' - ')}</span>}
          </button>
        );
      })}
    </div>
  );
}
