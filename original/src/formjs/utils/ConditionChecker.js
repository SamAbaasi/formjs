// src/formjs/extention/ConditionChecker.js
import { unaryTest as unaryTestFromShim } from './feelinSafe';
import { get, isString, set, values, isObject } from 'min-dash';
import { buildExpressionContext, clone } from '../util';

const unaryTest = unaryTestFromShim;

export class ConditionChecker {
  constructor(formFieldRegistry, pathRegistry, eventBus) {
    this._formFieldRegistry = formFieldRegistry;
    this._pathRegistry = pathRegistry;
    this._eventBus = eventBus;
  }

  applyConditions(data, contextData = {}, options = {}) {
    const workingData = clone(data);
    const { getFilterPath = (field, indexes) => this._pathRegistry.getValuePath(field, { indexes }) } = options;

    const _applyConditionsWithinScope = (rootField, scopeContext, startHidden = false) => {
      const { indexes = {}, expressionIndexes = [], scopeData = contextData, parentScopeData = null } = scopeContext;

      this._pathRegistry.executeRecursivelyOnFields(rootField, ({ field, isClosed, isRepeatable, context }) => {
        const { conditional, components, id } = field;

        const localExpressionContext = buildExpressionContext({
          this: scopeData,
          data: contextData,
          i: expressionIndexes,
          parent: parentScopeData,
        });

        context.isHidden =
          startHidden ||
          context.isHidden ||
          (conditional && this._checkHideCondition(conditional, localExpressionContext));

        if (isRepeatable && !context.isHidden) {
          context.preventRecursion = true;

          const repeaterValuePath = this._pathRegistry.getValuePath(field, { indexes });
          const repeaterValue = get(contextData, repeaterValuePath);

          if (!Array.isArray(repeaterValue) || !repeaterValue.length || !Array.isArray(components) || !components.length) {
            return;
          }

          for (let i = 0; i < repeaterValue.length; i++) {
            const newScopeContext = {
              indexes: { ...indexes, [id]: i },
              expressionIndexes: [...expressionIndexes, i + 1],
              scopeData: repeaterValue[i],
              parentScopeData: scopeData,
            };

            components.forEach((component) => {
              _applyConditionsWithinScope(component, newScopeContext, context.isHidden);
            });
          }
        }

        if (context.isHidden && isRepeatable) {
          context.preventRecursion = true;
          this._eventBus.fire('conditionChecker.remove', {
            item: { [field.key]: get(workingData, getFilterPath(field, indexes)) },
          });
          this._cleanlyClearDataAtPath(getFilterPath(field, indexes), workingData);
        }

        if (context.isHidden && isClosed) {
          this._eventBus.fire('conditionChecker.remove', {
            item: { [field.key]: get(workingData, getFilterPath(field, indexes)) },
          });
          this._cleanlyClearDataAtPath(getFilterPath(field, indexes), workingData);
        }
      });
    };

    const form = this._formFieldRegistry.getForm();

    if (!form) throw new Error('form field registry has no form');

    _applyConditionsWithinScope(form, { scopeData: contextData });

    return workingData;
  }

  check(condition, data = {}) {
    if (!condition) return null;
    if (!isString(condition) || !condition.startsWith('=')) return null;

    if (!unaryTest) {
      this._eventBus.fire('error', { error: new Error('FEEL unaryTest not available') });
      return null;
    }

    try {
      const result = unaryTest(condition.slice(1), data);
      return result;
    } catch (error) {
      this._eventBus.fire('error', { error });
      return null;
    }
  }

  _checkHideCondition(condition, data) {
    if (!condition.hide) return false;
    const result = this.check(condition.hide, data);
    return result === true;
  }

  _cleanlyClearDataAtPath(valuePath, obj) {
    const workingValuePath = [...valuePath];
    let recurse = false;
    do {
      set(obj, workingValuePath, undefined);
      workingValuePath.pop();
      const parentObject = get(obj, workingValuePath);
      recurse = !!workingValuePath.length && (this._isEmptyObject(parentObject) || this._isEmptyArray(parentObject));
    } while (recurse);
  }

  _isEmptyObject(parentObject) {
    return isObject(parentObject) && !values(parentObject).length;
  }

  _isEmptyArray(parentObject) {
    return Array.isArray(parentObject) && (!parentObject.length || parentObject.every((item) => item === undefined));
  }
}

ConditionChecker.$inject = ['formFieldRegistry', 'pathRegistry', 'eventBus'];
