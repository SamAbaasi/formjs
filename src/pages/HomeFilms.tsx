import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link } from '../router';
import { openAsk } from '../assistant/openAsk';
import { ASK_FILM, CHATGPT_FILM, CHECK_FILM, COMPONENTS_FILM, FEEL_FILM, Film, LOGIC_FILM, TOUR_FILM, useFilm, type FilmFile } from '../components/Film';
import { localKey } from '../local/chatgpt';

interface HomeFilm { file: FilmFile; name: string; text: string; title: string; to?: string; button: string }
const SAY = 'Say it, and the form does it';
const ASK: HomeFilm = { file: ASK_FILM, title: SAY, button: 'Try it with my form', name: 'What Ask does', text: 'Open a form, say a rule, see the field appear, download the form.' };
const CHATGPT: HomeFilm = { file: CHATGPT_FILM, title: SAY, to: '/docs/chatgpt', button: 'Connect my ChatGPT', name: 'With your own ChatGPT', text: 'Start the guide on your computer, and your ChatGPT plan answers in Ask. Ask works without it too.' };
const COMPONENTS: HomeFilm = { file: COMPONENTS_FILM, title: 'Not another text box', to: '/components/your-own', button: 'See the components', name: 'Components', text: 'Car damage, a signature, a pain map: take a ready component, or bring your own.' };
const TOUR: HomeFilm = { file: TOUR_FILM, title: 'Everything for your Form.js forms', to: '/learn', button: 'Start a lesson', name: 'The whole guide', text: 'Lessons, components and tools. See what is here in less than a minute.' };
const LOGIC: HomeFilm = { file: LOGIC_FILM, title: 'Why is this field locked?', to: '/logic', button: 'Open Logic', name: 'Logic', text: 'Three places can lock a field. See them in their order, with the reason for every lock.' };
const FEEL: HomeFilm = { file: FEEL_FILM, title: 'Your first FEEL rule', to: '/feel', button: 'Open FEEL', name: 'FEEL', text: 'Read a rule like a sentence, change the answer, and watch the field come and go.' };
const CHECK: HomeFilm = { file: CHECK_FILM, title: 'Find what is wrong with your form', to: '/check', button: 'Check a form', name: 'Check', text: 'Open your form, see its mistakes, repair them with a click, and download it.' };

/** The videos of Home and which one is in front. The program on the reader's computer has only the one about Ask. */
export function useHomeFilms() {
  const tour = useFilm(), components = useFilm(), chatgpt = useFilm(), ask = useFilm(), logic = useFilm(), feel = useFilm(), check = useFilm();
  const films = localKey() ? [{ ...ASK, film: ask }] : [{ ...TOUR, film: tour }, { ...COMPONENTS, film: components }, { ...CHATGPT, film: chatgpt }, { ...ASK, film: ask }, { ...LOGIC, film: logic }, { ...FEEL, film: feel }, { ...CHECK, film: check }];
  const [n, setN] = useState(0);
  /** Brings a video to the front. One that plays is ended. After the last one comes the first one again. */
  const pick = (to: number) => {
    const i = (to + films.length) % films.length;
    if (i === n) return;
    if (films[n].film.on) films[n].film.end();
    setN(i);
  };
  // in front first: a video behind cannot be focused
  const watch = (file: FilmFile) => { const i = films.findIndex((f) => f.file === file); flushSync(() => pick(i)); films[i].film.play(); };
  const has = (file: FilmFile) => films.some((f) => f.file === file);
  return { films, n, pick, watch, has };
}

/** Films in a ring: how far this one is from the one in front, by the shorter way. */
const way = (d: number, count: number) => d - count * Math.round(d / count);

/** One video in front, its neighbours half hidden behind it, in a ring without an end. Drag, swipe, scroll sideways, or press an arrow, a dot or the one behind. */
export function HomeFilms({ films, n, pick }: ReturnType<typeof useHomeFilms>) {
  const stage = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(0);
  /** where the pointer went down, and whether it moved since */
  const from = useRef<{ x: number; moved: boolean } | null>(null);
  /** letting go after a drag also makes a click: that one does not count */
  const noClick = useRef(false);
  const { film, file, name, text, title, to, button } = films[n];
  const many = films.length > 1;
  /** the one that was in front before: a film that changes sides at the back of the ring must not fly across the page */
  const was = useRef(n);
  useEffect(() => { was.current = n; }, [n]);

  const down = (e: PointerEvent) => { noClick.current = false; from.current = many && !film.on && e.button === 0 ? { x: e.clientX, moved: false } : null; };
  const move = (e: PointerEvent) => {
    const f = from.current;
    if (!f || !e.buttons || (!f.moved && Math.abs(e.clientX - f.x) < 8)) return;
    if (!f.moved) { f.moved = true; stage.current!.setPointerCapture(e.pointerId); }
    setDrag(Math.max(-1, Math.min(1, (f.x - e.clientX) / (stage.current!.clientWidth * .45))));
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
          const far = Math.abs(way(i - n, films.length)) > 1, d = way(i - n - drag, films.length), away = Math.min(1, Math.abs(d));
          return (
            <div key={f.name} className={`hv-slide${i === n ? ' front' : far ? ' far' : ''}${Math.abs(way(i - n, films.length) - way(i - was.current, films.length)) > films.length / 2 ? ' cut' : ''}`} inert={i !== n} style={{ '--d': Math.max(-1.6, Math.min(1.6, d)), '--away': away, zIndex: away < .5 ? 2 : 1 } as CSSProperties}>
              <Film film={f.film} file={f.file} bare={far} />
            </div>
          );
        })}
        {many && !film.on && [-1, 1].map((d) => <button key={d} type="button" className={d > 0 ? 'hv-other next' : 'hv-other'} tabIndex={-1} aria-hidden="true" onClick={() => pick(n + d)}><span><svg viewBox="0 0 24 24"><path d={d > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} /></svg></span></button>)}
      </div>
      {many && <div className="hv-dots" role="group" aria-label="Pick a video">{films.map((f, i) => <button key={f.name} type="button" aria-pressed={i === n} aria-label={`${f.name}, ${f.file.length}`} title={f.name} onClick={() => pick(i)}><i /></button>)}</div>}
      <div className="hv-text">
        <h2 id="hv-title">{title}</h2>
        <p>{many && <b>{name}</b>}{text}</p>
        {to
          ? <Link to={to} className="btn primary">{button}</Link>
          : <button type="button" className="btn primary" data-testid="home-film-try" onClick={(e) => { film.video.current?.pause(); openAsk('form', e.currentTarget); }}>{button}</button>}
      </div>
    </section>
  );
}
