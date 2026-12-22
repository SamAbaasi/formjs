// src/formjs/FeelRuntimeEvaluator/BindingEvaluator.js


import { evaluate } from "../FeelEngine";

export class BindingEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;

    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn('%c[BindingEvaluator] ⚠️ FEEL engine not available, using JS fallback', 'color: #FF9800', err);
    }

    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this.evaluateAll(), 50);
    });

    this._eventBus.on('changed', () => {
      if (!this._initialized || this._evaluating) {
        return;
      }
      setTimeout(() => {
        if (!this._evaluating) {
          this.evaluateAll();
        }
      }, 10);
    });
    
    // ✅ Listen for dropdown label selections
if (typeof document !== 'undefined') {
  document.addEventListener('dropdown:labelSelected', (event) => {
    const { fieldKey, value, label } = event.detail;  // ✅ Changed from fieldName to fieldKey
    
    // ✅ Add safety check
    if (!fieldKey) {
      console.error('❌ [BindingEvaluator] Received dropdown:labelSelected with undefined fieldKey:', event.detail);
      return;
    }
    
    // Store label alongside value
    const currentData = this._form._state?.data || {};
    const newData = {
      ...currentData,
      [fieldKey]: value,  // ✅ Now using fieldKey
      [`${fieldKey}_label`]: label
    };
    
    this._form._setState({ data: newData });
  });
}
  }

  // Helper to recursively collect all components including nested ones in groups
  _getAllComponents(components = []) {
    const allComponents = [];
    
    for (const component of components) {
      allComponents.push(component);
      
      // If component is a group with nested components, recursively collect them
      if (component.type === 'group' && Array.isArray(component.components)) {
        allComponents.push(...this._getAllComponents(component.components));
      }
    }
    
    return allComponents;
  }

  evaluateAll() {
    if (!this._form || !this._form._state) {
      console.warn('[BindingEvaluator] 🚫 No form or state available');
      return;
    }

    this._evaluating = true;

    try {
      const schema = this._form._state.schema;
      const data = this._form._state.data || {};
      const components = this._getAllComponents(schema?.components || []);

      // Regular field bindings
      const componentsWithExpressions = components.filter(c => c.feelExpression && c.key);
      
      // ✅ Dropdown config bindings
      const dropdownsWithConfigBindings = components.filter(c => 
        c.type === 'dropdown' && 
        c.dropdown_config && 
        this._hasBindableConfigFields(c.dropdown_config)
      );

      // ✅ Dropdowns with conditional rules
      const dropdownsWithConditionalRules = components.filter(c =>
        c.type === 'dropdown' &&
        c.dropdown_config?.conditional_rules &&
        Array.isArray(c.dropdown_config.conditional_rules) &&
        c.dropdown_config.conditional_rules.length > 0
      );

      // ✅ Radios with conditional rules
      const radiosWithConditionalRules = components.filter(c =>
        c.type === 'radio' &&
        c.radio_config?.conditional_rules &&
        Array.isArray(c.radio_config.conditional_rules) &&
        c.radio_config.conditional_rules.length > 0
      );

      // ✅ Checklists with conditional rules
      const checklistsWithConditionalRules = components.filter(c =>
        c.type === 'checklist' &&
        c.checklist_config?.conditional_rules &&
        Array.isArray(c.checklist_config.conditional_rules) &&
        c.checklist_config.conditional_rules.length > 0
      );

      if (componentsWithExpressions.length === 0 && 
          dropdownsWithConfigBindings.length === 0 &&
          dropdownsWithConditionalRules.length === 0 &&
          radiosWithConditionalRules.length === 0 &&
          checklistsWithConditionalRules.length === 0) {
        this._evaluating = false;
        return;
      }

      const updates = {};
      let hasChanges = false;

      // Evaluate regular field bindings
      componentsWithExpressions.forEach((component) => {
        const expr = component.feelExpression;
        const key = component.key;

        // Latest Binding owns this field — do not run Binding (no effect on other fields)
        if (
          typeof component.latestBindingExpression === 'string' &&
          component.latestBindingExpression.trim().length > 0
        ) {
          return;
        }

        try {
          const rawResult = this.evaluateFeel(expr, data);
          const result = this._normalizeBindingResult(component, rawResult);

          // Binding value data source: expression result becomes OPTIONS, not the field value
          if (
            component.type === 'dropdown' &&
            component.dropdown_config?.data_source === 'binding_value'
          ) {
            if (this._applyBindingValueOptions(component, result, data, updates)) {
              hasChanges = true;
            }
            return;
          }

          // undefined means evaluation failed — do not overwrite form data (avoids change loops)
          if (result === undefined) {
            return;
          }

          const currentValue = data[key];
                    
          if (currentValue !== result) {
            updates[key] = result;
            hasChanges = true;
          }
        } catch (err) {
          console.error(`  ❌ Error evaluating ${key}:`, err.message);
        }
      });

      // ✅ Evaluate dropdown config bindings
      dropdownsWithConfigBindings.forEach((component) => {
        const config = component.dropdown_config;
        const componentKey = component.key;
        
        // Fields that can contain FEEL expressions
        const bindableFields = [
          'hierarchical_parent_field_key',
          'source_field_key',
          'predefined_parent_field_key',
          'predefined_filter_key'
        ];

        bindableFields.forEach(fieldKey => {
          const expr = config[fieldKey];
          
          // Check if it's a FEEL expression (starts with =)
          if (expr && typeof expr === 'string' && expr.trim().startsWith('=')) {
            try {
              const result = this.evaluateFeel(expr, data);
              const currentValue = data[`${componentKey}_${fieldKey}`];
              
              if (currentValue !== result) {
                updates[`${componentKey}_${fieldKey}`] = result;
                hasChanges = true;
              }
            } catch (err) {
              console.error(`  ❌ Error evaluating ${componentKey}.${fieldKey}:`, err.message);
            }
          }
        });
      });

      // ✅ Evaluate conditional rules for dropdowns
      dropdownsWithConditionalRules.forEach((component) => {
        this._evaluateConditionalRulesForComponent(
          component,
          component.dropdown_config,
          component.dropdown_config.static_values || [],
          data,
          updates
        );
        hasChanges = true;
      });

      // ✅ Evaluate conditional rules for radios
      radiosWithConditionalRules.forEach((component) => {
        this._evaluateConditionalRulesForComponent(
          component,
          component.radio_config,
          component.values || [],
          data,
          updates
        );
        hasChanges = true;
      });

      // ✅ Evaluate conditional rules for checklists
      checklistsWithConditionalRules.forEach((component) => {
        this._evaluateConditionalRulesForComponent(
          component,
          component.checklist_config,
          component.values || [],
          data,
          updates
        );
        hasChanges = true;
      });

      if (hasChanges) {
        const newData = { ...data, ...updates };
        this._form._setState({ data: newData });
      }
    } catch (err) {
      console.error('[BindingEvaluator] ❌ Error:', err);
    } finally {
      this._evaluating = false;
    }
  }

  /**
   * Generic method to evaluate conditional rules for any component type
   * @param {Object} component - The form component (dropdown, radio, checklist)
   * @param {Object} config - The component's config object (dropdown_config, radio_config, etc)
   * @param {Array} staticOptions - The static options array
   * @param {Object} data - Current form data
   * @param {Object} updates - Updates object to modify
   */
  _evaluateConditionalRulesForComponent(component, config, staticOptions, data, updates) {
    const componentKey = component.key;
    const conditionalRules = config.conditional_rules || [];
    // Evaluate all conditional rules
    const matchingRules = [];
    const visibleOptionsSet = new Set();

    conditionalRules.forEach((rule, index) => {
      // Skip rules without condition
      if (!rule.condition || !rule.condition.trim()) {
        return;
      }

      try {
        // Evaluate the condition
        const result = this.evaluateFeel(rule.condition, data);
        const matches = !!result;

        if (matches) {
          matchingRules.push(rule);
          // Add visible options to the set
          (rule.visible_options || []).forEach(opt => visibleOptionsSet.add(opt));
        }
      } catch (err) {
        console.error(`❌ [BindingEvaluator] Error evaluating rule ${index + 1} for ${componentKey}:`, err.message);
      }
    });

    // Store the results in formData
    const conditionalVisibleOptionsKey = `${componentKey}_conditional_visible_options`;
    const conditionalMatchedKey = `${componentKey}_conditional_matched`;
    
    // Convert Set to Array for storage
    const visibleOptionsArray = Array.from(visibleOptionsSet);
    const hasMatches = matchingRules.length > 0;

    // Check if results changed
    const currentVisibleOptions = data[conditionalVisibleOptionsKey];
    const currentMatched = data[conditionalMatchedKey];

    const visibleOptionsChanged = JSON.stringify(currentVisibleOptions) !== JSON.stringify(visibleOptionsArray);
    const matchedChanged = currentMatched !== hasMatches;

    if (visibleOptionsChanged || matchedChanged) {
      updates[conditionalVisibleOptionsKey] = visibleOptionsArray;
      updates[conditionalMatchedKey] = hasMatches;
    }
  }

  /**
   * For dropdowns with data_source === 'binding_value':
   * turn Binding (feelExpression) result into option list stored at `${key}_binding_options`.
   * Does not copy the expression result into the field value.
   * @returns {boolean} whether updates were added
   */
  _applyBindingValueOptions(component, result, data, updates) {
    const key = component.key;
    const optionsKey = `${key}_binding_options`;
    const options = this._normalizeBindingOptions(result);
    const currentOptions = data[optionsKey];
    let changed = false;

    if (JSON.stringify(currentOptions) !== JSON.stringify(options)) {
      updates[optionsKey] = options;
      changed = true;
    }

    const validValues = new Set(options.map(opt => String(opt.value)));
    const currentValue = Object.prototype.hasOwnProperty.call(updates, key)
      ? updates[key]
      : data[key];
    const isMulti = !!component.dropdown_config?.is_multi;

    if (isMulti) {
      let arr = [];
      if (Array.isArray(currentValue)) {
        arr = currentValue;
      } else if (currentValue != null && currentValue !== '') {
        arr = [currentValue];
      }
      const filtered = arr.filter(v => validValues.has(String(v)));
      if (JSON.stringify(arr.map(String)) !== JSON.stringify(filtered.map(String))) {
        updates[key] = filtered;
        changed = true;
      }
    } else if (
      currentValue != null &&
      currentValue !== '' &&
      !validValues.has(String(currentValue))
    ) {
      updates[key] = null;
      changed = true;
    }

    return changed;
  }

  /**
   * Convert FEEL temporal / Date results into form field strings for date fields.
   * DateTime UI expects: datetime `YYYY-MM-DD HH:mm:ss`, date `YYYY-MM-DD`, time `HH:mm:ss`.
   */
  _normalizeBindingResult(component, result) {
    if (result === null || result === undefined || result === '') {
      return result;
    }

    const fieldType = component?.type;
    if (!['datetime', 'date', 'time'].includes(fieldType)) {
      return result;
    }

    const subtype = component.subtype || fieldType;
    return this._serializeTemporalForForm(result, subtype);
  }

  _serializeTemporalForForm(value, subtype = 'datetime') {
    const pad = (num) => String(num).padStart(2, '0');

    const formatParts = (year, month, day, hours, minutes, seconds) => {
      if (subtype === 'time') {
        return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
      }
      if (subtype === 'date') {
        return `${year}-${pad(month)}-${pad(day)}`;
      }
      return `${year}-${pad(month)}-${pad(day)} ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    };

    // feelin / Luxon DateTime
    if (value && typeof value === 'object' && value.isLuxonDateTime) {
      if (typeof value.toFormat === 'function') {
        if (subtype === 'time') return value.toFormat('HH:mm:ss');
        if (subtype === 'date') return value.toFormat('yyyy-MM-dd');
        return value.toFormat('yyyy-MM-dd HH:mm:ss');
      }

      const c = value.c;
      if (c) {
        return formatParts(c.year, c.month, c.day, c.hour || 0, c.minute || 0, c.second || 0);
      }
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return formatParts(
        value.getFullYear(),
        value.getMonth() + 1,
        value.getDate(),
        value.getHours(),
        value.getMinutes(),
        value.getSeconds()
      );
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();

      if (subtype === 'time' && /^\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
        return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
      }

      if (subtype === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return trimmed;
      }

      // Already form datetime format
      if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
        return subtype === 'date' ? trimmed.slice(0, 10) : trimmed;
      }

      // ISO / offset datetime → form string
      const isoMatch = trimmed.match(
        /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?/
      );
      if (isoMatch) {
        const [, y, m, d, hh, mm, ss = '00'] = isoMatch;
        return formatParts(Number(y), Number(m), Number(d), Number(hh), Number(mm), Number(ss));
      }

      return trimmed;
    }

    return value;
  }

  /**
   * Normalize Binding result into [{ label, value }] options.
   */
  _normalizeBindingOptions(result) {
    if (result === null || result === undefined || result === '') {
      return [];
    }

    let values = result;

    if (!Array.isArray(values)) {
      if (typeof values === 'string') {
        try {
          const parsed = JSON.parse(values);
          values = Array.isArray(parsed) ? parsed : [values];
        } catch {
          values = [values];
        }
      } else {
        values = [values];
      }
    }

    const options = [];
    const seen = new Set();

    values.forEach((item) => {
      if (item === null || item === undefined || item === '') {
        return;
      }

      let label;
      let value;

      if (typeof item === 'object') {
        label = item.label ?? item.name ?? item.value;
        value = item.value ?? item.name ?? item.label;
        if (label === undefined || value === undefined) {
          return;
        }
        label = String(label);
        value = String(value);
      } else {
        label = String(item);
        value = String(item);
      }

      if (seen.has(value)) {
        return;
      }
      seen.add(value);
      options.push({ label, value });
    });

    return options;
  }

  // ✅ Check if dropdown_config has bindable fields with FEEL expressions
  _hasBindableConfigFields(config) {
    if (!config) return false;
    
    const bindableFields = [
      'hierarchical_parent_field_key',
      'source_field_key',
      'predefined_parent_field_key',
      'predefined_filter_key'
    ];
    
    return bindableFields.some(field => {
      const value = config[field];
      return value && typeof value === 'string' && value.trim().startsWith('=');
    });
  }

  evaluateFeel(expression, data) {
    if (!expression || typeof expression !== 'string') {
      return undefined;
    }

    try {
      let cleanExpr = expression.trim();
      if (cleanExpr.startsWith('=')) {
        cleanExpr = cleanExpr.substring(1).trim();
      }

      const context = this.prepareContext(data);

      // JS IIFEs / functions are not FEEL — skip FEEL to avoid noisy parse failures.
      if (this._feelEngine && !this._looksLikeJavaScript(cleanExpr)) {
        try {
          // Keep successful FEEL null/undefined (e.g. `else null`) — do not JS-fallback those.
          return this._feelEngine.evaluate('expression', cleanExpr, context);
        } catch (feelErr) {
          console.warn(`FEEL evaluation failed, trying JavaScript: ${feelErr.message}`);
        }
      }

      return this.evaluateJavaScript(cleanExpr, context);
    } catch (err) {
      console.error(`FEEL eval error for "${expression}":`, err.message);
      return undefined;
    }
  }

  _looksLikeJavaScript(expression) {
    const trimmed = String(expression || '').trim();
    // Only treat clear JS entry points as JS. Do NOT treat bare `(...)` / `{...}` as JS —
    // those are valid FEEL parenthesized / context expressions.
    return (
      trimmed.startsWith('(()') ||
      trimmed.startsWith('(function') ||
      trimmed.startsWith('(async') ||
      trimmed.startsWith('function') ||
      trimmed.startsWith('async function') ||
      trimmed.startsWith('async ()') ||
      trimmed.startsWith('async(')
    );
  }

  prepareContext(data) {
    return this._feelContextProvider.buildContext(data, {
      form: this._form,
      includeSchemaFields: true
    });
  }

  /**
   * FEEL context uses Luxon temporals; … (IIFEs) expect form date strings.
   * Also drops keys that are not valid JS identifiers so new Function cannot throw
   * "Arg string terminates parameters early".
   */
  _prepareJavaScriptContext(context = {}) {
    const jsContext = {};

    Object.entries(context || {}).forEach(([key, value]) => {
      if (!/^[A-Za-z_$][\w$]*$/.test(key)) {
        return;
      }

      if (value && typeof value === 'object' && value.isLuxonDateTime) {
        jsContext[key] = this._serializeTemporalForForm(value, 'datetime');
        return;
      }

      if (value instanceof Date && !Number.isNaN(value.getTime())) {
        jsContext[key] = this._serializeTemporalForForm(value, 'datetime');
        return;
      }

      jsContext[key] = value;
    });

    return jsContext;
  }

  evaluateJavaScript(expression, context) {
    try {
      const jsContext = this._prepareJavaScriptContext(context);
      const keys = Object.keys(jsContext);

      // Single context arg avoids invalid/reserved parameter-name failures from Object.keys.
      const prelude = keys
        .map((key) => `const ${key} = __ctx__[${JSON.stringify(key)}];`)
        .join('\n');

      const fn = new Function(
        '__ctx__',
        `'use strict';
        ${prelude}
        try {
          return (${expression});
        } catch (e) {
          console.error('Expression error:', e.message);
          return undefined;
        }`
      );

      return fn(jsContext);
    } catch (err) {
      console.error(`JavaScript eval error:`, err.message);
      return undefined;
    }
  }
}

BindingEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];