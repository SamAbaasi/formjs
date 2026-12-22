import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BASE, Link } from '../router';
import { BOOK_PDF } from '../book/pdf';
import { openAsk, type AskTab } from '../assistant/openAsk';
import { Arrow, Art, HeroArt } from './homeArt';
import './home.css';

interface Stop { title: string; text: string; to?: string; ask?: AskTab }
const ROUTES: { id: string; art: string; who: string; stops: Stop[] }[] = [
  { id: 'new', art: 'seed', who: 'I am new to this', stops: [
    { to: '/learn/fx', title: 'Take a first lesson', text: 'Turn a fixed switch into a rule, step by step.' },
    { to: '/feel', title: 'Practise FEEL', text: 'Twelve small tasks that check themselves.' },
    { to: '/studio', title: 'Build in the Studio', text: 'The real editor, with everything you just learned.' }] },
  { id: 'form', art: 'form', who: 'I have a form', stops: [
    { ask: 'form', title: 'Open it in Ask', text: 'Say which field should change, and when. The file stays in your browser.' },
    { to: '/check', title: 'Have it checked', text: 'Its mistakes, and why a field is hidden or locked.' },
    { to: '/studio', title: 'Finish it in the Studio', text: 'Change fields and rules, then export the form.' }] },
  { id: 'component', art: 'components', who: 'I want my own component', stops: [
    { to: '/components', title: 'See nine, live', text: 'Each one with its panel, its data and its source.' },
    { to: '/learn/component', title: 'Build one yourself', text: 'Renderer, palette entry, panel group, registration.' },
    { to: '/docs', title: 'Look up the details', text: 'Events, services and schema keys.' }] },
  { id: 'broken', art: 'issues', who: 'Something is broken', stops: [
    { to: '/issues', title: 'Find your error', text: 'What you see, why it happens and the fix.' },
    { ask: 'ask', title: 'Paste it into Ask', text: 'It looks for the page that explains it.' },
    { to: '/articles', title: 'Read how it works', text: 'The article series, checked against the source.' }] }
];

/** Checked against the engine of Ask in tests/unit/home.test.ts */
export const SAID = [
  { say: 'Hide the comment when status is closed', key: 'Hide', feel: '=status = "closed"' },
  { say: 'Require the phone when priority is high', key: 'Required', feel: '=priority = "high"' },
  { say: 'Show the reason when request type is other', key: 'Hide', feel: '=request_type != "other"' }
];

const PLACES: { to?: string; href?: string; art: string; title: string; text: string }[] = [
  { to: '/learn', art: 'learn', title: 'Learn', text: 'Short lessons with a live lab beside the text.' },
  { to: '/components', art: 'components', title: 'Components', text: 'Dropdown+, Table+, Grid, attachments and more, running.' },
  { to: '/studio', art: 'studio', title: 'Studio', text: 'The real Form.js editor, with fx properties and a preview.' },
  { to: '/issues', art: 'issues', title: 'Issues', text: 'Known errors, their cause and the fix.' },
  { to: '/articles', art: 'articles', title: 'Articles', text: 'The full story, from a first field to evaluators.' },
  { to: '/docs', art: 'docs', title: 'Reference', text: 'Schema keys, events, FEEL context and traps.' },
  { href: BOOK_PDF, art: 'book', title: 'Free PDF book', text: 'All lessons in one file, to read offline.' },
  { to: '/agents', art: 'agents', title: 'For agents', text: 'The same pages as Markdown, for your own AI.' }
];

function Go({ stop, children }: { stop: Stop; children: ReactNode }) {
  return stop.to
    ? <Link to={stop.to} className="hr-stop">{children}</Link>
    : <button type="button" className="hr-stop" onClick={(e) => openAsk(stop.ask!, e.currentTarget)}>{children}</button>;
}

