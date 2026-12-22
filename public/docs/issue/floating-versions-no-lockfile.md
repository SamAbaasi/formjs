---
id: issue/floating-versions-no-lockfile
title: "The builder breaks after a fresh install, with no code change"
kind: issue
status: verified-against-source
order: 1
area: Build & packages
symptom: "Yesterday's build works. Today a clean install breaks the build or the form builder, and git shows no code change."
seen: "About 13 fix commits in one project over 13 months · 3 GitHub threads on a Preact pin"
summary: "With no lockfile and caret ranges, every install picks newer form-js, properties panel and Preact versions, and code that uses form-js internals breaks first. Commit the lockfile, install with npm ci, pin all form-js packages to one exact version and upgrade on purpose."
keywords: [lockfile, package-lock.json, npm ci, caret range, "^1.17.0", pin, exact version, overrides, "--force", "--legacy-peer-deps", fresh install, hotfix, preact 10.15.1, drag and drop, fields disappear, upgrade, changelog, form-js-editor, properties-panel]
sources:
  - type: history
    ref: "Project history: 13 fix commits, 2025-11 to 2026-12"
    note: "the lockfile was deleted and ignored; Docker builds deleted it again and installed with --force --legacy-peer-deps; each breakage got one more pin or override; the last fix pinned the three form-js packages to 1.21.2 as a hotfix for the form builder. The error that last fix answered is not recorded."
  - type: community
    ref: "Components disappear after drag and drop, reference issue (bpmn-io/form-js#760, 2023)"
    url: "https://github.com/bpmn-io/form-js/issues/760"
  - type: community
    ref: "Fields vanish after drag and drop with Preact 10.16+, pin 10.15.1 (bpmn-io/form-js#1216, 2024)"
    url: "https://github.com/bpmn-io/form-js/issues/1216"
  - type: community
    ref: "Drag and drop root cause analysis (bpmn-io/form-js#1057, 2024)"
    url: "https://github.com/bpmn-io/form-js/issues/1057"
  - type: community
    ref: "form-js CHANGELOG: breaking changes per release (bpmn-io/form-js)"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
    note: "read up to 2.3.0: 1.20.1 put the Preact limit into the editor package; 1.24.0 fixed drag and drop for newer Preact and moved to Preact 10.29.3; 1.25.0 changed how the properties panel renders; 2.0.0 lists breaking style changes"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 package.json (dependencies: \"@bpmn-io/properties-panel\": \"^3.55.0\", \"preact\": \"^10.29.5\"); 1.21.2 had \"^3.40.3\" and \">=10.5.14 <=10.15.1\""
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L1-L24 (imports @bpmn-io/feelers-editor, @bpmn-io/feel-editor, focus-trap, classnames and several @codemirror packages, which its own dependencies do not list)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 preact/package.json (a second Preact, 10.29.8, inside the package folder)"
  - type: source
    ref: "package.json and package-lock.json (Field Guide: form-js-editor and form-js-viewer pinned to 2.3.0)"
related: [reference/known-risks, reference/modules-and-di, issue/duplicate-preact-hooks-crash]
---

# The builder breaks after a fresh install, with no code change

## What you see

- A build that worked yesterday fails today. Or the build passes, but the form builder breaks in the browser.
- Nothing changed in git. Only the install was fresh: a new machine, a clean CI cache, a new Docker image.
- In the editor, fields vanish after drag and drop. GitHub threads tie this to Preact 10.16 or newer (form-js#760, #1057, #1216). The changelog says 1.20.1 put a Preact limit into the editor package and 1.24.0 fixed the cause. On 2.3.0 with Preact 10.29.8 we moved fields with the mouse several times, and none of them vanished.

## Why it happens

In one production project, the lockfile was deleted and added to `.gitignore`. The Docker builds also deleted it and ran `npm install --force --legacy-peer-deps`. So every build resolved the newest versions the caret ranges allowed: `@bpmn-io/form-js*` at `^1.17.0`, the properties panel, Preact, the FEEL packages. The two flags also hid the peer-dependency warnings that would have pointed at mismatched copies.

Each breakage got one more pin or `overrides` entry, about 13 over 13 months. The last one pinned the three form-js packages to `1.21.2` as a hotfix for the form builder. The history does not record the error behind that last break. The changelog shows what the caret range could pull in: the newest 1.x release is 1.26.1, and on the way there 1.24.0 moved to Preact 10.29.3 and 1.25.0 changed how the properties panel renders.

The installed packages show why form-js is sensitive to this:

- `@bpmn-io/form-js-editor@2.3.0` asks for `"@bpmn-io/properties-panel": "^3.55.0"` and `"preact": "^10.29.5"`. (1.21.2 asked for `"^3.40.3"` and a Preact of at most 10.15.1.) Here the caret range installs properties panel 3.62.0, and that package carries its own Preact 10.29.8 inside its folder.
- The editor bundle of 2.3.0 imports `@bpmn-io/feelers-editor`, `@bpmn-io/feel-editor`, `focus-trap`, `classnames` and several `@codemirror` packages, but its own `dependencies` do not list them. They resolve only because other packages install them. A change in another package's dependencies can remove them.
- Code that uses internals (`_state`, `_setState`, `formFields._formFields`, a copied properties panel) has no compatibility promise. It breaks first.

## The fix

Make installs repeatable. Then upgrade on purpose, one step at a time.

```js
// package.json: one exact version, the same for every form-js package
//   "@bpmn-io/form-js-editor": "2.3.0",
//   "@bpmn-io/form-js-viewer": "2.3.0"
//
// CI and Dockerfile: commit package-lock.json, never delete it
//   npm ci            // fails when package.json and the lockfile disagree
//
// To upgrade: read the CHANGELOG, bump viewer and editor together,
// run the tests, commit the new lockfile in the same commit.
```

Drop `--force` and `--legacy-peer-deps`. If an install only works with them, the warning they hide is the bug.

## How to check

Delete `node_modules` and run `npm ci` on two machines. `npm ls @bpmn-io/form-js-editor @bpmn-io/properties-panel preact` prints the same versions on both. Note that `npm ls` does not list the Preact copy inside the panel's folder.

## In this site

The Field Guide pins `@bpmn-io/form-js-editor` and `@bpmn-io/form-js-viewer` to exact versions and commits its `package-lock.json`. It moved from `1.21.2` to `2.3.0` in one step: the extension code did not change, but one CSS rule did (the width of the panel), and so did one test selector (the text of a label now sits in a `span.fjs-label-content`). Its build sends the panel's own Preact imports to the root copy; see [Hooks crash when a custom field is dropped or selected](/issues/duplicate-preact-hooks-crash).

## Asked in the community

- [The current drag and drop implementation (draggle) is incompatible with preact v10.16.0 and above](https://github.com/bpmn-io/form-js/issues/760) (closed)
- [Element disappears while dragging](https://github.com/bpmn-io/form-js/issues/1216) (closed)
- [Form components disappear after moving them around in a row following preact 10.16.x update](https://github.com/bpmn-io/form-js/issues/1057) (closed)
