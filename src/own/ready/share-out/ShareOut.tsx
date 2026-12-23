import type { ComponentProps } from 'react';
import './share-out.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, number> | null;
  onChange: (value: Record<string, number>) => void;
  options: Option[];
  total?: number;
  unit?: string;
  disabled?: boolean;
};

/** Share out 100 % between the options; the line below says what is left. */
export function ShareOut({ value, onChange, options, total = 100, unit = '%', disabled, ...rest }: Props) {
  const left = total - options.reduce((sum, o) => sum + (value?.[o.value] ?? 0), 0);
  return (
    <div {...rest} role="group" className="share-out">
      {options.map((o) => {
        const n = value?.[o.value] ?? 0;
        return (
          <div key={o.value}>
            <span>{o.label}</span>
            <progress max={total} value={n} aria-hidden="true" />
            <input type="number" aria-label={o.label} min={0} max={n + left} disabled={disabled} value={value?.[o.value] ?? ''} placeholder="0" onChange={(e) => onChange({ ...value, [o.value]: Math.max(0, Number(e.target.value)) })} />
          </div>
        );
      })}
      <p className={left === 0 ? 'done' : left < 0 ? 'over' : ''} role="status">{left === 0 ? 'All shared out' : left > 0 ? `${left} ${unit} left` : `${-left} ${unit} too many`}</p>
    </div>
  );
}
