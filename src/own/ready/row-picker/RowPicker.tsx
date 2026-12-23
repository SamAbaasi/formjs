import type { ComponentProps } from 'react';
import './row-picker.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  options: Option[];
  sumColumn?: number;
  unit?: string;
  disabled?: boolean;
};

const number = (text = '') => Number(text.replace(/[^\d.-]/g, '')) || 0;

/** Tick the rows that count and see their sum. An option is one row: "12 Dec | Book shop | 24.90". */
export function RowPicker({ value, onChange, options, sumColumn = 3, unit = 'EUR', disabled, ...rest }: Props) {
  const rows = options.map((o) => ({ id: o.value, cells: o.label.split('|').map((c) => c.trim()) }));
  const picked = rows.filter((r) => value.includes(r.id)), sum = picked.reduce((all, r) => all + number(r.cells[sumColumn - 1]), 0);
  const set = (id: string) => onChange(rows.map((r) => r.id).filter((r) => (r === id ? !value.includes(r) : value.includes(r))));
  return (
    <div {...rest} role="group" className="row-picker">
      <table>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={value.includes(r.id) ? 'on' : ''}>
              <td><input type="checkbox" id={`${rest.id ?? 'row'}-${r.id}`} aria-label={r.cells.join(', ')} disabled={disabled} checked={value.includes(r.id)} onChange={() => set(r.id)} /></td>
              {r.cells.map((c, i) => <td key={i} className={i + 1 === sumColumn ? 'sum' : ''}><label htmlFor={`${rest.id ?? 'row'}-${r.id}`}>{c}</label></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p role="status">{picked.length === 1 ? '1 row' : `${picked.length} rows`}{sumColumn > 0 && `, ${sum.toFixed(2)} ${unit}`}</p>
    </div>
  );
}
