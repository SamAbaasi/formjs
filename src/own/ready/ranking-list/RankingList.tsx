import { useState } from 'react';
import type { ComponentProps } from 'react';
import './ranking-list.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  options: Option[];
  disabled?: boolean;
};

/** Put the options in order, by dragging or with the arrows. The value is the whole order, first to last. */
export function RankingList({ value, onChange, options, disabled, ...rest }: Props) {
  const [held, setHeld] = useState(-1);
  const known = value.filter((v) => options.some((o) => o.value === v));
  const order = [...known, ...options.map((o) => o.value).filter((v) => !known.includes(v))];
  const move = (from: number, to: number) => {
    if (disabled || from < 0 || to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  return (
    <div {...rest} role="group" className="ranking-list">
      <ol>
        {order.map((v, i) => {
          const label = options.find((o) => o.value === v)!.label;
          return (
            <li key={v} draggable={!disabled} className={i === held ? 'held' : ''} onDragStart={() => setHeld(i)} onDragEnd={() => setHeld(-1)}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); move(held, i); setHeld(-1); }}>
              <span>{label}</span>
              <button type="button" aria-label={'Move ' + label + ' up'} disabled={disabled || i === 0} onClick={() => move(i, i - 1)}>↑</button>
              <button type="button" aria-label={'Move ' + label + ' down'} disabled={disabled || i === order.length - 1} onClick={() => move(i, i + 1)}>↓</button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
