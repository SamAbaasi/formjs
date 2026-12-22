---
id: issue/duplicate-preact-hooks-crash
title: "Hooks crash when a custom field is dropped or selected"
kind: issue
status: verified-against-source
order: 2
area: Rendering
symptom: "Cannot read properties of undefined (reading '__H') or (reading 'context') the moment a custom field is dropped on the canvas or selected."
seen: "7 GitHub issues, 2022 to 2024, 5 of them still open · 1 build-config fix in one project"
summary: "Preact hooks find the current component through a module variable, so hooks from a second Preact copy run with no component and crash. Make every Preact import, including the properties panel's relative ../preact imports, resolve to one copy."
keywords: ["__H", "reading '__H'", "reading 'context'", "r2 is undefined", preact, duplicate preact, two copies, dedupe, resolve.alias, NormalModuleReplacementPlugin, vite, webpack, optimizeDeps, esbuild, "../preact", "@bpmn-io/properties-panel/preact", hooks, bpmn-js and form-js]
sources:
  - type: community
    ref: "Vite does not dedupe Preact, maintainer explains (bpmn-io/form-js-examples#8, 2023)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/8"
  - type: community
    ref: "Aliases for preact, the panel's preact and ../preact (bpmn-io/form-js-examples#13, 2024)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/13"
  - type: community
    ref: "Vue + Vite: build the extension as a separate library (bpmn-io/form-js#1104, 2024)"
    url: "https://github.com/bpmn-io/form-js/issues/1104"
  - type: community
    ref: "Next.js, same crash, still open (bpmn-io/form-js#1312, 2024)"
    url: "https://github.com/bpmn-io/form-js/issues/1312"
  - type: community
    ref: "bpmn-js and form-js in one Angular app, __H error (bpmn-io/form-js#309, 2022)"
    url: "https://github.com/bpmn-io/form-js/issues/309"
  - type: community
    ref: "__H error when a custom component is selected in FormEditor (bpmn-io/form-js-examples#12, 2024, open)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/12"
  - type: community
    ref: "Angular with native federation, r2 is undefined (bpmn-io/form-js-examples#15, 2024, open)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/15"
  - type: community
    ref: "Official example, custom-components/webpack.config.js (NormalModuleReplacementPlugin for preact and ../preact)"
    url: "https://github.com/bpmn-io/form-js-examples/blob/master/custom-components/webpack.config.js"
  - type: history
    ref: "Project history: 1 fix commit, 2025-10 to 2025-10"
    note: "Vite resolve.alias and dedupe entries for preact, preact/hooks, the properties panel and form-js, added in the same commit that moved a copied properties panel into the source tree"
  - type: upstream
    ref: "preact@10.29.8 hooks/src/index.js#L364-L382 (useContext starts with currentComponent.context)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1-L5 (imports '../preact', '../preact/hooks', '../preact/jsx-runtime', '../preact/compat')"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6-L10 (imports the root preact)"
  - type: source
    ref: "vite.config.ts#L8-L45 (Field Guide)"
related: [reference/modules-and-di, article/09-react-inside-preact, issue/panel-entries-lose-event-bus, issue/floating-versions-no-lockfile]
---

# Hooks crash when a custom field is dropped or selected

## What you see

- The custom field shows in the palette. When you drop it on the canvas or click it, the console throws `Cannot read properties of undefined (reading '__H')`, `... (reading 'context')`, or a minified `r2 is undefined`. Some reports show `of null` in place of `of undefined`.
- After that, the panel stops following the selection, and in some reports drag and drop stops working too.
- The same code works in the official example repository, but not in your app. The reports name Vite, Vue, Next.js and Angular. It also shows up when bpmn-js and form-js share one app.

## Why it happens

Preact hooks do not receive the component as an argument. `preact/hooks` keeps a module-level `currentComponent`, and the Preact renderer sets it before each render. `useContext` begins with `currentComponent.context[...]`. If your renderer imports its hooks from a second copy of Preact, that copy's `currentComponent` was never set, so the first hook throws. `__H` is the minified name of the component's hook list.

Form.js makes a second copy easy to get:

