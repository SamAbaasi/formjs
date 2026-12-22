---
id: article/20-async-autofill-caching
title: "Async AutoFill With Caching: Filling Form Fields From External APIs at Runtime"
kind: article
status: article-differs-source-wins
order: 20
topic: "Components & data"
summary: "Async record autofill (watch a source field, reset dependents, fetch, cache, condition, populate options), with corrections on the cache, stale responses, the changed handler and the separate API autofill hook."
keywords: ["article 20", "autofill", "record autofill", "cache", "async", "stale response", "watch map", "populateOptions", "useFormLogicEngine"]
sources:
  - type: article
    ref: "Article 20: Async AutoFill With Caching: Filling Form Fields From External APIs at Runtime (series \"Extending bpmn-io Form-JS Beyond Its Limits\", part 20)"
    url: https://dev.to/samabaasi/async-autofill-with-caching-filling-form-fields-from-external-apis-at-runtime-2pdj
    note: "checked against the published text on 2026-12-21: the same apart from neutral names; screenshots of the author's production editor are left out"
  - type: review
    ref: "Article-vs-source review (Field Guide working notes), §2 A20"
  - type: decision
    ref: "Field Guide blueprint §8 (Articles → lessons), article 20"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L1-L1063"
  - type: source
    ref: "src/formjs/logics/useFormLogicEngine.ts#L1-L235"
  - type: source
    ref: "src/formjs/logics/LogicEngine.md#L1-L658"
related: [reference/autofill, reference/evaluator-record-autofill, reference/events]
---

# Async AutoFill With Caching: Filling Form Fields From External APIs at Runtime

