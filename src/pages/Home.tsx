import { Link } from '../router';
import { BOOK_PDF } from '../book/pdf';

const PATHS = [
  { to: '/learn/fx', title: 'Add an fx property', text: 'Switch a property between a fixed value and a FEEL expression and watch the schema and the form change.' },
  { to: '/learn/feel', title: 'FEEL at runtime', text: 'See the FEEL context a field sees, test a rule on real values, and learn the traps before they ship.' },
  { to: '/learn/component', title: 'Build a component', text: 'Renderer, palette entry, Properties Panel group and registration: step by step, then wrap or replace a built-in.' },
  { to: '/components', title: 'Nine components, live', text: 'Dropdown+, Table+, Grid, image annotation, date & time, list limits, attachments and more: each with its panel, its data and its source.' },
  { to: '/issues', title: 'Common issues', text: 'The problems that come back when you extend Form.js: what you see, why it happens and the fix.' },
  { to: '/learn#book', title: 'Build an evaluator', text: 'Write a module that reads a schema key, evaluates FEEL and changes the running form.' }
];

export default function Home() {
  return (
    <div className="wrap" data-testid="home">
      <p className="eyebrow">Independent developer handbook</p>
      <h1 className="hero-title">Extend Form.js with the real editor in front of you</h1>
      <p className="lead">Custom components, fx properties, FEEL at runtime and your own evaluators. Every lab runs the real Form.js editor, the real Properties Panel and a live preview, so what you learn is what you ship.</p>
      <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '22px 0 36px' }}>
        <Link to="/studio" className="btn primary" data-testid="open-studio">Open the Studio</Link>
        <Link to="/learn" className="btn">Start a lesson</Link>
        <Link to="/articles" className="btn">Read the articles</Link>
        <Link to="/docs" className="btn">Reference</Link>
        <a href={BOOK_PDF} rel="noreferrer" className="btn" data-testid="home-pdf">Free PDF book</a>
        <a href="https://github.com/SamAbaasi/formjs" target="_blank" rel="noreferrer" className="btn" title="Opens GitHub. Press Star there." data-testid="home-star"><span aria-hidden="true">☆</span>&nbsp;Star on GitHub</a>
      </p>
      <div className="grid g2">
        {PATHS.map((p) => (
          <Link key={p.title} to={p.to} className="card"><h3>{p.title}</h3><p>{p.text}</p></Link>
        ))}
      </div>
      <p className="lead" style={{ fontSize: 14, marginTop: 36 }}>
        Built on <a href="https://bpmn.io/toolkit/form-js/" rel="noreferrer">bpmn-io Form.js</a> 2.3.0 (bpmn.io license; its watermark stays visible).
        This site's own code and content are MIT. Based on the article series <a href="https://dev.to/samabaasi/series/39072" rel="noreferrer">Extending bpmn-io Form-JS Beyond Its Limits</a>, checked against the source.
      </p>
    </div>
  );
}
