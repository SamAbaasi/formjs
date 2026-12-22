---
id: issue/typescript-eventbus-is-not-generic
title: "TypeScript: \"Type 'EventBus' is not generic\" in form-js"
kind: issue
status: verified-against-source
order: 36
area: Build & packages
symptom: "TypeScript reports TS2315: Type 'EventBus' is not generic, or TS2307: Cannot find module 'diagram-js/lib/core/EventBus', in the form-js type files."
seen: "5 GitHub issues and 1 forum thread, 2023 to 2024"
summary: "\"Type 'EventBus' is not generic\" comes from the diagram-js types that form-js 1.x uses. form-js 2.3.0 installs the right diagram-js, but one wrong path in the editor's types is left. Set skipLibCheck: true: your own code is still checked."
keywords: ["Type 'EventBus' is not generic", "TS2315", "TS2307", "Cannot find module 'diagram-js/lib/core/EventBus'", "diagram-js", "skipLibCheck", "Angular", "TypeScript", "type declarations", "implicitly has an any type", "FormLayouter"]
sources:
  - type: community
    ref: "Type EventBus is not generic, with Angular (bpmn-io/form-js#1153, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1153"
  - type: community
    ref: "Strict type check error with TypeScript and Angular (bpmn-io/form-js#1176, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1176"
  - type: community
    ref: "Cannot find module diagram-js/lib/core/EventBus (bpmn-io/form-js#739, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/739"
  - type: community
    ref: "Types do not work because of wrong packaging (bpmn-io/form-js#529, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/529"
  - type: community
    ref: "No declaration file found (bpmn-io/form-js#1105, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1105"
  - type: community
    ref: "Type EventBus is not generic, with Angular (forum.camunda.io)"
    url: "https://forum.camunda.io/t/error-type-eventbus-is-not-generic-when-using-form-js-editor-with-angular/51623"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/types/features/dragging/Dragging.d.ts#L28 (the diagram-js EventBus with <null>)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/types/core/EventBus.d.ts#L1 (imports diagram-js) and package.json (diagram-js ^15.22.0 is in dependencies; in 1.21.2 it is not)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/types/core/FormLayoutValidator.d.ts#L17 (a path that the viewer package does not export)"
  - type: upstream
    ref: "bpmn-io/diagram-js lib/core/EventBus.js at v11.13.1 (no type parameter) and v12.0.0 (type parameter)"
related: [issue/floating-versions-no-lockfile, lesson/71-use-it-in-your-own-project]
---

# TypeScript: "Type 'EventBus' is not generic" in form-js

## What you see

The app runs, but the type check fails inside `node_modules`:

- `error TS2315: Type 'EventBus' is not generic.`
- `error TS2307: Cannot find module 'diagram-js/lib/core/EventBus' or its corresponding type declarations.`
- `error TS2307: Cannot find module '@bpmn-io/form-js-viewer/dist/types/core/FormLayouter'`

With form-js 2.3.0 you normally see only the third one, and only with the editor.

## Why it happens

The type files of form-js use types from `diagram-js`. In 2.3.0, `diagram-js` 15 is in the dependencies of both packages, so npm installs the right version, also next to an old bpmn-js. The first two errors are gone, unless something forces an old `diagram-js`, such as an `overrides` entry.

In 1.21.2, `diagram-js` is not in the dependencies. So two things can happen:

- It is not installed, and TypeScript cannot find the module.
- An old version is installed, for example because of an old bpmn-js. Before 12.0.0 its `EventBus` had no type parameter, so `EventBus<null>` is an error.

The third error is a wrong path in the editor's types, and it is still there in 2.3.0. The file exists, but the viewer package does not export that path. No version of `diagram-js` fixes that one.

## The fix

Do not check the type files of packages:

```json
{
  "compilerOptions": {
    "skipLibCheck": true
  }
}
```

In Angular, put this in the `tsconfig.json` that your app config extends. Your own code is still checked, and you keep the types of `Form` and `FormEditor`.

Also run `npm ls diagram-js`. With form-js 1.x, if the list shows a version below 12 because of an old bpmn-js, update bpmn-js. With 2.3.0, a version below 12 under a form-js package means that an `overrides` entry forces it: remove that entry.

## How to check

We ran `tsc` 5.9 in strict mode on two small files, one with `Form` and one with `FormEditor`.

With form-js 2.3.0:

| Setup | Viewer | Editor |
| --- | --- | --- |
| A normal install | no errors | 1 error (`FormLayouter`) |
| Next to bpmn-js 11, which brings its own `diagram-js` 11 | no errors | 1 error (`FormLayouter`) |
| `diagram-js` 11.13.1 forced with `overrides` | 6 errors | 15 errors, with `Type 'EventBus' is not generic` |
| `skipLibCheck: true` | no errors | no errors, in every setup |

With form-js 1.21.2:

| Setup | Viewer | Editor |
| --- | --- | --- |
| No `diagram-js` | 3 errors | 20 errors |
| A `diagram-js` type without a type parameter | not run | `Type 'EventBus' is not generic` |
| `diagram-js` 15.3.0 | no errors | 1 error (`FormLayouter`) |
| `skipLibCheck: true` | no errors | no errors, in every setup |

## Asked in the community

- [Type EventBus is not generic, with Angular](https://github.com/bpmn-io/form-js/issues/1153) (open)
- [Strict type check error with TypeScript and Angular](https://github.com/bpmn-io/form-js/issues/1176) (open)
- [Cannot find module diagram-js/lib/core/EventBus](https://github.com/bpmn-io/form-js/issues/739) (closed)
- [Types do not work because of wrong packaging](https://github.com/bpmn-io/form-js/issues/529) (closed)
- [No declaration file found](https://github.com/bpmn-io/form-js/issues/1105) (closed)
- [Type EventBus is not generic, with Angular](https://forum.camunda.io/t/error-type-eventbus-is-not-generic-when-using-form-js-editor-with-angular/51623) (forum thread, state not checked)