> **Corrections from the source**
>
> The source code (`src/formjs`, form-js 1.21.2) wins where this article differs. The article text below is unchanged apart from neutral names.
>
> 1. **Article:** The cache prevents duplicate requests. **Source:** The cache stores resolved values, not in-flight promises, so concurrent calls are not de-duplicated, and there is no stale-response guard. (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L14`; `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L294-L295`)
> 2. **Article:** The `changed` handler passes the keys that changed. **Source:** It passes every data key as "changed" (`Object.keys(event.data)`). `_evaluating` is released 100 ms after the promises settle. (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L42-L51`; `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L244-L249`)
> 3. **Not in the article:** Whether the `current_record` behaviour runs. **Source:** Only `another_record` fields enter the watch map, so the `current_record` behaviour is never reached at runtime. (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L36`; `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L181-L210`)
> 4. **Not in the article:** API autofill. **Source:** The separate API autofill (`autoFillLogic`) runs in a host React hook, matches `filterBy === "=" + changedKey` as a string, shows loading by rewriting the description and re-importing the schema, and has no cache or stale guard. (`src/formjs/logics/useFormLogicEngine.ts#L95`; `src/formjs/logics/useFormLogicEngine.ts#L145-L156`; `src/formjs/logics/useFormLogicEngine.ts#L195`)
>
> Reference: `reference/autofill`, `reference/evaluator-record-autofill`, `reference/events`. Taught in lessons 55 (Record AutoFill: watch, map, fill), 56 (Cache, cancel and stale responses) — see `guide/curriculum`.

> *Names neutralised: the original domain word is written "record" (code included, e.g. `RecordAutoFillEvaluator`, `record.context.set`); the original identifiers appear only in the source refs; a few words were reworded for the privacy filter or to avoid loading remote images.*

*Part 20 of the series: "Extending bpmn-io Form-JS Beyond Its Limits"*

---

A form has a "Related Record" dropdown. When the user selects a record, five fields in the current form should auto-populate with data from that record: the assignee, the due date, the priority, the category, and a free-text description. The data lives in an external API. The fields that should be populated depend on configuration set by the form designer in the properties panel.

This is record auto-fill. The form designer configures which field watches which record dropdown. The runtime evaluator watches for changes, fetches the right data, and writes it into the dependent fields.

Building this correctly means solving four distinct problems simultaneously:

1. **The watcher map** — scan the schema once to know which fields watch which others
2. **The reset problem** — when the record selection changes, clear stale data before fetching fresh data
3. **The cache** — avoid redundant API calls when multiple fields watch the same record
4. **Async evaluation** — FEEL conditions that need record data to evaluate, then async field population

This article documents all four.

---

## The Problem

Form-JS's evaluators, as described in Article 8, run on the `changed` event and operate synchronously. `BindingEvaluator` reads a FEEL expression from the schema, evaluates it against form data, and writes the result back — all synchronously, all within the 10ms debounce window.

Auto-fill from an external API is fundamentally different. You can't synchronously fetch from an API. The sequence is:

1. User selects record #12345
2. `changed` fires
3. Detect that the record selection changed
4. Reset dependent fields (clear stale data)
5. Fetch record variables from API (async — could take 100-500ms)
6. Process the response
7. Evaluate FEEL conditions (if configured)
8. Format values for each field type
9. Write results to form data

Steps 5-9 are async. The evaluator cannot block the `changed` event handler while waiting. It needs to be async and handle its own lifecycle.

---

## What I Tried First

My first attempt was a simple `changed` handler that fetched and wrote:

```javascript
// ❌ Attempt 1: Simple fetch on changed
this._eventBus.on('changed', async (event) => {
  const data = event.data || {};
  const recordId = data[watchedFieldKey];
  if (!recordId) return;

  const recordData = await fetchRecordData(recordId);
  const fieldValue = recordData.variables.find(v => v.name === 'assignee')?.value;

  this._form._setState({
    data: { ...data, assignee: fieldValue }
  });
});
```

This works for one field, one record dropdown, and no condition evaluation. It breaks immediately when:

- Two fields watch the same record dropdown — you need two fetches to happen, and you might fetch twice for the same record
- The user changes the record selection quickly — the first fetch resolves after the second has already started, overwriting the correct data with stale data
- The form has 5 dependent fields — you're doing 5 separate API calls for the same record

The correct approach needs a watcher map (know what to update when each field changes), caching (don't fetch the same record twice), and atomic execution (don't let a stale fetch overwrite a newer one).

---

## The Architecture: Four Components

```plaintext
RecordAutoFillEvaluator
├── _watchedFields: Map<fieldKey, Component[]>
│     Built on form.init — maps each watched field to its dependents
│
├── _previousRecordIds: Map<fieldKey, recordId>
│     Tracks last-seen record ID per watcher — detects record changes
│
├── _recordDataCache: Map<cacheKey, data>
│     Two-strategy cache:
│     Key: recordId → variables data
│     Key: full_${recordId} → complete record data
│
└── evaluateChangedFields(changedKeys): Promise<void>
      Called when changed fires with the list of changed field keys
```

---

## Stage 1: The Watcher Map

The watcher map is built once on `form.init` by scanning the schema. It maps each watched field key to the list of components that depend on it:

```javascript
_buildWatchMap() {
  this._watchedFields.clear();

  if (!this._form?._state?.schema) {
    console.warn('[RecordAutoFillEvaluator] No schema available');
    return;
  }

  const schema = this._form._state.schema;
  const components = this._getAllComponents(schema.components || []);

  components.forEach((component) => {
    if (!component.key) return;

    const config = component.recordAutoFillLogic;
    if (!config) return;

    // ✅ Only 'another_record' mode uses the watcher map
    // 'current_record' mode reads from existing form data directly
    if (config.behavior !== 'another_record' || !config.recordFieldKey) return;

    // The recordFieldKey might be a FEEL expression: "=selectedRecord"
    // Strip the leading = to get the actual field key
    let watchKey = config.recordFieldKey;
    if (watchKey.startsWith('=')) {
      watchKey = watchKey.substring(1).trim();
    }

    // Add this component to the list of dependents for watchKey
    if (!this._watchedFields.has(watchKey)) {
      this._watchedFields.set(watchKey, []);
    }
    this._watchedFields.get(watchKey).push(component);
  });
}
```

After `_buildWatchMap` runs, `_watchedFields` looks like:

```javascript
Map {
  'selected_record' → [
    { key: 'assignee', recordAutoFillLogic: { behavior: 'another_record', fieldName: 'task_assignee', ... } },
    { key: 'due_date', recordAutoFillLogic: { behavior: 'another_record', fieldName: 'due_date', ... } },
    { key: 'priority', recordAutoFillLogic: { behavior: 'another_record', fieldName: 'priority_level', ... } }
  ],
  'linked_record' → [
    { key: 'vendor_name', recordAutoFillLogic: { behavior: 'another_record', fieldName: 'vendor', ... } }
  ]
}
```

When `changed` fires, the evaluator checks if any changed field key is in `_watchedFields`:

```javascript
this._eventBus.on('changed', (event) => {
  if (!this._initialized || this._evaluating) return;

  const changedData = event.data || {};
  const changedKeys = Object.keys(changedData);

  setTimeout(() => {
    if (!this._evaluating) {
      this.evaluateChangedFields(changedKeys);
    }
  }, 10);
});
```

### When to Rebuild the Watcher Map

The watcher map must be rebuilt when the schema changes — specifically when the form designer changes `recordAutoFillLogic` configuration in the editor. The `propertiesPanel.updated` event signals this:

```javascript
this._eventBus.on('propertiesPanel.updated', () => {
  if (!this._initialized || this._evaluating) return;
  setTimeout(() => {
    if (!this._evaluating) this._buildWatchMap();
  }, 50);
});
```

---

## Stage 2: The Reset Pattern

When the user changes the selected record from #12345 to #67890, the dependent fields should be cleared before the new record's data is fetched. Without this reset, there's a window where the fields show #12345's data while #67890's data is loading.

`_previousRecordIds` tracks the last-seen record ID for each watched field:

```javascript
async evaluateChangedFields(changedKeys) {
  if (!changedKeys || changedKeys.length === 0) return;

  this._evaluating = true;

  try {
    const data = this._form._state.data || {};
    const updates = {};
    const evaluationPromises = [];
    const componentKeys = [];

    changedKeys.forEach((changedKey) => {
      const dependentComponents = this._watchedFields.get(changedKey);
      if (!dependentComponents?.length) return;

      // ✅ Extract the record ID from the current selection
      const currentRecordId = this._extractRecordId(data[changedKey]);
      const previousRecordId = this._previousRecordIds.get(changedKey);

      // ✅ If the record changed, reset all dependent fields
      if (previousRecordId !== currentRecordId) {
        this._resetDependentFields(changedKey, data);
        this._previousRecordIds.set(changedKey, currentRecordId);
      }

      // ✅ Only fetch if there's a valid record to fetch from
      if (currentRecordId) {
        dependentComponents.forEach((component) => {
          componentKeys.push(component.key);
          evaluationPromises.push(
            this._evaluateRecordAutoFill(component, data)
          );
        });
      }
    });

    // ✅ Run all fetches concurrently
    if (evaluationPromises.length > 0) {
      const results = await Promise.all(evaluationPromises);

      results.forEach((result, index) => {
        if (result !== null && result !== undefined) {
          updates[componentKeys[index]] = result;
        }
      });

      if (Object.keys(updates).length > 0) {
        const currentData = this._form._state.data || {};
        this._form._setState({ data: { ...currentData, ...updates } });
      }
    }
  } catch (err) {
    console.error('[RecordAutoFillEvaluator] Error:', err);
  } finally {
    // ✅ Delay release to prevent rapid re-evaluation
    setTimeout(() => {
      this._evaluating = false;
    }, 100);
  }
}
```

**`_extractRecordId`** handles two forms of record selection — a plain string ID or an object with a `record_id` property:

```javascript
_extractRecordId(recordSelection) {
  if (!recordSelection) return null;
  if (typeof recordSelection === 'string') return recordSelection;
  if (recordSelection.record_id) return recordSelection.record_id;
  return null;
}
```

**`_resetDependentFields`** clears all fields that depend on the changed watcher:

```javascript
_resetDependentFields(watchedFieldKey, data) {
  const dependentComponents = this._watchedFields.get(watchedFieldKey) || [];
  const updates = {};

  dependentComponents.forEach(component => {
    updates[component.key] = null;
  });

  if (Object.keys(updates).length > 0) {
    const newData = { ...data, ...updates };
    this._form._setState({ data: newData });
  }
}
```

The reset happens synchronously before any async fetch starts. This ensures the UI clears immediately when the user changes their record selection, then populates progressively as each field's fetch completes.

---

## Stage 3: The Two-Cache Strategy

Every field that watches the same record dropdown will fetch data for the same record. Without caching, three dependent fields trigger three identical API calls. With caching, the first call fetches and stores; the other two read from the cache.

The cache uses two key strategies because there are two different endpoints with two different data shapes:

```javascript
// The cache Map
// _recordDataCache: Map<cacheKey, data>

// Strategy 1: Variables endpoint
// Key: recordId (e.g., "12345")
// Value: response from /workflow-engine/records/business-number/{id}/variables/
// Shape: { data: { variables: [{name, value, ...}] } }

// Strategy 2: Full record endpoint
// Key: `full_${recordId}` (e.g., "full_12345")
// Value: response from /workflow-engine/records/{id}
// Shape: { record: {...}, variables: [{name, latest_value, ...}] }
```

**Why two endpoints?** The variables endpoint (`/variables/`) gives a list of variable names and values — exactly what you need to populate a field with `= assignee → form_field`. But for condition evaluation (`= status = "active" and priority = "High"`), you need the record's own properties (status, priority, etc.), not just its variables. The full record endpoint gives both.

The fetch methods:

```javascript
// Fetch variables for field population
async _fetchRecordData(recordId) {
  // ✅ Check cache first
  if (this._recordDataCache.has(recordId)) {
    return this._recordDataCache.get(recordId);
  }

  try {
    const data = await deploymentClient.get(
      `/workflow-engine/records/business-number/${recordId}/variables/`
    );

    // ✅ Store in cache before returning
    this._recordDataCache.set(recordId, data);
    return data;
  } catch (err) {
    console.error(`[RecordAutoFillEvaluator] Failed to fetch record ${recordId}:`, err);
    return null;
  }
}

// Fetch full record data for condition evaluation
async _fetchFullRecordData(recordId) {
  const cacheKey = `full_${recordId}`;

  // ✅ Check cache with different key
  if (this._recordDataCache.has(cacheKey)) {
    return this._recordDataCache.get(cacheKey);
  }

  try {
    const response = await deploymentClient.get(
      `/workflow-engine/records/${recordId}`
    );
    const recordData = response?.data || response;

    // ✅ Store with full_ prefix key
    this._recordDataCache.set(cacheKey, recordData);
    return recordData;
  } catch (err) {
    console.error(`[RecordAutoFillEvaluator] Failed to fetch full record ${recordId}:`, err);
    return null;
  }
}
```

**Cache invalidation:** The cache is cleared when the evaluator detects a new record selection. `_resetDependentFields` clears the form fields; `clearCache()` clears the cached data:

```javascript
clearCache() {
  this._recordDataCache.clear();
  this._previousRecordIds.clear();
}
```

This is deliberately aggressive — clearing everything on any record change. A more sophisticated cache could expire individual entries. In practice, record data doesn't change during the user's form-filling session, so the cache hit rate is high and the cost of clearing is low.

---

## Stage 4: Context Enrichment for Condition Evaluation

Some auto-fill configurations have conditions: "fill this field only if the record's status is active." The condition is a FEEL expression (`= status = "active"`) that references record data not present in form data.

Evaluating this condition requires building an enriched context — form data plus record data:

```javascript
async _evaluateCondition(conditionExpr, data) {
  if (!conditionExpr) return true; // No condition = always fill

  try {
    const recordId = this._getCurrentRecordId();

    let evaluationContext = { ...data }; // ✅ Start with form data

    if (recordId) {
      // ✅ Fetch full record data (with caching)
      const recordData = await this._fetchFullRecordData(recordId);

      if (recordData?.record) {
        const flattenedRecord = {};

        // ✅ Flatten record properties
        Object.entries(recordData.record).forEach(([key, value]) => {
          // Skip undefined or invalid keys
          if (key === 'undefined' || key.startsWith('undefined_')) return;

          // ✅ Form data takes priority — only add if not already in context
          if (!(key in evaluationContext) || evaluationContext[key] == null) {
            flattenedRecord[key] = value;
          }
        });

        evaluationContext = {
          ...evaluationContext,
          ...flattenedRecord
        };

        // ✅ Add variables to context
        if (Array.isArray(recordData.variables)) {
          recordData.variables.forEach(variable => {
            // Form data still takes priority
            if (!(variable.name in evaluationContext)) {
              evaluationContext[variable.name] = variable.latest_value;
            }
          });
        }

        // ✅ Add nested objects for advanced expressions
        // = record.status = "active" (nested access)
        evaluationContext.record = recordData.record;
        evaluationContext.variables = recordData.variables;
      }
    }

    const result = this.evaluateFeel(conditionExpr, evaluationContext);
    return !!result;

  } catch (err) {
    console.error('[RecordAutoFillEvaluator] Error evaluating condition:', err);
    return false; // Condition evaluation failure → don't fill
  }
}
```

**Priority rules for context values:**

1. **Form data** — highest priority, always wins. If the form has a field named `status` with value `"pending"`, FEEL expressions see `status = "pending"` even if the record also has a property called `status`.
2. **Record properties** — flat properties from the record object, added only if not in form data.
3. **Record variables** — variables from the variables list, added only if not in form data or record properties.
4. **Nested objects** — `record` and `variables` are available as nested objects for advanced expressions.

This priority order prevents record data from accidentally overriding form data that the user has explicitly entered.

---

## Stage 5: Per-Component Evaluation

Each dependent component is evaluated independently, asynchronously:

```javascript
async _evaluateRecordAutoFill(component, data) {
  const config = component.recordAutoFillLogic;
  if (!config) return null;

  try {
    // ✅ Evaluate condition first (if configured)
    if (config.condition) {
      const conditionResult = await this._evaluateCondition(config.condition, data);
      if (!conditionResult) {
        return null; // Condition failed — don't fill this field
      }
    }

    if (config.behavior === 'current_record') {
      return this._evaluateCurrentRecord(config, data);
    } else if (config.behavior === 'another_record') {
      return await this._evaluateAnotherRecord(config, data, component);
    }
  } catch (err) {
    console.error(`[RecordAutoFillEvaluator] Error evaluating ${component.key}:`, err);
    return null;
  }

  return null;
}
```

**Current record mode** — reads from existing form data:

```javascript
_evaluateCurrentRecord(config, data) {
  const fieldNameExpr = config.currentRecordFieldName;
  if (!fieldNameExpr) return null;

  try {
    // The FEEL expression gives us a field name
    // e.g., "=assignee_field" evaluates to "assignee_field"
    // Then we read data["assignee_field"]
    const fieldName = this.evaluateFeel(fieldNameExpr, data);
    if (fieldName && data[fieldName] !== undefined) {
      return data[fieldName];
    }
  } catch (err) {
    console.error('[RecordAutoFillEvaluator] Error in current record mode:', err);
  }

  return null;
}
```

**Another record mode** — fetches from API:

```javascript
async _evaluateAnotherRecord(config, data, component) {
  const { recordFieldKey, recordType, recordPhase, fieldName, populateOptions } = config;

  if (!recordFieldKey || !recordType || !recordPhase || !fieldName) {
    return null; // Incomplete configuration
  }

  // Get the field key from the FEEL expression
  let watchFieldKey = recordFieldKey;
  if (watchFieldKey.startsWith('=')) {
    watchFieldKey = watchFieldKey.substring(1).trim();
  }

  const recordSelection = data[watchFieldKey];
  if (!recordSelection) return null;

  const recordId = this._extractRecordId(recordSelection);
  if (!recordId) return null;

  // ✅ Fetch variables (cached)
  const recordData = await this._fetchRecordData(recordId);
  if (!recordData) return null;

  const variables = recordData.data.variables || [];
  const variable = variables.find(v => v.name === fieldName);

  if (!variable) {
    console.warn(`[RecordAutoFillEvaluator] Variable "${fieldName}" not found in record ${recordId}`);
    return null;
  }

  let value = variable.value;

  // Handle special empty string sentinel
  if (value === '!emptyString!') value = '';

  // ✅ Populate options mode — different from setting a value
  if (populateOptions && ['dropdown', 'checklist', 'radio'].includes(component.type)) {
    this._populateComponentOptions(component, value);
    return null; // Don't set a value — options are populated instead
  }

  // ✅ Format the value for this component's type
  return this._formatValueForComponent(value, component);
}
```

---

## The `populateOptions` Mode

When `populateOptions` is true, instead of setting a field's value, the evaluator replaces the field's options list with data from the record. This is used when the record contains a list of allowed values for a dropdown:

```javascript
_populateComponentOptions(component, values) {
  // Normalize values to array
  if (!Array.isArray(values)) {
    if (typeof values === 'string') {
      try {
        values = JSON.parse(values);
      } catch {
        values = [values];
      }
    } else {
      values = [values];
    }
  }

  // Convert to label/value pairs
  const options = values.map(value => ({
    label: this._formatLabel(value),
    value: String(value)
  }));

  // Update the component's config based on its type
  if (component.type === 'dropdown') {
    if (component.dropdown_config) {
      component.dropdown_config.static_values = options;
      component.dropdown_config.data_source = 'manual';
    }
  } else if (component.type === 'checklist' || component.type === 'radio') {
    component.values = options;
  }

  // ✅ Update the schema to persist the change
  this._updateComponentInSchema(component.id, component.type === 'dropdown'
    ? { dropdown_config: component.dropdown_config }
    : { values: options }
  );

  // ✅ Signal that the field was updated
  this._eventBus.fire('field.updated', { field: component });
}

_formatLabel(value) {
  return String(value)
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  // "active_status" → "Active Status"
}
```

---

## The Format-by-Type System

Different field types expect different value shapes. A raw string from the record API might need to be converted to a number, an array, a Date, or left as-is depending on the target field type:

```javascript
_formatValueForComponent(value, component) {
  const type = component.type;

  if (value === null || value === undefined || value === '') return null;

  switch (type) {
    case 'textfield':
    case 'textarea':
      // Strings stay as strings
      return value;

    case 'number':
      // Convert string to number
      if (typeof value === 'string') {
        const num = Number(value);
        return isNaN(num) ? value : num;
      }
      return value;

    case 'dropdown': {
      const dropdownConfig = component.dropdown_config;
      const isMulti = dropdownConfig?.is_multi || false;

      if (isMulti) {
        // Multi-select expects an array
        if (Array.isArray(value)) return value;
        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) return parsed;
          } catch {
            // Not JSON — try comma-separated
            return value.split(',').map(v => v.trim()).filter(Boolean);
          }
        }
        return [value]; // Wrap single value in array
      } else {
        // Single select expects a string
        if (Array.isArray(value)) return value.length > 0 ? value[0] : null;
        return String(value);
      }
    }

    case 'checkbox':
      // Checkboxes expect boolean
      if (typeof value === 'boolean') return value;
      if (value === 'true' || value === '1') return true;
      if (value === 'false' || value === '0') return false;
      return !!value;

    case 'checklist':
    case 'taglist':
      // List fields expect arrays
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          if (Array.isArray(parsed)) return parsed;
        } catch {
          return value.split(',').map(v => v.trim()).filter(Boolean);
        }
      }
      return [value];

    case 'datetime':
    case 'date':
    case 'time':
      // DateTime fields expect specific string formats
      if (typeof value === 'string') {
        // "2024-01-15 10:30:00" → process by subtype
        if (value.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)) {
          const date = new Date(value.replace(' ', 'T'));

          if (type === 'date') {
            return date.toISOString().split('T')[0]; // "2024-01-15"
          } else if (type === 'time') {
            return date.toTimeString().split(' ')[0]; // "10:30:00"
          } else {
            return value; // Keep datetime as-is
          }
        }

        // Already in correct format
        if (value.match(/^\d{4}-\d{2}-\d{2}$/)) return value;
      }
      return value;

    case 'fileupload':
      // File upload expects array of file objects
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];

    default:
      console.warn(`[RecordAutoFillEvaluator] Unknown component type: ${type}`);
      return value;
  }
}
```

The `dropdown` case validates that the formatted value exists in the component's static options before returning it — if the record has a value that's not in the dropdown's option list, returning it would cause the dropdown to show an invalid selection:

```javascript
// After formatting, validate dropdown value
if (component.type === 'dropdown' && !this._isValidDropdownValue(formattedValue, component)) {
  console.warn(
    `[RecordAutoFillEvaluator] Value "${formattedValue}" not in dropdown options for ${component.key}`
  );
  return null; // Don't set an invalid value
}
```

```javascript
_isValidDropdownValue(value, component) {
  const config = component.dropdown_config;
  if (!config || config.data_source !== 'manual' || !config.static_values) {
    return true; // Can't validate dynamic dropdowns — assume valid
  }

  const validValues = config.static_values.map(opt => opt.value);

  if (config.is_multi && Array.isArray(value)) {
    return value.every(v => validValues.includes(v));
  }

  return validValues.includes(value);
}
```

---

## The Complete Evaluator Structure

Putting it all together, the evaluator's lifecycle:

```javascript
export class RecordAutoFillEvaluator {
  constructor(eventBus, form) {
    this._eventBus = eventBus;
    this._form = form;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;
    this._recordDataCache = new Map();
    this._watchedFields = new Map();
    this._previousRecordIds = new Map();
    this._currentRecordContext = null;

    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn('[RecordAutoFillEvaluator] FEEL engine unavailable');
    }

    // ✅ Build watcher map on init
    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this._buildWatchMap(), 50);
    });

    // ✅ Receive record context from outside the form
    this._eventBus.on('record.context.set', (event) => {
      this._currentRecordContext = event;
    });

    // ✅ Evaluate when data changes — only if watched fields changed
    this._eventBus.on('changed', (event) => {
      if (!this._initialized || this._evaluating) return;

      const changedData = event.data || {};
      const changedKeys = Object.keys(changedData);

      // ✅ Only proceed if a watched field is in the changed keys
      const hasWatchedChange = changedKeys.some(key => this._watchedFields.has(key));
      if (!hasWatchedChange) return;

      setTimeout(() => {
        if (!this._evaluating) {
          this.evaluateChangedFields(changedKeys);
        }
      }, 10);
    });

    // ✅ Rebuild watcher map when schema changes
    this._eventBus.on('propertiesPanel.updated', () => {
      if (!this._initialized || this._evaluating) return;
      setTimeout(() => {
        if (!this._evaluating) this._buildWatchMap();
      }, 50);
    });
  }

  clearCache() {
    this._recordDataCache.clear();
    this._previousRecordIds.clear();
  }
}

RecordAutoFillEvaluator.$inject = ['eventBus', 'form'];
```

The `hasWatchedChange` optimization is important. Without it, every `changed` event — including those triggered by the evaluator itself writing auto-fill values — triggers another evaluation pass. The watcher map check ensures the evaluator only runs when a field that has dependents actually changed.

---

## The `_updateComponentInSchema` Utility

When `populateOptions` mode updates a component's options, the change must be persisted to the schema — otherwise the next render will revert to the old options:

```javascript
_updateComponentInSchema(componentId, updates) {
  const schema = this._form._state.schema;
  if (!schema?.components) return;

  const component = this._findComponentInSchema(schema.components, componentId);
  if (component) {
    Object.assign(component, updates);
    // ✅ Trigger re-render with shallow clone
    this._form._setState({ schema: { ...schema } });
  }
}

_findComponentInSchema(components, componentId) {
  for (const component of components) {
    if (component.id === componentId) return component;
    if (component.type === 'group' && Array.isArray(component.components)) {
      const found = this._findComponentInSchema(component.components, componentId);
      if (found) return found;
    }
  }
  return null;
}
```

---

## The Tradeoffs

**The cache has no expiration.** Record data cached at the start of the form session is used for the entire session. If the record is changed by another user while the form is open, the form shows stale data. The `clearCache()` method handles explicit invalidation (called when the record selection changes), but there's no time-based expiration. For records that change frequently during a session, this is a real problem. A TTL-based cache would require more complexity:

```javascript
_recordDataCache = new Map(); // key → { data, timestamp }

const MAX_AGE_MS = 30 * 1000; // 30 seconds

_getCached(key) {
  const entry = this._recordDataCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > MAX_AGE_MS) {
    this._recordDataCache.delete(key);
    return null;
  }
  return entry.data;
}
```

**`Promise.all` for concurrent evaluation has no cancellation.** When the user changes the record selection, `_resetDependentFields` clears the fields and `_previousRecordIds` updates. But if `evaluateChangedFields` is already running from a previous selection, its `Promise.all` continues in the background. When it resolves, it might write stale data. The `_evaluating` flag prevents a new evaluation from starting, but doesn't cancel the in-flight one.

The fix is a generation counter on the evaluation cycle (similar to the React root generation counter from Article 9):

```javascript
this._evaluationGeneration = 0;

async evaluateChangedFields(changedKeys) {
  this._evaluating = true;
  const currentGeneration = ++this._evaluationGeneration;

  try {
    // ... evaluation ...

    // Before writing results:
    if (currentGeneration !== this._evaluationGeneration) {
      return; // A newer evaluation started — discard our results
    }

    this._form._setState({ data: { ...currentData, ...updates } });
  } finally {
    setTimeout(() => { this._evaluating = false; }, 100);
  }
}
```

**The `_formatValueForComponent` datetime conversion is timezone-sensitive.** Converting `"2024-01-15 10:30:00"` to a `Date` via `new Date(value.replace(' ', 'T'))` uses local time (no timezone suffix). If the record's datetime is stored in UTC and the user's browser is in a different timezone, the converted date will be offset. Article 17 covers this problem in depth for the DateTime field replacement.

---

## What Comes Next

`RecordAutoFillEvaluator` is the most complex evaluator in the system — async, cached, multi-endpoint, with condition evaluation and type formatting. It demonstrates how far the evaluator pattern from Article 8 can be extended while maintaining the same fundamental structure.

**Article 21** covers subclassing `Form` and `FormEditor` — the `CustomForm` and `CustomFormEditor` classes that bootstrap all evaluators, providers, and extensions into a deployable unit.

---

*This is Part 20 of "Extending bpmn-io Form-JS Beyond Its Limits." The series covers the complete architecture for production-grade Form-JS extensions — the documentation that doesn't exist yet.*

---

**Tags:** `camunda` `bpmn` `formjs` `async` `caching` `autofill` `feel` `runtime-evaluation` `javascript` `devex`
