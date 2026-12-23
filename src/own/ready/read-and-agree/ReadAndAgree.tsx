import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './read-and-agree.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: boolean;
  onChange: (value: boolean) => void;
  text?: string;
  agree?: string;
  disabled?: boolean;
};

/** The box can be ticked after the text was scrolled to its end. */
export function ReadAndAgree({ value, onChange, text = 'We use your answers only to handle this request. They are kept for two years and then deleted. You can ask us at any time which answers we have, correct them, or have them deleted earlier. We do not pass them on to anybody else. If something is not clear, please ask before you send the form.', agree = 'I have read this and agree', disabled, ...rest }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState('');
  const read = seen === text;
  const look = () => { const b = box.current; if (b && b.scrollTop + b.clientHeight >= b.scrollHeight - 4) setSeen(text); };
  // a short text needs no scrolling
  useEffect(() => { const t = setTimeout(look); return () => clearTimeout(t); });
  return (
    <div {...rest} role="group" className="read-and-agree">
      <div ref={box} tabIndex={0} role="region" aria-label="Text to read" onScroll={look}>{text}</div>
      <label><input type="checkbox" disabled={disabled || (!read && !value)} checked={value} onChange={(e) => onChange(e.target.checked)} /> {agree}</label>
      {!read && !value && <p>Scroll to the end first.</p>}
    </div>
  );
}
