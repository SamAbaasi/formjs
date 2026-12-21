---
id: sample/notification-recipients
title: "Notification · Recipients"
kind: sample
status: verified-against-source
summary: "Send a notification to groups, users or email addresses: at least one of the three is required, through mutually referencing required rules; two fields are read-only by host values."
keywords: ["sample", "notification", "at least one of three", "requiredExpression", "count", "readonly", "host context", "some satisfies", "starts with"]
sources:
  - type: sample
    ref: "notification-recipients"
  - type: decision
    ref: "Field Guide blueprint §11 (Real samples)"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L1-L396"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L1-L149"
  - type: upstream
    ref: "@bpmn-io/feelin 6.1.1 (the engine inside form-js-viewer 1.21.2): scenario tables run when this doc was generated"
related: [reference/feel-examples, reference/feel-traps, reference/evaluator-required, reference/evaluator-readonly, reference/feel-context]
---

# Notification · Recipients

A start form for a notification. Recipients can be groups, users or free email addresses, and at least one channel must be filled. Each channel becomes required while the other two are empty. The message is read-only while an external vendor group works the record, and the customer reference is read-only when the record was created by the service desk.

- **Origin:** Rebuilt from a production form with every company, product and person name replaced.
- **Form id:** `Email_Notification` · schemaVersion 19 · 5 components
- **Open it:** Studio, `/studio?sample=notification-recipients` · JSON in the site source, `src/samples/notification-recipients.form.json`
- **FEEL examples from this form:** E07, E10, E11 in `reference/feel-examples`

## Fields

| Key | Type | Label |
|---|---|---|
| `recipient_groups` | `taglist` | Recipient groups |
| `recipient_users` | `taglist` | Recipient users |
| `email_addresses` | `textarea` | Extra email addresses (one per line) |
| `message` | `textarea` | Message |
| `customer_reference` | `textfield` | Customer reference |

## Every logic rule

| Field | Property | Value | Runs in |
|---|---|---|---|
| `recipient_groups` (taglist) | `requiredExpression` | `=(recipient_users = null or count(recipient_users) = 0) and (email_addresses = null or email_addresses = "")` | extension: Required evaluator |
| `recipient_users` (taglist) | `requiredExpression` | `=(recipient_groups = null or count(recipient_groups) = 0) and (email_addresses = null or email_addresses = "")` | extension: Required evaluator |
| `email_addresses` (textarea) | `requiredExpression` | `=(recipient_groups = null or count(recipient_groups) = 0) and (recipient_users = null or count(recipient_users) = 0)` | extension: Required evaluator |
| `message` (textarea) | `validate.required` | `true` | stock Form.js |
| `message` (textarea) | `readonly (FEEL)` | `=current_processors != null and (some g in current_processors satisfies starts with(g, "VENDOR_"))` | stock Form.js (`useReadonly`); the source's Readonly evaluator also reads this legacy slot |
| `customer_reference` (textfield) | `readonly (FEEL)` | `=creator_main_group = "service_desk"` | stock Form.js (`useReadonly`); the source's Readonly evaluator also reads this legacy slot |

## What the rules do

Each cell is the raw result of the rule for that data, run on the FEEL engine inside Form.js. For `hide`, `true` means hidden; for `required` / `readonly`, `true` means on; `persistent` `true` means the value is submitted even when hidden.

| Data | recipient_groups · required | recipient_users · required | email_addresses · required |
|---|---|---|---|
| `{}` | `true` | `true` | `true` |
| `{"recipient_groups":["service_desk"]}` | `true` | `false` | `false` |
| `{"email_addresses":"someone@example.com"}` | `false` | `false` | `true` |
| `{"recipient_users":[],"email_addresses":""}` | `true` | `true` | `true` |

| Data | message · readonly | customer_reference · readonly |
|---|---|---|
| `{"current_processors":["SERVICE_DESK","VENDOR_A"],"creator_main_group":"service_desk"}` | `true` | `true` |
| `{"current_processors":["SERVICE_DESK"],"creator_main_group":"network_ops"}` | `false` | `false` |
| `{"current_processors":null}` | `false` | `false` |

## Notes

- `requiredExpression` is an extension key; stock Form.js ignores it. With the Required evaluator, the asterisk and the submit error follow the rules.
- The read-only rules sit in the stock `readonly` key as FEEL (`readonly: "=…"`), which stock Form.js evaluates. The source's Readonly evaluator also reads this legacy slot.
- `current_processors` and `creator_main_group` are host values, not fields; the host must provide them as data or through the context. The Field Guide's public name for the first is `assigned_groups` (see `decision/naming-and-privacy`).
- The vendor rule uses `some g in … satisfies starts with(g, "VENDOR_")`. `contains()` on a list works only for one element (see `reference/feel-traps`, trap 3).
