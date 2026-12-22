---
id: decision/naming-and-privacy
title: Naming and privacy
kind: decision
status: decision
summary: "How private names are kept off the site: the original domain word becomes record, company/operator/product/person names are removed, neutral schema keys are kept, and a hash-only privacy check runs before every build."
keywords: [naming, privacy, neutral names, domain word, record, record.context.set, assigned groups, recordAutoFill, privacy check, hashes, service-desk domain, schema key names]
order: 2
sources:
  - type: decision
    ref: "Field Guide blueprint §12 (Naming & privacy)"
  - type: decision
    ref: "Field Guide blueprint §16 decisions 1 (public schema key names) and 2 (sample domain)"
  - type: decision
    ref: "Field Guide blueprint §3 (Licence and technical risks: privacy check in a public repo)"
  - type: review
    ref: "Blueprint review (approved after one round of fixes)"
related: [decision/scope-and-audience, decision/licence, reference/schema-keys, reference/events, reference/autofill, meta/sources]
---

# Naming and privacy

Nothing private ends up on the site: not in the pages, the samples, the code or these docs.

## The renaming table

| In the source or the forms | On the site |
|---|---|
| the domain word, its number and its info | record, record number, record info |
| the domain AutoFill config and evaluator | `recordAutoFill` / `RecordAutoFill` |
| the two host events | `record.context.set`, `record.variables.set` |
| current processors | assigned groups |
| company, operator, product, site and team names | removed, or generic (Team A, North-02, `VENDOR_…`) |
| labels in the original language | English labels |
| real endpoints, IDs, hard-coded UUIDs | the in-browser mock API |
| neutral keys already in use (`requiredExpression`, `readonlyExpression`, …) | kept, so the articles still match |

In these docs, a source identifier that carries the old domain word is masked even inside a source ref: the path keeps its folders, and the masked part is described in parentheses, for example `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js`. Prose and code use the neutral name.

## Rules

1. The site's code is written fresh from the behaviour, not copied file by file.
2. The full renaming dictionary (about 235 entries, 29 marked sensitive) stays private, outside the project.
3. A check runs before every build. It fails if any name from the private list appears in the output.
4. Footer and About credit bpmn.io and Camunda and say the site is independent.

## How the privacy check works

- The private names are never stored in the repository. `scripts/privacy-hashes.json` holds only SHA-256 hashes of normalised terms.
- `npm run privacy` lower-cases every scanned file, splits it into words, hashes every 1–10 word sequence and compares the hashes. It scans `content`, `original`, `src`, `public`, `index.html`, `README.md`, and the files for contributors (`CONTRIBUTING.md`, `.github`, `scripts/community`, `scripts/contribute`).
- The hash list is refreshed locally from the private dictionary; the dictionary itself never enters the repo or its CI.
- Because the check works on word sequences, a blocked term stays blocked in any spelling: `a_b_c`, `a-b-c` and `a b c` all match. The articles' "Names neutralised" notes say where words were changed for this reason.

## Schema key names (decision 1)

Keep the original keys where they are already neutral (`requiredExpression`, `readonlyExpression`, `persistentExpression`, `latestBindingExpression`, …) so the articles still match, and rename only domain-specific ones (the domain AutoFill config becomes `recordAutoFill`). Status in the blueprint: suggested; the build follows it.

## Sample domain (decision 2)

All examples use a neutral service-desk world: service request, change request, incident, work order, teams, sites, assets. Status in the blueprint: suggested; the samples follow it (see the `sample/*` docs).
