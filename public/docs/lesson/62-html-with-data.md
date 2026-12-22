---
id: lesson/62-html-with-data
title: "HTML with data"
kind: lesson
status: verified-against-source
order: 62
part: 9
tracks: []
minutes: 9
summary: "The html override takes its content from the form data when the field has a key and the data holds a text under it. The built-in Html still renders that text: it fills {{ }} templates with escaped values and sanitises the result, so content from data cannot run a script. The config stays the built-in one (keyed false), so form-js neither binds nor submits the key. The production wrapper took any truthy value, kept its own copy of the data from changed events, and called the built-in as a plain function."
keywords: [html, HTML view, override, wrapper, content, key, keyed false, Html.config, templates, feelers, escapeHTML, sanitizeHTML, sanitise, script, onerror, javascript link, submit data, getAllKeyed, useFormData, EditorHtml]
sources:
  - type: source
    ref: "src/formjs/fieldTypes/html/render/index.js#L7-L38"
    note: "a service caches the data of changed events; each wrapper adds its own changed listener; events with no data keys are ignored"
  - type: source
    ref: "src/formjs/fieldTypes/html/render/index.js#L40-L62"
    note: "any truthy value under the key becomes the content; the built-in Html is called as a plain function; the config is the built-in one"
  - type: source
    ref: "src/formjs/fieldTypes/html/propertiesPanel/HtmlPropertiesProvider.js#L13-L70"
    note: "a Key entry is added at the top of General"
  - type: source
    ref: "src/formjs/fields/htmlField.ts#L1-L21 (Field Guide)"
    note: "HtmlFromData: a non-empty text under the key replaces content; <Html> renders it as a child; config = Html.config"
  - type: source
    ref: "src/formjs/fields/core.ts#L40-L56 (Field Guide)"
    note: "useFormData: the data on the first render, then on every changed event"
  - type: source
    ref: "src/formjs/fields/panel.ts#L235-L242 (Field Guide)"
    note: "the Content from data group: Data key"
  - type: source
    ref: "src/formjs/fields/index.ts#L38-L43 (Field Guide)"
    note: "html is not registered in the editor: the editor keeps its own canvas renderer"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5053-L5116"
    note: "Html: useTemplateEvaluation with escapeHTML for template values, useDangerousHTMLWrapper with sanitize true; Html.config keyed false"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1361-L1370"
    note: "useTemplateEvaluation fills a template from the local expression context (the form data)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L4892-L4904"
    note: "sanitizeHTML: the content is parsed and cleaned node by node"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9863-L9882"
    note: "_getSubmitData: only keyed field instances are submitted"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1043-L1089"
    note: "EditorHtml: the editor's own html renderer, config Html.config"
  - type: sample
    ref: "src/samples/lessons/62-html-notice.form.json (Field Guide lesson sample)"
related: [reference/components, lesson/12-wrap-dont-replace-extend-a-built-in, lesson/61-dynamic-list-with-limits, lesson/07-anatomy-of-a-field-config]
lab:
  type: studio
  sample: 62-html-notice
  mode: extended
  select: f_notice
steps:
  - title: "Type a site"
    text: 'The notice comes from `data.notice`, a text with a template: `The site <b>{{site_name}}</b> is closed`. Type `North-01` in *Site*: the notice fills in at once.'
    check: { kind: data, field: site_name, equals: North-01 }
  - title: "Remove the data key"
    text: 'The HTML view is selected. In **Content from data**, clear **Data key**. The view shows its own content again: "No notice for this visit."'
    check: { kind: schema, field: f_notice, path: key, absent: true }
  - title: "Point it at unsafe content"
    text: 'Set **Data key** to `unsafe`. That text holds a script, an `onerror` handler and a `javascript:` link. Nothing runs: the script and the handler are gone, and the link has no address.'
    check: { kind: schema, field: f_notice, path: key, equals: unsafe }
  - title: "The key is not submitted"
    text: 'Click **Submit**. form-js sends only keyed fields: `{ "site_name": "North-01" }`. The HTML view is not keyed, so `unsafe` and `notice` stay out.'
