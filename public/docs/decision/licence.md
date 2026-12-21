---
id: decision/licence
title: Licence (MIT site code, bpmn.io licence for Form.js)
kind: decision
status: decision
summary: "The Field Guide's own code is MIT and published in SamAbaasi/formjs; bpmn-io Form.js stays under the bpmn.io licence, so its watermark stays visible in every embedded editor and viewer."
keywords: [licence, license, MIT, bpmn.io license, watermark, Form.js, SamAbaasi/formjs, GitHub, open source]
order: 3
sources:
  - type: decision
    ref: "Field Guide blueprint §16 decision 3 (Code licence and repo, answered)"
  - type: decision
    ref: "Field Guide blueprint §3 (Licence and technical risks: Form.js licence)"
  - type: decision
    ref: "Field Guide blueprint §2 (GitHub repo SamAbaasi/formjs)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 and @bpmn-io/form-js-editor@1.21.2 (bpmn.io license)"
related: [decision/scope-and-audience, decision/naming-and-privacy, meta/sources]
---

# Licence

| What | Licence | Rule |
|---|---|---|
| The Field Guide's own code (site, extension modules, tests, scripts, these docs' build) | **MIT** (`LICENSE`, "Copyright (c) 2026 Sami") | Published in the GitHub repository `SamAbaasi/formjs`. |
| bpmn-io Form.js (`@bpmn-io/form-js-viewer`, `@bpmn-io/form-js-editor` 1.21.2) | the **bpmn.io license**, not MIT | Its watermark stays visible in every embedded editor and viewer. |
| Other dependencies (Preact, React, feelin, the properties panel, …) | their own licences | Used as npm packages, not copied. |

## Why

- Decision 3 of the blueprint was answered by the owner: the site's code goes to `SamAbaasi/formjs` under MIT.
- MIT covers only code the Field Guide writes. It cannot re-license Form.js, so the bpmn.io terms, including the visible watermark, apply wherever the real editor or viewer is shown.
- The site credits bpmn.io and Camunda and says it is independent (see `decision/naming-and-privacy`).

## What this means for readers

- Code from a lab's "Get the code" drawer is MIT: copy it into your project.
- Your project still needs Form.js under its own licence. Keep its watermark.
- Nothing is pushed to the public repository without the owner's OK (blueprint §2).
