import { useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './outline-marks.css';

type Option = { value: string; label: string };
type Mark = { x: number; y: number; kind: string; note: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Mark[];
  onChange: (value: Mark[]) => void;
  options: Option[];
  outline?: 'person' | 'room';
  most?: number;
  disabled?: boolean;
};

/** a person in a few round strokes, once from the front and once from the back */
const person = (x: number, name: string) => (
  <g key={name} transform={`translate(${x} 0)`}>
    <circle cx="0" cy="25" r="14" /><path d="M-6 36h12v12H-6zM-21 48h42q9 0 9 9l-6 46 2 26h-52l2-26-6-46q0-9 9-9z" />
    <path className="limb" d="M-26 57l-10 38-4 32M26 57l10 38 4 32" /><path className="limb leg" d="M-13 124l-2 48-1 40M13 124l2 48 1 40" />
    <text y="238">{name}</text>
  </g>
);
const OUTLINES = {
  person: { box: '0 0 300 246', drawing: <>{person(85, 'front')}{person(215, 'back')}</> },
  room: { box: '0 0 300 200', drawing: <path className="wall" d="M40 20h220v160H40zM40 76v46M112 20h74M260 120v36M176 180h44M176 180a44 44 0 0 1 44-44v44" /> }
};
const near = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;

/** Press on the drawing where something is. Each mark gets a number, a kind and a note; only the places are kept. */
export function OutlineMarks({ value, onChange, options, outline = 'person', most = 10, disabled, ...rest }: Props) {
  const plan = useRef<HTMLDivElement>(null), [moving, setMoving] = useState(-1);
  const at = (e: { clientX: number; clientY: number }) => { const box = plan.current!.getBoundingClientRect(); return { x: near((e.clientX - box.left) / box.width), y: near((e.clientY - box.top) / box.height) }; };
  const set = (i: number, part: Partial<Mark>) => onChange(value.map((m, k) => (k === i ? { ...m, ...part } : m)));
  const add = (x: number, y: number) => { if (!disabled && value.length < most) onChange([...value, { x, y, kind: options[0]?.value ?? '', note: '' }]); };
  const step = (key: string) => ({ ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] })[key];
  return (
    <div {...rest} role="group" className="outline-marks">
      <div ref={plan} className="plan" onPointerMove={(e) => { if (moving >= 0) set(moving, at(e)); }} onPointerUp={() => setMoving(-1)} onPointerLeave={() => setMoving(-1)}>
        <svg viewBox={OUTLINES[outline].box} aria-hidden="true" onClick={(e) => { const p = at(e); add(p.x, p.y); }}>{OUTLINES[outline].drawing}</svg>
        {value.map((m, i) => <button key={i} type="button" aria-label={`Mark ${i + 1}: move it with the arrow keys`} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }} disabled={disabled} onPointerDown={() => setMoving(i)} onKeyDown={(e) => { const by = step(e.key); if (by) { e.preventDefault(); set(i, { x: near(m.x + by[0]), y: near(m.y + by[1]) }); } }}>{i + 1}</button>)}
      </div>
      {value.map((m, i) => (
        <p key={i}>
          <b>{i + 1}</b>
          <select aria-label={`Kind of mark ${i + 1}`} disabled={disabled} value={m.kind} onChange={(e) => set(i, { kind: e.target.value })}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          <input type="text" aria-label={`Note for mark ${i + 1}`} placeholder="Note" disabled={disabled} value={m.note} onChange={(e) => set(i, { note: e.target.value })} />
          <button type="button" className="drop" aria-label={`Remove mark ${i + 1}`} disabled={disabled} onClick={() => onChange(value.filter((_, k) => k !== i))}>×</button>
        </p>
      ))}
      {value.length < most && <button type="button" className="add" disabled={disabled} onClick={() => add(0.5, 0.5)}>{value.length ? 'Add a mark' : 'Press on the drawing, or here'}</button>}
    </div>
  );
}
