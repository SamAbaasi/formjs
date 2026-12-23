import type { ComponentProps } from 'react';
import './item-amounts.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, number> | null;
  onChange: (value: Record<string, number>) => void;
  options: Option[];
  most?: number;
  disabled?: boolean;
};

/** How many of each. The value has only the items with an amount. */
export function ItemAmounts({ value, onChange, options, most = 20, disabled, ...rest }: Props) {
  const set = (item: string, n: number) => {
    const next = { ...value, [item]: n };
    if (n <= 0) delete next[item];
    onChange(next);
  };
  return (
    <div {...rest} role="group" className="item-amounts">
      {options.map((o) => {
        const n = value?.[o.value] ?? 0;
        return (
          <div key={o.value}>
            <span>{o.label}</span>
            <button type="button" aria-label={'Less ' + o.label} disabled={disabled || n === 0} onClick={() => set(o.value, n - 1)}>−</button>
            <output aria-label={o.label}>{n}</output>
            <button type="button" aria-label={'More ' + o.label} disabled={disabled || n >= most} onClick={() => set(o.value, n + 1)}>+</button>
          </div>
        );
      })}
    </div>
  );
}
