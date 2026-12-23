import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './body-measures.css';

type Body = { heightCm: number; weightKg: number; bmi: number };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Body | null;
  onChange: (value: Body | null) => void;
  feetAndPounds?: boolean;
  disabled?: boolean;
};

const tenth = (n: number) => Math.round(n * 10) / 10, INCH = 2.54, POUND = 0.45359237;
const Box = ({ name, n, disabled, onGive }: { name: string; n: number; disabled?: boolean; onGive: (n: number) => void }) => <label>{name}<input type="number" min={0} step="any" disabled={disabled} value={n || ''} onChange={(e) => onGive(Number(e.target.value))} /></label>;

/** Height and weight, always kept in cm and kg, with the body mass index. It says the number, not what it means. */
export function BodyMeasures({ value, onChange, feetAndPounds = false, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const { heightCm: cm, weightKg: kg } = now ?? { heightCm: 0, weightKg: 0 }, inches = Math.round(cm / INCH), fits = cm >= 50 && cm <= 250 && kg >= 2 && kg <= 400;
  const set = (heightCm: number, weightKg: number) => {
    const next = { heightCm, weightKg, bmi: heightCm ? tenth(weightKg / (heightCm / 100) ** 2) : 0 };
    setNow(next);
    sent.current = heightCm >= 50 && heightCm <= 250 && weightKg >= 2 && weightKg <= 400 ? next : null;
    onChange(sent.current);
  };
  return (
    <div {...rest} role="group" className="body-measures">
      {feetAndPounds ? <>
        <Box name="Feet" n={Math.floor(inches / 12)} disabled={disabled} onGive={(n) => set(tenth((n * 12 + (inches % 12)) * INCH), kg)} />
        <Box name="Inches" n={inches % 12} disabled={disabled} onGive={(n) => set(tenth((Math.floor(inches / 12) * 12 + n) * INCH), kg)} />
        <Box name="Pounds" n={Math.round(kg / POUND)} disabled={disabled} onGive={(n) => set(cm, tenth(n * POUND))} />
      </> : <>
        <Box name="Height in cm" n={cm} disabled={disabled} onGive={(n) => set(n, kg)} />
        <Box name="Weight in kg" n={kg} disabled={disabled} onGive={(n) => set(cm, n)} />
      </>}
      {now && fits && <p role="status">Body mass index <b>{now.bmi}</b></p>}
    </div>
  );
}