---

# HTML with data

A process often knows something the form designer did not: a notice about planned work, a summary of earlier steps, a warning. The form should show it, formatted. The built-in HTML view shows only the content typed in the editor. This override lets the content come from the form data, and keeps every safety the built-in has.

## What you will do

- Show content from the data, with a template that reads another field.
- Switch the source of the content in the panel.
- See unsafe content cleaned, and the key left out of Submit.

## A small wrapper

The whole override is a few lines (`src/formjs/fields/htmlField.ts#L14-L21`):

```js
import { Html } from '@bpmn-io/form-js-viewer';

export function HtmlFromData(props) {
  const data = useFormData();
  const fromData = props.field.key ? data[props.field.key] : undefined;
  const shown = typeof fromData === 'string' && fromData.trim() ? { ...props.field, content: fromData } : props.field;
  return html`<${Html} ...${props} field=${shown} />`;
}
HtmlFromData.config = Html.config;
```

It is registered under the built-in name `html` in the viewer, so it replaces the built-in there. The editor keeps its own canvas renderer for `html` (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1043-L1089`), so the Field Guide does not register it in the editor (`src/formjs/fields/index.ts#L38-L43`). The panel adds one group, **Content from data**, with the **Data key** entry (`panel.ts#L235-L242`).

`useFormData` gives the data on the first render and again on every `changed` event (`core.ts#L40-L56`), so the content follows the data.

## The built-in still does the rendering

The wrapper changes one prop, `content`, and lets the built-in `Html` do the rest (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5053-L5106`):

1. **Templates.** `{{site_name}}` is filled from the form data (`useTemplateEvaluation`, `#L1361-L1370`). Values put into the template are escaped first, so a value cannot add tags.
2. **Sanitising.** The result is parsed and cleaned before it reaches the page (`sanitize: true`; `sanitizeHTML`, `#L4892-L4904`). Scripts, `on…` handlers and `javascript:` links are removed. Step 3 shows it.

That is the reason to wrap instead of writing an HTML renderer of your own: a renderer that set `innerHTML` from data would have to get all of this right again.

Content from data is itself a template. That is useful (the process writes the frame, the form fills in values), but it means the data can read any form value. Show it to the same users who can see the form.

## Read, not submitted

`Html.config` has `keyed: false` (`#L5107-L5116`), and the wrapper keeps that config. So form-js does not bind the key to a value and does not submit it: `_getSubmitData` walks keyed field instances only (`#L9863-L9882`). The data still contains `notice` because it came in with the data, but Submit sends `{ "site_name": "North-01" }`. The key works like an address the field reads from.

## What the source did

The source's wrapper does the same job, with three differences (`src/formjs/fieldTypes/html/render/index.js#L7-L62`):

- **Any truthy value** under the key became the content (`#L43-L45`). A number or an object reached the template engine, which expects text. The Field Guide accepts a non-empty string only.
- **Its own copy of the data.** A service cached the data of `changed` events, and each wrapper started from that cache and listened again. Events whose data had no keys were ignored (`#L13-L31`), so data that became empty never cleared an old notice. `useFormData` reads the form's own state instead.
- **A plain function call.** `return Html({ ...props, field })` runs the built-in's hooks inside the wrapper (`#L54`). It works as long as the wrapper always makes that call in the same place; rendering `<Html>` as a child gives the built-in its own hook slots (pattern 2 of [Components](/docs/reference/components)).

The source added its Key entry at the top of General (`HtmlPropertiesProvider.js#L13-L40`); the Field Guide puts it into a group of its own, with a tooltip that says what it does.

## What to remember

- To change what a built-in shows, wrap it and change one prop; keep its config and its safety.
- Content from data goes through the built-in's templates and sanitiser; only text is accepted.
- A field with `keyed: false` can read a key, but form-js never submits it.

## Next

[63 · Image capture and annotation](/book/63-image-capture-and-annotation): a field whose value is a picture's marks. More HTML variants are on [/components/html](/components/html).