function Routes() {
  const [id, setId] = useState('form');
  const route = ROUTES.find((r) => r.id === id)!;
  return (
    <section className="hr" aria-labelledby="hr-title" data-testid="home-routes">
      <h2 id="hr-title">Where do I start?</h2>
      <div className="hr-who" role="group" aria-label="Pick what fits you">
        {ROUTES.map((r) => <button key={r.id} type="button" aria-pressed={r.id === id} onClick={() => setId(r.id)}><Art name={r.art} />{r.who}</button>)}
      </div>
      <ol className="hr-path" key={id} aria-label={`The way for: ${route.who}`}>
        {route.stops.map((s, i) => (
          <li key={s.title} style={{ '--i': i } as CSSProperties}>
            {i > 0 && <Arrow n={i + ROUTES.indexOf(route)} />}
            <Go stop={s}><b>{s.title}</b><span>{s.text}</span></Go>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The video is only fetched when somebody presses play. Its captions are part of the picture. */
const FILM = { src: `${BASE}/video/say-the-rule.mp4`, poster: `${BASE}/video/say-the-rule.jpg`, length: '0:52', title: 'Say the rule. The form follows.' };

function useFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const play = () => {
    const v = video.current!;
    setOn(true);
    v.focus({ preventScroll: true });
    v.play().catch(() => {}); // the controls are there, whatever happens
  };
  // it grows while it plays, so bring it into view after that
  useEffect(() => {
    if (on) video.current!.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [on]);
  // at the end the picture with the play button comes back
  const end = () => { video.current!.load(); setOn(false); };
  return { video, on, play, end };
}

function Film({ film }: { film: ReturnType<typeof useFilm> }) {
  const { video, on, play, end } = film;
  return (
    <section className={on ? 'hv playing' : 'hv'} aria-labelledby="hv-title" data-testid="home-film" data-length={FILM.length}>
      <figure>
        <div className="hv-screen">
          <video ref={video} src={FILM.src} poster={FILM.poster} width={1280} height={720} preload="none" playsInline controls={on} tabIndex={on ? 0 : -1} aria-label={`Video: ${FILM.title}`} onEnded={end} />
          {!on && (
            <button type="button" className="hv-play" onClick={play} aria-label={`Play the video, ${FILM.length}`}>
              <span className="hv-disc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg></span>
              <span className="hv-time" aria-hidden="true">{FILM.length}</span>
            </button>
          )}
        </div>
        <figcaption>{FILM.title} Voice: elevenlabs.io</figcaption>
      </figure>
      <div>
        <h2 id="hv-title">Say it, and the form does it</h2>
        <p>One minute: open a form, say a rule, see the field appear, download the form.</p>
        <button type="button" className="btn primary" data-testid="home-film-try" onClick={(e) => { video.current?.pause(); openAsk('form', e.currentTarget); }}>Try it with my form</button>
      </div>
    </section>
  );
}

function AskCard() {
  const [n, setN] = useState(0);
  const s = SAID[n];
  return (
    <article className="hp" data-testid="home-ask">
      <div className="hp-demo">
        <p className="hp-say" key={n}>{s.say}</p>
        <p className="hp-feel"><span>{s.key}</span><code>{s.feel}</code></p>
        <button type="button" className="linkish" onClick={() => setN((n + 1) % SAID.length)}>Another sentence</button>
      </div>
      <h3>Ask</h3>
      <p>Say a rule in plain English and get the FEEL. Open your own form and try the rule on it. Runs in this page, nothing is sent.</p>
      <button type="button" className="btn" onClick={(e) => openAsk('ask', e.currentTarget)} data-testid="home-open-ask">Open Ask</button>
    </article>
  );
}

function LogicCard() {
  const [on, setOn] = useState({ form: false, switch: false, rule: true });
  const by = on.form ? 'the form' : on.switch ? 'its switch' : on.rule ? 'a rule' : '';
  return (
    <article className="hp" data-testid="home-logic">
      <div className="hp-demo">
        <div className="hp-toggles" role="group" aria-label="What can lock the field">
          {([['form', 'Form'], ['switch', 'Switch'], ['rule', 'Rule']] as const).map(([k, label]) => <label key={k}><input type="checkbox" checked={on[k]} onChange={(e) => setOn({ ...on, [k]: e.target.checked })} />{label}</label>)}
        </div>
        <p className={by ? 'hp-field locked' : 'hp-field'}><span>Due date</span>24 December</p>
        <p className="hp-why" role="status">{by ? <>Locked by <b>{by}</b></> : 'Nothing locks it'}</p>
      </div>
      <h3>Logic</h3>
      <p>Why is this field locked? The form decides first, then its switch, then the rule. Change each one on a real form.</p>
      <Link to="/logic" className="btn">Open Logic</Link>
    </article>
  );
}

function FeelCard() {
  const [days, setDays] = useState(7);
  const yes = days > 5;
  return (
    <article className="hp" data-testid="home-feel">
      <div className="hp-demo">
        <label className="hp-range"><span>days = <b>{days}</b></span><input type="range" min="1" max="10" value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
        <p className="hp-feel"><span>Required</span><code>=days &gt; 5</code></p>
        <p className="hp-why" role="status"><b className={yes ? 'hp-true' : 'hp-false'}>{String(yes)}</b> {yes ? 'so the field must be filled in' : 'so the field is optional'}</p>
      </div>
      <h3>FEEL</h3>
      <p>The small language that rules are written in. Read a value, compare it, get an answer. Practise it with checks and real examples.</p>
      <Link to="/feel" className="btn">Open FEEL</Link>
    </article>
  );
}

export default function Home() {
  const film = useFilm();
  return (
    <div className="wrap home" data-testid="home">
      <section className="hh">
        <div>
          <h1 className="hero-title">Extend Form.js with the real editor in front of you</h1>
          <p className="lead">Write rules in FEEL, build your own components and see them run in a real form. What you learn here is what you ship.</p>
          <p className="hh-go">
            <Link to="/studio" className="btn primary" data-testid="open-studio">Open the Studio</Link>
            <Link to="/learn" className="btn">Start a lesson</Link>
            <a href="https://github.com/SamAbaasi/formjs" target="_blank" rel="noreferrer" className="btn" data-testid="home-star"><span aria-hidden="true">☆</span>&nbsp;Star on GitHub</a>
            <button type="button" className="btn hv-watch" onClick={film.play} data-testid="home-watch"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>Watch how it works</button>
          </p>
        </div>
        <HeroArt />
      </section>
      <Film film={film} />
      <Routes />
      <section aria-labelledby="hp-title">
        <h2 id="hp-title">Three tools you will use the most</h2>
        <div className="hp-row"><AskCard /><LogicCard /><FeelCard /></div>
      </section>
      <section aria-labelledby="hm-title">
        <h2 id="hm-title">What is where</h2>
        <ul className="hm">
          {PLACES.map((p) => {
            const inner = <><Art name={p.art} /><span><b>{p.title}</b><span>{p.text}</span></span></>;
            return <li key={p.title}>{p.to ? <Link to={p.to}>{inner}</Link> : <a href={p.href} rel="noreferrer" data-testid="home-pdf">{inner}</a>}</li>;
          })}
        </ul>
      </section>
      <p className="hh-foot">
        Built on <a href="https://bpmn.io/toolkit/form-js/" rel="noreferrer">bpmn-io Form.js</a> 2.3.0 (bpmn.io license; its watermark stays visible).
        This site's own code and content are MIT. Based on the article series <a href="https://dev.to/samabaasi/series/39072" rel="noreferrer">Extending bpmn-io Form-JS Beyond Its Limits</a>, checked against the source.
      </p>
    </div>
  );
}
