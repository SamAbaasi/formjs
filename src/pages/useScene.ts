/** Pictures that move by themselves on Home: only while they are on the screen, and until the reader takes over. */
import { useEffect, useRef, type RefObject } from 'react';

/** the button "Pause the pictures" */
export const moving = { paused: false };
type Loop = (wait: (ms: number) => Promise<void>) => Promise<void>;

/** Runs `loop` again and again. It rests while the reader points at the picture, and `stop` ends it for good. */
export function useScene<T extends Element>(loop: Loop, first = 0): { ref: RefObject<T | null>; stop: () => void } {
  const ref = useRef<T>(null), over = useRef(false), run = useRef(loop);
  run.current = loop;
  useEffect(() => {
    const el = ref.current;
    if (!el || over.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let gone = false, seen = false, held = false, timer = 0;
    /** ms of time in which the picture can be seen and nobody holds it */
    const wait = (ms: number) => new Promise<void>((done) => {
      let left = ms, last = performance.now();
      const tick = () => {
        if (gone || over.current) return;
        const now = performance.now(), going = seen && !held && !moving.paused && !document.hidden;
        if (going) left -= now - last;
        last = now;
        if (left <= 0) done(); else timer = window.setTimeout(tick, going ? Math.min(left, 60) : 300);
      };
      tick();
    });
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: .4 });
    const hold = () => { held = true; }, free = () => { held = false; };
    watch.observe(el);
    const on = [['pointerenter', hold], ['pointerleave', free], ['focusin', hold], ['focusout', free]] as const;
    on.forEach(([name, fn]) => el.addEventListener(name, fn));
    (async () => { await wait(first); while (!gone && !over.current) await run.current(wait); })();
    return () => { gone = true; clearTimeout(timer); watch.disconnect(); on.forEach(([name, fn]) => el.removeEventListener(name, fn)); };
  }, []);
  return { ref, stop: () => { over.current = true; } };
}
