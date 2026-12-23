import type { ComponentProps } from 'react';
import './cover-picker.css';

type Cover = { cover: string; price: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Cover | null;
  onChange: (value: Cover | null) => void;
  covers?: string;
  currency?: string;
  disabled?: boolean;
};

/** "Basic 12: Fire, Water; Plus 19: Fire, Water, Theft" gives the covers with their prices and what is in them */
const read = (text: string) => text.split(';').map((x) => { const [head, what = ''] = x.split(':'), [, name, price] = head.trim().match(/^(.*?)\s+([\d.]+)$/) ?? ['', head.trim(), '0']; return { name, price: Number(price), what: what.split(',').map((y) => y.trim()).filter(Boolean) }; }).filter((x) => x.name);

/** Choose a cover side by side: what is in it, and what it costs. */
export function CoverPicker({ value, onChange, covers = 'Basic 12: Fire, Water; Plus 19: Fire, Water, Storm, Theft; Full 29: Fire, Water, Storm, Theft, Glass, Bicycle', currency = 'EUR', disabled, ...rest }: Props) {
  const all = read(covers), rows = [...new Set(all.flatMap((c) => c.what))];
  return (
    <div {...rest} role="group" className="cover-picker">
      <div className="covers">
        {all.map((c) => (
          <button key={c.name} type="button" aria-pressed={c.name === value?.cover} disabled={disabled} onClick={() => onChange({ cover: c.name, price: c.price })}>
            <span className="name">{c.name} </span>
            <span className="price"><b>{c.price}</b> {currency} a month </span>
            {rows.map((r) => <span key={r} className={c.what.includes(r) ? 'in' : 'out'}>{!c.what.includes(r) && <i>without </i>}{r} </span>)}
          </button>
        ))}
      </div>
    </div>
  );
}