- `@bpmn-io/properties-panel` carries its own Preact inside the package (`@bpmn-io/properties-panel/preact`, 10.29.8 in this install). It imports it with relative paths: `'../preact'`, `'../preact/hooks'`. Deduping by package name does not touch relative paths.
- `@bpmn-io/form-js-editor` imports the root `preact` (10.15.1 with form-js 1.21.2, 10.29.8 with 2.3.0). Two copies of the same version are still two copies. So the move to 2.3.0 does not fix this crash.
- `npm ls preact` shows one copy, because the panel's copy is a folder, not a dependency.

A maintainer said Vite in particular did not dedupe this. That is why the official example uses webpack (form-js-examples#8). The Next.js report is still open (form-js#1312).

## The fix

Send every Preact import to one physical copy, the relative ones included. With webpack, the official example does this with a `NormalModuleReplacementPlugin`: it rewrites `preact`, `preact/hooks`, `preact/jsx-runtime` and the three matching `../preact` paths to the files of one copy. We ran the Vite version below, not the webpack one. With Vite:

```js
// vite.config.js
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PANEL_PREACT = /^(\.\.|@bpmn-io\/properties-panel)\/preact(\/(hooks|jsx-runtime|compat))?$/;

const isPanelPreact = (id, importer = '') =>
  PANEL_PREACT.test(id) && (!id.startsWith('..') || /@bpmn-io[\\/]properties-panel/.test(importer));
const toRootPreact = (id) => id.replace(/^.*?\/preact/, 'preact');

export default defineConfig({
  plugins: [{
    name: 'one-preact',
    enforce: 'pre',
    resolveId(id, importer) {
      if (isPanelPreact(id, importer)) {
        return this.resolve(toRootPreact(id), ROOT + 'index.html', { skipSelf: true });
      }
    }
  }],
  // the dev server pre-bundles dependencies with esbuild, so it needs the same rule
  optimizeDeps: {
    esbuildOptions: {
      plugins: [{
        name: 'one-preact',
        setup(build) {
          build.onResolve({ filter: PANEL_PREACT }, ({ path, importer, kind }) =>
            isPanelPreact(path, importer)
              ? build.resolve(toRootPreact(path), { kind, resolveDir: ROOT })
              : undefined);
        }
      }]
    }
  }
});
```

Both parts are needed: the plugin covers the build, and the esbuild rule covers the dev server, which pre-bundles dependencies. We ran this with Vite 7 and form-js 2.3.0. With no rule, the editor threw `__H` as soon as a field with a package entry was selected or dropped, in dev and in the build. The plugin alone still crashed in dev. With both parts, dev and the minified build ran clean. The regex also covers `@bpmn-io/properties-panel/preact`, the path `bpmn-js-properties-panel` uses, so both panels end up on one copy.

Other reported fixes: three `resolve.alias` entries (`preact`, `@bpmn-io/properties-panel/preact`, `../preact`) that point at one folder (form-js-examples#13), or building the extension as a separate library and consuming the output (form-js#1104).

## How to check

Drop the custom field, select it, and change a value in the panel: the console stays clean. Do not trust `npm ls` here; it cannot see the panel's built-in copy.

## In this site

`vite.config.ts` has this rule for the dev server, the build and Vitest, plus an esbuild plugin for pre-bundling. The [Studio](/studio) editor uses entries from the panel package on top of it.

## Asked in the community

- [can't reuse entryFields from @bpmn-io/properties-panel](https://github.com/bpmn-io/form-js-examples/issues/8) (open)
- [Is there an module dependencies conflicts?](https://github.com/bpmn-io/form-js-examples/issues/13) (closed)
- [Issue with Integrating Custom Component into FormEditor in a Vue.js + TS + Vite Environment](https://github.com/bpmn-io/form-js/issues/1104) (open)
- [Custom Components - CustomPropertiesProvider Errors in Next.js project](https://github.com/bpmn-io/form-js/issues/1312) (open)
- [Run bpmn-js and form-js in same Angular project](https://github.com/bpmn-io/form-js/issues/309) (closed)
- [Error when using custom component in FormEditor](https://github.com/bpmn-io/form-js-examples/issues/12) (open)
- [Custom components not working with native federation](https://github.com/bpmn-io/form-js-examples/issues/15) (open)
- [setState is not working in a property provider component](https://forum.bpmn.io/t/setstate-is-not-working-in-property-provider-component/9284) (forum thread, state not checked)
- [Properties panel, Angular and Preact build issue](https://forum.bpmn.io/t/properties-panel-angular-preact-build-issue/8668) (forum thread, state not checked)
