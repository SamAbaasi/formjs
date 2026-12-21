import { Link } from '../router';

const PATHS = [
  { to: '/studio?sample=starter-service-request&mode=extended', title: 'Add an fx property', text: 'Switch a property between a fixed value and a FEEL expression and watch the schema and the form change.' },
  { to: '/logic', title: 'FEEL at runtime', text: 'See the FEEL context a field sees, and why a field is required, read-only or hidden right now.' },
  { to: '/docs', title: 'Build a component', text: 'Renderer, palette entry, Properties Panel group and registration — step by step, from the real source.' },
  { to: '/docs', title: 'Build an evaluator', text: 'Write a module that reads a schema key, evaluates FEEL and changes the running form.' }
];

export default function Home() {
  return (
    <div className="wrap" data-testid="home">
      <p className="eyebrow">Independent developer handbook</p>
      <h1 style={{ fontSize: 44, margin: '0 0 12px', maxWidth: 760 }}>Extend Form.js with the real editor in front of you</h1>
      <p className="lead">Custom components, fx properties, FEEL at runtime and your own evaluators. Every lab runs the real Form.js editor, the real Properties Panel and a live preview, so what you learn is what you ship.</p>
      <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '22px 0 36px' }}>
        <Link to="/studio" className="btn primary" data-testid="open-studio">Open the Studio</Link>
        <Link to="/docs" className="btn">Read the docs</Link>
        <Link to="/agents" className="btn">Docs for AI agents</Link>
      </p>
      <div className="grid g2">
        {PATHS.map((p) => (
          <Link key={p.title} to={p.to} className="card"><h3>{p.title}</h3><p>{p.text}</p></Link>
        ))}
      </div>
      <p className="lead" style={{ fontSize: 14, marginTop: 36 }}>
        Built on <a href="https://bpmn.io/toolkit/form-js/" rel="noreferrer">bpmn-io Form.js</a> 1.21.2 (bpmn.io license; its watermark stays visible).
        This site's own code and content are MIT. Based on the article series <a href="https://dev.to/samabaasi/series/39072" rel="noreferrer">Extending bpmn-io Form-JS Beyond Its Limits</a>, checked against the source.
      </p>
    </div>
  );
}
