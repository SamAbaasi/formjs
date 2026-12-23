import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link } from '../router';
import { openAsk } from '../assistant/openAsk';
import { ASK_FILM, CHATGPT_FILM, Film, useFilm } from '../components/Film';
import { localKey } from '../local/chatgpt';

const ASK = { file: ASK_FILM, name: 'What Ask does', text: 'Open a form, say a rule, see the field appear, download the form.' };
const CHATGPT = { file: CHATGPT_FILM, name: 'With your own ChatGPT', text: 'Start the guide on your computer, and your ChatGPT plan answers in Ask. Ask works without it too.' };

/** The two videos of Home and which one is in front. The program on the reader's computer has only the one about Ask. */
export function useHomeFilms() {
  const chatgpt = useFilm();
  const ask = useFilm();
  const films = localKey() ? [{ ...ASK, film: ask }] : [{ ...CHATGPT, film: chatgpt }, { ...ASK, film: ask }];
  const [n, setN] = useState(0);
  /** Brings a video to the front. One that plays is ended. */
  const pick = (i: number) => {
    if (i === n || !films[i]) return;
    if (films[n].film.on) films[n].film.end();
    setN(i);
  };
  // in front first: a video behind cannot be focused
  const watch = () => { flushSync(() => pick(films.length - 1)); ask.play(); };
  return { films, n, pick, watch };
}

/** One video in front, the other one half hidden behind it. Drag, swipe, scroll sideways, or press an arrow, a dot or the one behind. */
export function HomeFilms({ films, n, pick }: ReturnType<typeof useHomeFilms>) {
  const stage = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(0);
  /** where the pointer went down, and whether it moved since */
  const from = useRef<{ x: number; moved: boolean } | null>(null);
  /** letting go after a drag also makes a click: that one does not count */
  const noClick = useRef(false);
  const { film, file, name, text } = films[n];
  const many = films.length > 1;

  const down = (e: PointerEvent) => { noClick.current = false; from.current = many && !film.on && e.button === 0 ? { x: e.clientX, moved: false } : null; };
  const move = (e: PointerEvent) => {
    const f = from.current;
    if (!f || !e.buttons || (!f.moved && Math.abs(e.clientX - f.x) < 8)) return;
    if (!f.moved) { f.moved = true; stage.current!.setPointerCapture(e.pointerId); }
    // a little further than the last one, so that the end can be felt
    const at = n + (f.x - e.clientX) / (stage.current!.clientWidth * .45);
    setDrag(Math.max(-.12, Math.min(films.length - .88, at)) - n);
  };
  const up = () => {
    if (from.current?.moved) {
      noClick.current = true;
      setTimeout(() => { noClick.current = false; });
      if (Math.abs(drag) > .2) pick(n + Math.sign(drag));
    }
    from.current = null;
    setDrag(0);
  };
  const latest = useRef({ n, pick, on: film.on });
  latest.current = { n, pick, on: film.on };
  // sideways only: up and down moves the page. Not onWheel, because the browser would also go back a page.
  useEffect(() => {
    if (!many) return;
    let sum = 0, done = false, rest = 0;
    const el = stage.current!;
    const wheel = (e: WheelEvent) => {
      if (latest.current.on || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      sum += e.deltaX;
      if (!done && Math.abs(sum) > 40) { done = true; latest.current.pick(latest.current.n + Math.sign(sum)); }
      clearTimeout(rest);
      rest = window.setTimeout(() => { sum = 0; done = false; }, 160);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { el.removeEventListener('wheel', wheel); clearTimeout(rest); };
  }, [many]);

  return (
    <section className={film.on ? 'hv playing' : 'hv'} aria-labelledby="hv-title" data-testid="home-film" data-length={file.length}>
      <div ref={stage} className={drag ? 'hv-stage dragged' : 'hv-stage'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClickCapture={(e) => { if (noClick.current) { e.stopPropagation(); e.preventDefault(); } }}>
        {films.map((f, i) => {
          const d = i - n - drag, away = Math.min(1, Math.abs(d));
          return (
            <div key={f.name} className={i === n ? 'hv-slide front' : 'hv-slide'} inert={i !== n} style={{ '--d': d, '--away': away, zIndex: away < .5 ? 2 : 1 } as CSSProperties}>
              <Film film={f.film} file={f.file} />
            </div>
          );
        })}
        {many && !film.on && films.map((f, i) => i !== n && <button key={f.name} type="button" className={i > n ? 'hv-other next' : 'hv-other'} tabIndex={-1} aria-hidden="true" onClick={() => pick(i)}><span><svg viewBox="0 0 24 24"><path d={i > n ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} /></svg></span></button>)}
      </div>
      {many && <div className="hv-dots" role="group" aria-label="Pick a video">{films.map((f, i) => <button key={f.name} type="button" aria-pressed={i === n} aria-label={`${f.name}, ${f.file.length}`} onClick={() => pick(i)}><i /></button>)}</div>}
      <div className="hv-text">
        <h2 id="hv-title">Say it, and the form does it</h2>
        <p>{many && <b>{name}</b>}{text}</p>
        {file === ASK_FILM
          ? <button type="button" className="btn primary" data-testid="home-film-try" onClick={(e) => { film.video.current?.pause(); openAsk('form', e.currentTarget); }}>Try it with my form</button>
          : <Link to="/docs/chatgpt" className="btn primary">Connect my ChatGPT</Link>}
      </div>
    </section>
  );
}
