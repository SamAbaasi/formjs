import { useState } from 'react';
import type { ComponentProps } from 'react';
import './tooth-chart.css';

type Option = { value: string; label: string };
/** FDI numbers: 18 to 28 in the upper jaw, 48 to 38 in the lower one */
const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const COLORS = ['#f2c230', '#5b8def', '#d43c33', '#8a949e', '#12a594', '#8e4ec6'];
/** each kind of tooth from the front: how wide it is, its crown and its root. The gum line is at 0, the crown below it */
const KINDS = {
  molar: [21, 'M-9 0C-10.5 8-9.5 18-7.5 20.5-5.5 22.5-3.5 19 0 19.5 3.5 19 5.5 22.5 7.5 20.5 9.5 18 10.5 8 9 0 6 3-6 3-9 0Z', 'M-9 1C-9.5-9-8.5-21-6.5-27-5.5-30-3.5-29-3-24-2.5-17-1.5-10 0-10 1.5-10 2.5-17 3-24 3.5-29 5.5-30 6.5-27 8.5-21 9.5-9 9 1Z'],
  premolar: [17, 'M-7 0C-8.5 8-7.5 16.5-4.5 19-1.5 21.5 1.5 21.5 4.5 19 7.5 16.5 8.5 8 7 0 4.5 3-4.5 3-7 0Z', 'M-7 1C-7-10-4.5-22-1.5-29-.5-31 .5-31 1.5-29 4.5-22 7-10 7 1Z'],
  canine: [17, 'M-6.5 0C-8 8-7 15-3.5 19.5-1 24 1 24 3.5 19.5 7 15 8 8 6.5 0 4-4-4-4-6.5 0Z', 'M-6.5 1C-6.5-12-4-25-1.5-32-.5-34 .5-34 1.5-32 4-25 6.5-12 6.5 1Z'],
  side: [15, 'M-5.5 0C-7.5 8-7.5 15-6.5 19-5.5 21 5.5 21 6.5 19 7.5 15 7.5 8 5.5 0 3.5-3.5-3.5-3.5-5.5 0Z', 'M-5.5 1C-5.5-10-3.5-20-1.5-27-.5-29 .5-29 1.5-27 3.5-20 5.5-10 5.5 1Z'],
  front: [19, 'M-7 0C-9.5 8-9.5 16-8.5 21-7.5 23 7.5 23 8.5 21 9.5 16 9.5 8 7 0 4.5-4-4.5-4-7 0Z', 'M-7 1C-7-10-4.5-20-1.5-28-.5-30 .5-30 1.5-28 4.5-20 7-10 7 1Z']
} as const;
/** a jaw: its teeth side by side, and the gum with its waves between them */
const jaw = (numbers: number[], lower: boolean) => {
  const kinds = numbers.map((n) => { const k = n % 10; return KINDS[k > 5 ? 'molar' : k > 3 ? 'premolar' : k === 3 ? 'canine' : k === 2 || lower ? 'side' : 'front']; });
  let x = -kinds.reduce((sum, [w]) => sum + w, 0) / 2;
  const left = x, right = -x;
  let gum = `M${left} 3`;
  const teeth = numbers.map((n, i) => { const [w, crown, root] = kinds[i]; gum += `Q${x + w / 2}-5 ${x + w} 3`; x += w; return { n, x: x - w / 2, w, crown, root }; });
  return { teeth, gum: `${gum}V-24Q${right}-36 ${right - 14}-36H${left + 14}Q${left}-36 ${left}-24Z` };
};
const JAWS = [jaw(UPPER, false), jaw(LOWER, true)];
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
      <svg viewBox="0 0 312 178">
        {JAWS.map(({ teeth, gum }, k) => (
          <g key={k} transform={k ? 'translate(156 118)' : 'translate(156 60)'}>
            <path className="gum" d={gum} transform={k ? 'scale(1 -1)' : undefined} />
            {teeth.map(({ n, x, w, crown, root }) => {
              const at = options.findIndex((o) => o.value === value[n]), fill = at >= 0 ? { fill: COLORS[at % 6] } : undefined;
              return (
                <g key={n} className="tooth" transform={`translate(${x} 0)`} role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled} aria-pressed={at >= 0} aria-label={`Tooth ${n}${say(n) ? `: ${say(n)}` : ''}`} onClick={() => !disabled && press(n)} onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); press(n); } }}>
                  <g transform={k ? 'scale(1 -1)' : undefined}>
                    <rect x={-w / 2} y="-52" width={w} height="78" />
                    <path className="root" d={root} style={fill} />
                    <path className="crown" d={crown} style={fill} />
                  </g>
                  <text y={k ? 48 : -42}>{n}</text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <p role="status">{Object.keys(value).length ? options.filter((o) => Object.values(value).includes(o.value)).map((o) => `${o.label}: ${Object.keys(value).filter((n) => value[n] === o.value).join(', ')}`).join(' · ') : 'No tooth is marked.'}</p>
    </div>
  );
}
