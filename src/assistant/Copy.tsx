import { useState } from 'react';

export function Copy({ text, label = 'Copy', disabled, primary }: { text: string; label?: string; disabled?: boolean; primary?: boolean }) {
  const [done, setDone] = useState(false);
  return <button type="button" className={primary ? 'btn primary' : 'btn'} disabled={disabled} onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {})}>{done ? 'Copied' : label}</button>;
}
