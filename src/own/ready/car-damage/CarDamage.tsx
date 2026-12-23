import { useState } from 'react';
import type { ComponentProps } from 'react';
import './car-damage.css';

type Option = { value: string; label: string };
type Damage = { part: string; damage: string; note: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Damage[];
  onChange: (value: Damage[]) => void;
  options: Option[];
  disabled?: boolean;
};

/** the car from above, with its sides folded out and its front on the left */
const MIDDLE: [string, string, string][] = [
  ['front-bumper', 'Front bumper', 'M34 72c-14 2-21 16-21 38s7 36 21 38z'],
  ['hood', 'Hood', 'M39 76q0-3 4-3l75 5v64l-75 5q-4 0-4-3z'],
  ['windscreen', 'Windscreen', 'M123 79l30 6v50l-30 6q4-31 0-62z'],
  ['roof', 'Roof', 'M158 85h86q4 25 0 50h-86z'],
  ['rear-window', 'Rear window', 'M249 85l26-6q-3 31 0 62l-26-6q3-25 0-50z'],
  ['trunk', 'Trunk', 'M280 78l44-4q4 0 4 4v64q0 4-4 4l-44-4z'],
  ['rear-bumper', 'Rear bumper', 'M333 73c12 2 17 16 17 37s-5 35-17 37z']
];
const SIDE: [string, string, string][] = [
  ['front-fender', 'front fender', 'M44 152l75 7v39h-14a23 23 0 0 0-46 0H46q-8 0-8-9v-28q0-9 6-9z'],
  ['windows', 'windows', 'M130 156l26-16h88l25 16z'],
  ['front-door', 'front door', 'M124 160h74v38h-74z'],
  ['rear-door', 'rear door', 'M203 160h68v18q-14 4-16 20h-52z'],
  ['rear-fender', 'rear fender', 'M276 159l48-7q20 2 20 14v24q0 8-8 8h-15a23 23 0 0 0-45-9z'],
  ['front-wheel', 'front wheel', 'M66 198a16 16 0 1 0 32 0a16 16 0 1 0-32 0z'],
  ['rear-wheel', 'rear wheel', 'M282 198a16 16 0 1 0 32 0a16 16 0 1 0-32 0z']
];
const PARTS = [...MIDDLE.map(([id, name, d]) => ({ id, name, d, turned: false })), ...SIDE.map(([id, name, d]) => ({ id: `left-${id}`, name: `Left ${name}`, d, turned: false })), ...SIDE.map(([id, name, d]) => ({ id: `right-${id}`, name: `Right ${name}`, d, turned: true }))];
const COLORS = ['#f2c230', '#ee8a2a', '#d43c33', '#7c1f1f'];

/** Press the part of the car that is damaged, then say how badly. The options go from light to heavy. */
export function CarDamage({ value, onChange, options, disabled, ...rest }: Props) {
  const [open, setOpen] = useState(value[0]?.part ?? '');
  const of = (part: string) => value.find((d) => d.part === part), color = (d?: Damage) => (d ? COLORS[Math.min(3, Math.max(0, options.findIndex((o) => o.value === d.damage)))] : undefined);
  const part = PARTS.find((p) => p.id === open), now = of(open);
  const set = (more: Partial<Damage>) => onChange(now ? value.map((d) => (d === now ? { ...d, ...more } : d)) : [...value, { part: open, damage: options[0]?.value ?? '', note: '', ...more }]);
  return (
    <div {...rest} role="group" className="car-damage">
      <svg viewBox="-12 0 374 220">
        <text x="4" y="110" transform="rotate(-90 4 110)" textAnchor="middle">Front</text>
        {PARTS.map((p) => (
          <path
            key={p.id} d={p.d} transform={p.turned ? 'matrix(1 0 0 -1 0 220)' : undefined} style={{ fill: color(of(p.id)) }} className={/wheel$/.test(p.id) ? 'wheel' : /wind/.test(p.id) ? 'glass' : ''}
            role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled} aria-pressed={!!of(p.id)} aria-current={p.id === open || undefined} aria-label={`${p.name}${of(p.id) ? `: ${options.find((o) => o.value === of(p.id)!.damage)?.label}` : ''}`}
            onClick={() => !disabled && setOpen(p.id)} onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen(p.id); } }}
          ><title>{p.name}</title></path>
        ))}
      </svg>
      {!part ? <p>Press the part that is damaged.</p> : (
        <div className="part">
          <b>{part.name}</b>
          <span role="group" aria-label={`Damage: ${part.name}`}>
            {options.map((o, i) => <button key={o.value} type="button" aria-pressed={now?.damage === o.value} disabled={disabled} onClick={() => set({ damage: o.value })}><i style={{ background: COLORS[Math.min(i, 3)] }} />{o.label}</button>)}
          </span>
          {now && <input type="text" aria-label={`Note: ${part.name}`} placeholder="What happened there?" disabled={disabled} value={now.note} onChange={(e) => set({ note: e.target.value })} />}
        </div>
      )}
      {value.length > 0 && (
        <ul>
          {value.map((d) => { const name = PARTS.find((p) => p.id === d.part)?.name ?? d.part; return (
            <li key={d.part} className={d.part === open ? 'on' : ''}>
              <button type="button" disabled={disabled} onClick={() => setOpen(d.part)}><i style={{ background: color(d) }} />{name}</button>
              <button type="button" className="drop" aria-label={`Not damaged: ${name}`} disabled={disabled} onClick={() => onChange(value.filter((x) => x !== d))}>×</button>
            </li>
          ); })}
        </ul>
      )}
    </div>
  );
}
