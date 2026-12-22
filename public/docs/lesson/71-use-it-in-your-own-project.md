---
id: lesson/71-use-it-in-your-own-project
title: "Use it in your own project"
kind: lesson
status: verified-against-source
order: 71
part: 10
minutes: 12
summary: "Take a component or an evaluator out of the lab: download its files, pin form-js to one version, load its CSS, make the app and the Properties Panel share one Preact, and pass the modules to both FormEditor and Form. The downloaded component file is a starting point: add the imports, and write the panel entry if you chose a Properties group."
keywords: [own project, install, npm, pin versions, lockfile, form-js 2.3.0, CSS, Preact, dedupe, Vite, properties panel, additionalModules, FormEditor, Form, download, zip, build lab, component kit, evaluator kit, MIT, bpmn.io license, watermark]
sources:
  - type: source
    ref: "src/book/labs.tsx#L388-L391 (Field Guide)"
    note: "Download files: <type>-field.js and example.form.json"
  - type: source
    ref: "src/book/build/rating.ts#L121-L223 (Field Guide)"
    note: "the generated component file: renderer, config, registration, the optional provider, the two constructors"
  - type: source
    ref: "src/book/build/rating.ts#L94-L99 (Field Guide)"
    note: "the lab's MaxEntry; the generated file has the same entry, without the lab's PanelBridge"
  - type: source
    ref: "src/formjs/editor/entries.ts#L34-L43 (Field Guide)"
    note: "PanelBridge: the package's EventContext and LayoutContext for entries in the editor's panel"
  - type: source
    ref: "src/book/build/evaluator.ts#L286-L291 (Field Guide)"
    note: "the evaluator kit's files: the evaluator, index.js, example.form.json, README.md"
  - type: source
    ref: "package.json#L19-L27 (Field Guide)"
    note: "form-js viewer and editor pinned to 2.3.0; feelin and htm"
  - type: source
    ref: "vite.config.ts#L8-L46 (Field Guide)"
    note: "the panel's own Preact imports go to the root Preact (a Vite plugin and an esbuild plugin for pre-bundling); dedupe preact"
  - type: source
    ref: "src/book/labs.tsx#L7-L9 (Field Guide)"
    note: "the three style sheets: form-js, the editor, the Properties Panel"
  - type: source
    ref: "src/formjs/index.ts#L12-L14 (Field Guide)"
    note: "the Form Logics module lists"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 package.json (dependencies)"
    note: "preact ^10.29.5 (1.21.2: >=10.5.14 <=10.15.1)"
  - type: decision
    ref: "README.md, Licence (Field Guide): site code MIT; Form.js under the bpmn.io license, its watermark stays visible"
related: [lesson/09-register-it-see-it-in-the-palette, lesson/11-give-it-its-own-properties-group, lesson/67-testing-extensions-with-vitest, lesson/68-the-full-architecture-map, issue/floating-versions-no-lockfile, issue/duplicate-preact-hooks-crash, issue/panel-entries-lose-event-bus, issue/field-type-not-registered]
lab:
  type: build
steps:
  - title: "Name it for your project"
    text: 'Set **Type name** to `visit-score`. This string goes into every schema that uses the field, so choose it once.'
    check: { kind: build, path: type, equals: visit-score }
  - title: "Give it a Palette label"
    text: 'Set **Palette label** to `Visit score`, and open **Palette** to see it.'
    check: { kind: palette, includes: Visit score }
  - title: "Add its panel group"
    text: 'Tick **Properties group**. The code now has a provider and a second module for the editor.'
    check: { kind: build, path: panelGroup, equals: true }
  - title: "Read the file"
    text: 'Click **Code**. Five parts: the renderer, the config, the registration module, the panel provider, and the two lines that load it.'
  - title: "Download it"
    text: 'Click **Download files**. You get `visit-score-field.js` and `example.form.json`.'
---

# Use it in your own project

The labs run the real Form.js, so what you build in them works outside the site. This lesson takes a component out of the build lab and lists what your app needs around it.

## What you will do

- Name a component for your project and download it.
- Install form-js the way the Field Guide does.
- Fill in the two things the downloaded file leaves to you.

## What you download

| Kit | Files | From |
|---|---|---|
| component (this lab) | `<type>-field.js`, `example.form.json` | `src/book/labs.tsx#L388-L391` |
| evaluator (lessons 48, 66, 67) | `<key>-evaluator.js`, `index.js`, `example.form.json`, `README.md` | `src/book/build/evaluator.ts#L286-L291` |

