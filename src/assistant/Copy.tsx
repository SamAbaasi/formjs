import { useState } from 'react';

/**
 * Copies at once and says whether it worked. A link that opens another tab takes the focus away, and a page without the
 * focus may not write to the clipboard any more: a promise would come too late.
 */
export function copyNow(text: string): boolean {
  let put = false;
  const onCopy = (e: ClipboardEvent) => { if (!e.clipboardData) return; e.clipboardData.setData('text/plain', text); e.preventDefault(); e.stopImmediatePropagation(); put = true; };
  const run = () => { try { return document.execCommand('copy'); } catch { return false; } };
  document.addEventListener('copy', onCopy, true);
  try {
    if (run() && put) return true;
    // Safari copies only when something is selected
    const was = document.activeElement as HTMLElement | null;
    const box = document.createElement('textarea');
    box.value = text; box.readOnly = true; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.append(box);
    box.focus({ preventScroll: true }); box.setSelectionRange(0, text.length);
    const done = run();
    box.remove(); was?.focus?.({ preventScroll: true });
    return done;
  } finally { document.removeEventListener('copy', onCopy, true); }
}

export function Copy({ text, label = 'Copy', disabled, primary }: { text: string; label?: string; disabled?: boolean; primary?: boolean }) {
  const [done, setDone] = useState(false);
  return <button type="button" className={primary ? 'btn primary' : 'btn'} disabled={disabled} onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {})}>{done ? 'Copied' : label}</button>;
}
