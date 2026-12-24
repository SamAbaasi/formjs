// Shows a React component as a Form.js field. One file for all your components.
// Form.js draws with Preact and your component with React, so each field gets a small React root.
import { Component, h } from 'preact';
import { createElement, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { Description, Errors, FormContext, Label } from '@bpmn-io/form-js-viewer';

const day = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const same = (value) => value;
// "low: Low" or only "Low"
const option = (text) => { const [, value, label] = /^([^:]+):\s*(.+)$/.exec(text) || [0, text.toLowerCase(), text]; return { value: value.trim(), label }; };

// what each kind of value is while it is empty, which values are accepted, and how the component gets and gives it
const KINDS = {
  text: { empty: '', ok: (v) => typeof v === 'string', give: same, take: (v) => v ?? '' },
  number: { empty: null, ok: (v) => typeof v === 'number' && !isNaN(v), give: same, take: (v) => v ?? null },
  boolean: { empty: false, ok: (v) => typeof v === 'boolean', give: same, take: (v) => v === true },
  date: { empty: null, ok: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v), give: (v) => (v ? new Date(v + 'T00:00:00') : undefined), take: (v) => (v ? day(v) : null) },
  list: { empty: [], ok: Array.isArray, give: same, take: (v) => v ?? [] },
  other: { empty: null, ok: (v) => v !== undefined, give: same, take: (v) => v ?? null },
  show: {} // shows something, like a card: no value, nothing in the form's data
};

export function reactField(config) {
  const { type, kind, settings = {}, options } = config, shows = kind === 'show';
  const { empty, ok, give, take } = { ...KINDS[kind], ...(config.give && { give: config.give }), ...(config.take && { take: config.take }) };
  const defaults = Object.fromEntries(Object.entries(settings).map(([name, s]) => [name, s.default]));

  class Field extends Component {
    componentDidMount() {
      this.root = createRoot(this.host);
      this.draw();
      // a reset of the form draws it anew, so that half-typed text goes too
      this.events = this.context.getService('eventBus', false);
      this.anew = () => { this.turn = (this.turn || 0) + 1; this.draw(); };
      this.events?.on('reset', this.anew);
    }
    componentDidUpdate() { this.draw(); }
    componentWillUnmount() { const { root } = this; this.events?.off('reset', this.anew); setTimeout(() => root.unmount()); }

    draw() {
      const { field, value, disabled, readonly, errors = [], domId, onChange } = this.props;
      const locked = Boolean(disabled || readonly), own = { ...defaults, ...field.props };
      const lock = config.disabled && { [config.disabled]: locked };
      const props = shows ? { ...own, ...lock } : {
        ...own,
        [config.value]: give(ok(value) ? value : empty, own),
        [config.change]: (next) => { if (!locked) onChange({ value: take(next, own) }); },
        ...(config.choices && { [config.choices]: field.values || [] }),
        ...lock,
        ...(config.aria && { id: domId, 'aria-labelledby': domId + '-label', 'aria-invalid': errors.length > 0 })
      };
      this.root.render(createElement(Fragment, { key: this.turn }, config.render ? config.render(props, field) : createElement(config.component, props)));
    }

    render({ field, disabled, readonly, errors = [], domId }) {
      const host = (more) => h('div', { ref: (el) => { this.host = el || this.host; }, ...more });
      if (shows) return h('div', { class: `fjs-form-field fjs-form-field-${type}` }, host());
      const locked = Boolean(disabled || readonly);
      return h('div', { class: `fjs-form-field fjs-form-field-${type}${errors.length ? ' fjs-has-errors' : ''}${locked ? ' fjs-disabled' : ''}` },
        h(Label, { id: domId + '-label', htmlFor: domId, label: field.label, required: field.validate?.required }),
        host({ style: { marginTop: 6 }, inert: locked && !config.disabled }),
        h(Description, { id: domId + '-description', description: field.description }),
        h(Errors, { id: domId + '-error-message', errors }));
    }
  }

  Field.contextType = FormContext;
  Field.config = {
    type,
    keyed: !shows,
    label: config.label,
    group: config.group || (shows ? 'presentation' : 'basic-input'),
    // a drawing on 54 x 54, like the ones in the palette
    icon: () => h('svg', { width: 54, height: 54, viewBox: '0 0 54 54', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', dangerouslySetInnerHTML: { __html: config.icon } }),
    ...(!shows && { emptyValue: empty, sanitizeValue: ({ value }) => (ok(value) ? value : empty) }),
    create: (more = {}) => ({ ...(options && { values: options.map(option) }), ...more }),
    settings,
    options
  };

  class Register {
    constructor(formFields) { formFields.register(type, Field); }
  }
  Register.$inject = ['formFields'];
  const name = `reactField:${type}`;
  return { __init__: [name], [name]: ['type', Register] };
}