The component file is generated from your choices (`src/book/build/rating.ts#L121-L223`). It is a complete ES module: it imports what it uses and exports the modules. Its last lines, in a comment, show how to load it.

- **With Properties group ticked**, the file has the panel entry too: the `MaxEntry` of [lesson 11](/book/11-give-it-its-own-properties-group), which takes the panel's `debounce` from `usePropertiesPanelService`. The lab also wraps its entry in `PanelBridge` (`src/formjs/editor/entries.ts#L34-L43`), which gives the package's entries the editor's event bus and layout context, plus a test id. The number entry is drawn without it (see the check below); a **FEEL** entry from the package needs the bridge for its popup ([the event bus issue](/issues/panel-entries-lose-event-bus)).
- The file was checked by loading it into a real `Form` and `FormEditor` (Vitest with jsdom): the viewer drew the field and the panel showed the entry.

## Install

```sh
npm i -E @bpmn-io/form-js-viewer@2.3.0 @bpmn-io/form-js-editor@2.3.0 htm
```

- **Pin the version** (`-E`) and commit the lockfile. Extensions use internals such as `_setState`, so a minor upgrade can break them ([the version issue](/issues/floating-versions-no-lockfile)). The Field Guide pins both packages to 2.3.0 (`package.json#L20-L21`).
- **Preact comes with form-js.** Editor 2.3.0 asks for `preact` `^10.29.5` (1.21.2 accepted only 10.5.14 to 10.15.1). If your app installs its own, keep it in that range.
- **An evaluator** with FEEL also needs `feelin` (`package.json#L26`).

## One Preact

form-js renders with Preact, and so do your fields and panel entries. They must all use **one** copy, or hooks crash ([the Preact issue](/issues/duplicate-preact-hooks-crash)). The Properties Panel package even ships its own copy and imports it with relative paths. The Field Guide's Vite config sends those imports to the root Preact, once for the build and once for Vite's pre-bundling, and dedupes it (`vite.config.ts#L8-L46`):

```js
// vite.config.js
export default defineConfig({
  plugins: [panelUsesRootPreact],      // copy both plugins from the Field Guide's vite.config.ts
  resolve: { dedupe: ['preact', 'preact/hooks', 'preact/compat'] },
  optimizeDeps: { esbuildOptions: { plugins: [panelUsesRootPreactEsbuild] } }
});
```

With another bundler, alias `preact` and its sub-paths to one folder. If an entry from the package throws `Cannot read properties of null (reading 'context')`, or its FEEL popup gets no event bus, see [the event bus issue](/issues/panel-entries-lose-event-bus).

## Load it

```js
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import '@bpmn-io/form-js-editor/dist/assets/form-js-editor.css';
import '@bpmn-io/form-js-editor/dist/assets/properties-panel.css';
import { Form } from '@bpmn-io/form-js-viewer';
import { FormEditor } from '@bpmn-io/form-js-editor';
import { VisitScoreFieldModule, VisitScoreFieldPropertiesModule } from './visit-score-field.js';

const editor = new FormEditor({ container: editorEl, additionalModules: [VisitScoreFieldModule, VisitScoreFieldPropertiesModule] });
const form = new Form({ container: formEl, additionalModules: [VisitScoreFieldModule] });
```

The three style sheets are the ones the labs load (`src/book/labs.tsx#L7-L9`). The type goes into **both** lists, or one side fails with "not supported" ([the registration issue](/issues/field-type-not-registered), lesson 9). The panel module goes into the editor only. To add the Field Guide's own Form Logics too, copy its `src/formjs` folder (TypeScript) without the three site files `logicLab.tsx`, `studioTabs.tsx` and `tools.ts`. It needs form-js, `@bpmn-io/properties-panel`, `feelin` and `htm`. Pass its two arrays: components first, the runtime next, FieldLock last (`src/formjs/index.ts#L12-L14`, lesson 68). Write the tests of lesson 67 before you change anything.

## Licence

The Field Guide's code is MIT: copy it, change it, ship it. Form.js itself is under the bpmn.io license; keep its watermark visible (Field Guide `README.md`, Licence).

## What to remember

- Download the files: the component file is a complete module, ready to import.
- Pin form-js, keep one Preact, and load the three style sheets.
- Register the type in the editor and in the viewer; panel modules go to the editor only.

## Next

This is the last lesson of the book. Go back to [the learning paths](/learn), or try your component in the [Studio](/studio).
