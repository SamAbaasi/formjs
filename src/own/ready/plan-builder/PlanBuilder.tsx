import type { ComponentProps } from 'react';
import './plan-builder.css';

type Plan = { data: string; minutes: string; extras: string[]; price: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Plan | null;
  onChange: (value: Plan | null) => void;
  dataSteps?: string;
  minuteSteps?: string;
  extras?: string;
  currency?: string;
  disabled?: boolean;
};

/** "20 GB: 10, 50 GB: 15" gives names and prices */
const list = (text: string) => text.split(',').map((x) => { const at = x.lastIndexOf(':'); return { name: x.slice(0, at).trim(), price: Number(x.slice(at + 1)) || 0 }; }).filter((x) => x.name);

/** A phone plan put together by the customer: data, minutes and extras, with the price per month. */
export function PlanBuilder({ value, onChange, dataSteps = '5 GB: 6, 20 GB: 10, 50 GB: 15, No limit: 25', minuteSteps = '100: 2, 500: 5, No limit: 9', extras = 'Use it abroad: 5, Second SIM: 3, Music streaming: 4', currency = 'EUR', disabled, ...rest }: Props) {
  const all = { data: list(dataSteps), minutes: list(minuteSteps), extras: list(extras) };
  const now = value ?? { data: '', minutes: '', extras: [], price: 0 };
  const price = (p: Plan) => (all.data.find((x) => x.name === p.data)?.price ?? 0) + (all.minutes.find((x) => x.name === p.minutes)?.price ?? 0) + all.extras.reduce((sum, x) => sum + (p.extras.includes(x.name) ? x.price : 0), 0);
  const set = (more: Partial<Plan>) => { const next = { ...now, data: now.data || all.data[0]?.name || '', minutes: now.minutes || all.minutes[0]?.name || '', ...more }; onChange({ ...next, price: price(next) }); };
  const steps = (key: 'data' | 'minutes', label: string) => {
    const at = all[key].findIndex((x) => x.name === now[key]);
    return (
      <div role="group" aria-label={label} className="steps">
        <p><span>{label}</span><b>{now[key] || '–'}</b></p>
        <div>{all[key].map((x, i) => <button key={x.name} type="button" className={i <= at ? 'full' : ''} aria-pressed={i === at} disabled={disabled} onClick={() => set({ [key]: x.name })}>{x.name}</button>)}</div>
      </div>
    );
  };
  return (
    <div {...rest} role="group" className="plan-builder">
      {steps('data', 'Data')}
      {steps('minutes', 'Minutes')}
      <div className="extras">
        {all.extras.map((x) => <label key={x.name}><input type="checkbox" disabled={disabled} checked={now.extras.includes(x.name)} onChange={(e) => set({ extras: e.target.checked ? [...now.extras, x.name] : now.extras.filter((y) => y !== x.name) })} />{x.name}<small>+{x.price}</small></label>)}
      </div>
      <p className="price" role="status"><span>{value ? [now.data, `${now.minutes} minutes`, ...now.extras].join(' · ') : 'Put your plan together.'}</span><b>{price(now)}<small> {currency} a month</small></b></p>
    </div>
  );
}
