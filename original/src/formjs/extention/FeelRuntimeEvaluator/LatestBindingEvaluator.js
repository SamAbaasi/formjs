// src/formjs/extension/FeelRuntimeEvaluator/LatestBindingEvaluator.js

import { evaluate } from '../FeelEngine';
import {
  buildLatestBindingContext,
  extractKeysFromLatestBindingExpression,
  getLatestBindingExpression,
  hasLatestBinding,
  isEmptyLatestBindingValue,
  resolveLatestVariableValue,
} from '@/utils/latestBinding';

/**
 * Latest Binding — like Binding (FX → field), but referenced fields resolve to
 * last non-empty record history (unless the form already has a non-empty value).
 * Priority: overrides Binding for the same field. null/empty never clears the field.
 */
export class LatestBindingEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;
    this._recordVariables = [];
    this._lastAuto = new Map();
    this._lastOperationMode = undefined;

    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[LatestBindingEvaluator] FEEL engine not available',
        'color: #FF9800',
        err
      );
    }

    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this.evaluateAll(), 60);
    });

    this._eventBus.on('import.done', () => {
      setTimeout(() => this.evaluateAll(), 80);
    });

    this._eventBus.on('record.variables.set', (event) => {
      this._recordVariables = Array.isArray(event?.variables)
        ? event.variables
        : [];
      if (this._initialized) {
        setTimeout(() => this.evaluateAll(), 20);
      }
    });

    this._eventBus.on('record.context.set', () => {
      if (this._initialized) {
        setTimeout(() => this.evaluateAll(), 20);
      }
    });

    this._eventBus.on('changed', () => {
      if (!this._initialized || this._evaluating) return;
      setTimeout(() => {
        if (!this._evaluating) this.evaluateAll();
      }, 10);
    });
  }

  _getAllComponents(components = []) {
    const all = [];
    for (const component of components) {
      all.push(component);
      if (component.type === 'group' && Array.isArray(component.components)) {
        all.push(...this._getAllComponents(component.components));
      }
    }
    return all;
  }

  setRecordVariables(variables = []) {
    this._recordVariables = Array.isArray(variables) ? variables : [];
  }

  evaluateAll() {
    if (!this._form || !this._form._state) return;

    // A completed or read-only step must keep the value that was submitted at
    // that step. Re-evaluating here would answer with the record's CURRENT
    // history on a form that is displaying the past: a later Recovery Time
    // submit would rewrite the value shown on an earlier Resolved step.
    // SharedFormComponents marks these forms via form.setProperty('readOnly').
    if (this._form._state.properties && this._form._state.properties.readOnly) {
      return;
    }

    this._evaluating = true;

    try {
      const schema = this._form._state.schema;
      const data = this._form._state.data || {};
      const components = this._getAllComponents(schema?.components || []).filter(
        (c) => c.key && hasLatestBinding(c)
      );

      if (components.length === 0) {
        this._evaluating = false;
        return;
      }

      const mode = data.operation_mode;
      const modeChanged = this._lastOperationMode !== mode;
      this._lastOperationMode = mode;

      const updates = {};
      let hasChanges = false;

      components.forEach((component) => {
        const key = component.key;
        const expression = getLatestBindingExpression(component);
        if (!expression) return;

        try {
          const result = this._evaluateExpression(expression, data, component);
          const current = data[key];
          const lastAuto = this._lastAuto.get(key);

          // null / empty → never clear (side-effect-free)
          if (isEmptyLatestBindingValue(result)) {
            if (isEmptyLatestBindingValue(current)) {
              const fallbackKeys = extractKeysFromLatestBindingExpression(
                expression
              );
              let fallback;
              for (const fk of fallbackKeys) {
                const v = resolveLatestVariableValue(this._recordVariables, fk);
                if (!isEmptyLatestBindingValue(v)) {
                  // Prefer chronologically latest across keys
                  if (
                    isEmptyLatestBindingValue(fallback) ||
                    this._isLaterHistory(fk, fallbackKeys[0])
                  ) {
                    // resolve across all keys properly:
                  }
                }
              }
              fallback = this._resolveFallbackLatest(fallbackKeys);
              if (!isEmptyLatestBindingValue(fallback)) {
                updates[key] = this._normalizeResult(component, fallback);
                this._lastAuto.set(key, updates[key]);
                hasChanges = true;
              }
            }
            return;
          }

          const normalized = this._normalizeResult(component, result);

          // Preserve user edits unless mode changed or field still mirrors last auto value
          const isDirty =
            !isEmptyLatestBindingValue(current) &&
            current !== lastAuto &&
            lastAuto !== undefined;

          if (isDirty && !modeChanged) {
            return;
          }

          if (current !== normalized) {
            updates[key] = normalized;
            this._lastAuto.set(key, normalized);
            hasChanges = true;
          } else {
            this._lastAuto.set(key, normalized);
          }
        } catch (err) {
          console.error(
            `[LatestBindingEvaluator] Error on ${key}:`,
            err.message
          );
        }
      });

      if (hasChanges) {
        this._form._setState({
          data: {
            ...data,
            ...updates,
          },
        });
      }
    } catch (err) {
      console.error('[LatestBindingEvaluator] evaluateAll error:', err);
    } finally {
      this._evaluating = false;
    }
  }

  _resolveFallbackLatest(keys) {
    let best;
    let bestTime = -1;
    for (const key of keys) {
      const variable = this._recordVariables.find((v) => v.name === key);
      if (!variable) continue;
      const history = (variable.history || []).filter(
        (h) => !isEmptyLatestBindingValue(h.value)
      );
      if (history.length) {
        for (const h of history) {
          const t = new Date(h.time).getTime() || 0;
          if (t >= bestTime) {
            bestTime = t;
            best = h.value;
          }
        }
      } else if (!isEmptyLatestBindingValue(variable.latest_value)) {
        const t = variable.last_updated
          ? new Date(variable.last_updated).getTime() || 0
          : 0;
        if (t >= bestTime) {
          bestTime = t;
          best = variable.latest_value;
        }
      }
    }
    return best;
  }

  _isLaterHistory() {
    return false;
  }

  _evaluateExpression(expression, data, component) {
    let clean = expression.trim();
    if (clean.startsWith('=')) clean = clean.slice(1).trim();

    const base = this._feelContextProvider.buildContext(data, {
      form: this._form,
      includeSchemaFields: false,
    });

    const context = buildLatestBindingContext(
      data,
      expression,
      this._recordVariables,
      base
    );

    if (this._feelEngine) {
      try {
        const result = this._feelEngine.evaluate('expression', clean, context);
        if (result !== undefined) {
          return result;
        }
      } catch (feelErr) {
        console.warn(
          `[LatestBindingEvaluator] FEEL failed for ${component.key}, trying JS:`,
          feelErr.message
        );
      }
    }

    return this._evaluateJavaScript(clean, context);
  }

  _evaluateJavaScript(expression, context) {
    try {
      const keys = Object.keys(context);
      const values = Object.values(context);
      const fn = new Function(
        ...keys,
        `'use strict'; try { return (${expression}); } catch (e) { return null; }`
      );
      return fn(...values);
    } catch {
      return null;
    }
  }

  _normalizeResult(component, value) {
    if (isEmptyLatestBindingValue(value)) return value;

    if (
      component.type === 'datetime' ||
      component.type === 'date' ||
      component.type === 'time'
    ) {
      return this._normalizeDateTime(value, component.subtype || component.type);
    }

    // feelin temporal / luxon-like
    if (value && typeof value === 'object') {
      if (typeof value.toFormat === 'function') {
        return value.toFormat('yyyy-MM-dd HH:mm:ss');
      }
      if (typeof value.toISODate === 'function') {
        try {
          return String(value).replace('T', ' ').slice(0, 19);
        } catch {
          /* fall through */
        }
      }
    }

    return value;
  }

  _normalizeDateTime(value, subtype) {
    const formatParts = (y, m, d, hh, mm, ss) => {
      const pad = (n) => String(n).padStart(2, '0');
      if (subtype === 'time') return `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
      if (subtype === 'date') return `${y}-${pad(m)}-${pad(d)}`;
      return `${y}-${pad(m)}-${pad(d)} ${pad(hh)}:${pad(mm)}:${pad(ss)}`;
    };

    if (value && typeof value === 'object' && typeof value.toFormat === 'function') {
      if (subtype === 'time') return value.toFormat('HH:mm:ss');
      if (subtype === 'date') return value.toFormat('yyyy-MM-dd');
      return value.toFormat('yyyy-MM-dd HH:mm:ss');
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
      if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed;
      const isoMatch = trimmed.match(
        /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?/
      );
      if (isoMatch) {
        const [, y, m, d, hh, mm, ss = '00'] = isoMatch;
        return formatParts(
          Number(y),
          Number(m),
          Number(d),
          Number(hh),
          Number(mm),
          Number(ss)
        );
      }
      return trimmed;
    }

    return value;
  }
}

LatestBindingEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];
