import { useState } from 'react';
import type { ComponentProps } from 'react';
import './tooth-chart.css';

type Option = { value: string; label: string };
/** FDI numbers: 18 to 28 in the upper jaw, 48 to 38 in the lower one */
const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const COLORS = ['#f2c230', '#5b8def', '#d43c33', '#8a949e', '#12a594', '#8e4ec6'];
/** where a tooth stands on its half of the mouth, how far it is turned, and how wide it is */
const place = (i: number, lower: boolean) => {
  const a = (Math.PI * (i + 0.5)) / 16, x = 150 - Math.cos(a) * 112, y = 122 - Math.sin(a) * 96, back = Math.abs(i - 7.5);
  return { x, y: lower ? 270 - y : y, turn: ((lower ? -1 : 1) * (a * 180)) / Math.PI - (lower ? -90 : 90), w: back > 4.5 ? 23 : back > 2 ? 18 : 16, h: back > 4.5 ? 22 : 20 };
};
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, string> | null;
  onChange: (value: Record<string, string> | null) => void;
  options: Option[];
  disabled?: boolean;
};

/** All 32 teeth. Choose what to mark, then press the teeth it is true for. */
export function ToothChart({ value: given, onChange, options, disabled, ...rest }: Props) {
  const value = given ?? {};
  const [tool, setTool] = useState(options[0]?.value ?? '');
  const press = (n: number) => { const { [n]: had, ...others } = value; onChange(had === tool ? others : { ...others, [n]: tool }); };
  const say = (n: number) => options.find((o) => o.value === value[n])?.label;
  return (
    <div {...rest} role="group" className="tooth-chart">
      <div className="tools" role="group" aria-label="What to mark">
        {options.map((o, i) => <button key={o.value} type="button" aria-pressed={o.value === tool} disabled={disabled} onClick={() => setTool(o.value)}><i style={{ background: COLORS[i % 6] }} />{o.label}</button>)}
      </div>
      <svg viewBox="0 0 300 270">
        <text x="150" y="104">upper</text><text x="150" y="174">lower</text>
        {[UPPER, LOWER].map((row, k) => row.map((n, i) => {
          const t = place(i, k === 1), at = options.findIndex((o) => o.value === value[n]);
          return (
            <g key={n} transform={`translate(${t.x} ${t.y})`} role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled} aria-pressed={at >= 0} aria-label={`Tooth ${n}${say(n) ? `: ${say(n)}` : ''}`} onClick={() => !disabled && press(n)} onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); press(n); } }}>
              <rect x={-t.w / 2} y={-t.h / 2} width={t.w} height={t.h} rx="7" transform={`rotate(${t.turn})`} style={at >= 0 ? { fill: COLORS[at % 6] } : undefined} />
              <text y="3" className={at === 0 || at < 0 ? '' : 'light'}>{n}</text>
            </g>
          );
        }))}
      </svg>
      <p role="status">{Object.keys(value).length ? options.filter((o) => Object.values(value).includes(o.value)).map((o) => `${o.label}: ${Object.keys(value).filter((n) => value[n] === o.value).join(', ')}`).join(' · ') : 'No tooth is marked.'}</p>
    </div>
  );
}
