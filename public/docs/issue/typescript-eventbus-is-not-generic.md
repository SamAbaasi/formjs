---
id: issue/typescript-eventbus-is-not-generic
title: "TypeScript: \"Type 'EventBus' is not generic\" in form-js"
kind: issue
status: verified-against-source
order: 36
area: Build & packages
symptom: "TypeScript reports TS2315: Type 'EventBus' is not generic, or TS2307: Cannot find module 'diagram-js/lib/core/EventBus', in the form-js type files."
seen: "5 GitHub issues and 1 forum thread, 2023 to 2024"
summary: "\"Type 'EventBus' is not generic\" comes from the diagram-js types that form-js uses. Set skipLibCheck: true: your own code is still checked."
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
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/types/features/dragging/Dragging.d.ts#L28 (EventBus<null>)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/types/core/EventBus.d.ts#L1 (imports diagram-js) and package.json (diagram-js is not in dependencies)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/types/core/FormLayoutValidator.d.ts#L13 (a path that does not exist)"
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

## Why it happens

The type files of form-js use types from `diagram-js`. In 1.21.2, `diagram-js` is not in the dependencies of the packages. So two things can happen:

- It is not installed, and TypeScript cannot find the module.
- An old version is installed, for example because of an old bpmn-js. Before 12.0.0 its `EventBus` had no type parameter, so `EventBus<null>` is an error.

The third error is a wrong path in the editor's types. No version of `diagram-js` fixes that one.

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

Also run `npm ls diagram-js`. If the list shows a version below 12 because of an old bpmn-js, update bpmn-js.

In 2.3.0, `diagram-js` is in the dependencies of both packages. We did not run the type check on 2.x.

## How to check

We ran `tsc` 5.9 in strict mode on two small files, one with `Form` and one with `FormEditor`:

| Setup | Viewer | Editor |
| --- | --- | --- |
| No `diagram-js` | 3 errors | many errors |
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
