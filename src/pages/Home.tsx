/** Home: a form that lives, the four tools at work, your own component, the films, and where to start. */
import type { ReactNode } from 'react';
import { Link } from '../router';
import { BOOK_PDF } from '../book/pdf';
import { openAsk } from '../assistant/openAsk';
import { ASK_FILM, CHECK_FILM, COMPONENTS_FILM, LOGIC_FILM, TOUR_FILM, type FilmFile } from '../components/Film';
import { HomeFilms, useHomeFilms } from './HomeFilms';
import { Arrow, Art, HeroArt } from './homeArt';
import { AskScene, CheckScene, IssuesScene, LogicScene, OwnScene, PauseButton } from './homeScenes';
import './home.css';

const FIRST = [
  { to: '/learn/fx', title: 'Take a first lesson', text: 'Turn a fixed switch into a rule.' },
  { to: '/feel', title: 'Practice FEEL', text: 'Small tasks that check themselves.' },
  { to: '/studio', title: 'Build in the Studio', text: 'The real editor, with a preview.' }
];
const PLACES: { to?: string; href?: string; art: string; title: string; text: string }[] = [
  { to: '/learn', art: 'learn', title: 'Learn', text: 'Short lessons with a live lab beside the text.' },
  { to: '/components', art: 'components', title: 'Components', text: 'Car damage, a signature, a pain map and over 100 more, running.' },
  { to: '/studio', art: 'studio', title: 'Studio', text: 'The real Form.js editor, with fx properties and a preview.' },
  { to: '/feel', art: 'feel', title: 'FEEL', text: 'The small language of rules, with tasks to practice.' },
  { to: '/articles', art: 'articles', title: 'Articles', text: 'The full story, from a first field to evaluators.' },
  { to: '/docs', art: 'docs', title: 'Reference', text: 'Schema keys, events, FEEL context and traps.' },
  { href: BOOK_PDF, art: 'book', title: 'Free PDF book', text: 'All lessons in one file, to read offline.' },
  { to: '/agents', art: 'agents', title: 'For agents', text: 'The same pages as Markdown, for your own AI.' }
];

interface Watch { length: string; play: () => void }
const WatchButton = ({ name, film }: { name: string; film: Watch }) => <button type="button" className="linkish hv-watch" aria-label={`Watch the film about ${name}, ${film.length}`} onClick={film.play}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>{film.length}</button>;

/** One tool: its picture at work, what it does for the reader, and the ways in. */
function Tool({ name, id, title, text, wide, film, open, children }: { name: string; id: string; title: string; text: string; wide?: boolean; film?: Watch; open: ReactNode; children: ReactNode }) {
  return (
    <article className={wide ? 'ht-tool wide' : 'ht-tool'} data-testid={id}>
      {children}
      <div className="ht-text">
        <h3><span className="ht-name">{name}</span>{title}</h3>
        <p>{text}</p>
        <p className="ht-go">{open}{film && <WatchButton name={name} film={film} />}</p>
      </div>
    </article>
  );
}

export default function Home() {
  const films = useHomeFilms();
  const film = (file: FilmFile) => (films.has(file) ? { length: file.length, play: () => films.watch(file) } : undefined);
  const ownFilm = film(COMPONENTS_FILM);
  return (
    <div className="wrap home" data-testid="home">
      <section className="hh">
        <div>
          <h1 className="hero-title">Extend Form.js with the real editor in front of you</h1>
          <p className="lead">A guide for people who build on Form.js and Camunda forms. Say a rule and get the FEEL, check your form for mistakes, and put your own component into the editor.</p>
          <p className="hh-go">
            <Link to="/studio" className="btn primary" data-testid="open-studio">Open the Studio</Link>
            <Link to="/learn" className="btn">Start a lesson</Link>
            <a href="https://github.com/SamAbaasi/formjs" target="_blank" rel="noreferrer" className="btn" data-testid="home-star"><span aria-hidden="true">☆</span>&nbsp;Star on GitHub</a>
            <button type="button" className="btn hv-watch" onClick={() => films.watch(films.has(TOUR_FILM) ? TOUR_FILM : ASK_FILM)} data-testid="home-watch"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>Watch how it works</button>
          </p>
        </div>
        <HeroArt />
      </section>
      <HomeFilms {...films} />
      <section aria-labelledby="ht-title">
        <div className="ht-head"><h2 id="ht-title">What you can do here</h2><p>Four tools that run in your browser, with your own form if you like.</p><PauseButton /></div>
        <div className="ht">
          <Tool wide name="Ask" id="home-ask" title="Say a rule. Get the FEEL." text="Write or say what a field should do, in plain English. Ask writes the rule and tries it on your own form. Nothing is sent." film={film(ASK_FILM)}
            open={<button type="button" className="btn" onClick={(e) => openAsk('ask', e.currentTarget)} data-testid="home-open-ask">Open Ask</button>}><AskScene /></Tool>
          <Tool name="Check" id="home-check" title="Find the mistakes in your form" text="It lists what is wrong, repairs it with a click, and says why a field is hidden, locked or refused." film={film(CHECK_FILM)}
            open={<Link to="/check" className="btn">Check a form</Link>}><CheckScene /></Tool>
          <Tool name="Logic" id="home-logic" title="See why a field is locked" text="The form decides first, then the field’s switch, then its rule. Try each one on a real form." film={film(LOGIC_FILM)}
            open={<Link to="/logic" className="btn">Open Logic</Link>}><LogicScene /></Tool>
          <Tool wide name="Issues" id="home-issues" title="Find your error, and the fix" text="Paste a piece of the error message. Each page says what you see, why it happens and the fix."
            open={<Link to="/issues" className="btn">Search the issues</Link>}><IssuesScene /></Tool>
        </div>
      </section>
      <section className="ho" id="own" aria-labelledby="ho-title" data-testid="home-own">
        <div className="ho-head">
          <div><p className="ht-name">New in Components</p><h2 id="ho-title">Use your own component in a form</h2><p>Choose your React or shadcn/ui component. You get a folder that makes it a Form.js field, with its icon in the palette and its settings in the Properties Panel.</p></div>
          <p className="ht-go"><Link to="/components/your-own" className="btn primary">Choose my component</Link>{ownFilm && <WatchButton name="components" film={ownFilm} />}</p>
        </div>
        <OwnScene />
      </section>
      <section aria-labelledby="hn-title">
        <h2 id="hn-title">New to this?</h2>
        <ol className="hn">
          {FIRST.map((f, i) => <li key={f.to}>{i > 0 && <Arrow n={i - 1} />}<Link to={f.to}><b>{f.title}</b>{f.text}</Link></li>)}
        </ol>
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
