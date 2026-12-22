// /formjs/utils/conditionalRules.js

import { evaluate } from '@/formjs/extention/FeelEngine';

/**
 * Generic conditional rules filter for dropdown, radio, checklist
 * Supports two modes:
 * - PRIORITY (default): First matching rule wins
 * - MERGE: Combine all matching rules
 * 
 * @param {Array} allOptions - Original options array [{label, value}]
 * @param {Array} conditionalRules - Rules to evaluate (in priority order)
 * @param {Object} formData - Current form data
 * @param {string} fieldKey - Field key for looking up pre-evaluated results
 * @param {boolean} priorityMode - If true, use first match only. If false, merge all matches.
 */
export function applyConditionalRules(allOptions, conditionalRules, formData, fieldKey, priorityMode = true) {
  // If no rules defined, show all options
  if (!conditionalRules || conditionalRules.length === 0) {
    return allOptions;
  }
  
  // ✅ Check if BindingEvaluator has already evaluated the conditional rules
  const conditionalVisibleOptionsKey = `${fieldKey}_conditional_visible_options`;
  const conditionalMatchedKey = `${fieldKey}_conditional_matched`;
  
  const preEvaluatedVisibleOptions = formData[conditionalVisibleOptionsKey];
  const hasMatches = formData[conditionalMatchedKey];
  
  // If BindingEvaluator has results, use them
  if (preEvaluatedVisibleOptions !== undefined && hasMatches !== undefined) {
    
    // If no rules matched, show all options (default behavior)
    if (!hasMatches || preEvaluatedVisibleOptions.length === 0) {
      return allOptions;
    }
    
    // Filter options based on pre-evaluated results
    const filteredOptions = allOptions.filter(opt => 
      preEvaluatedVisibleOptions.includes(opt.value)
    );
    
    
    return filteredOptions;
  }
  
  
  if (priorityMode) {
    // 🎯 PRIORITY LOGIC: Use only the FIRST matching rule
    for (let index = 0; index < conditionalRules.length; index++) {
      const rule = conditionalRules[index];
      
      // Skip rules without condition
      if (!rule.condition || !rule.condition.trim()) {
        continue;
      }
      
      
      // Evaluate the FEEL expression
      const matches = evaluateFeelExpression(rule.condition, formData);
      
      
      if (matches) {
        // 🎯 FIRST MATCH WINS - Use this rule's visible_options and stop
        const visibleValues = rule.visible_options || [];
        const filteredOptions = allOptions.filter(opt => visibleValues.includes(opt.value));
        
        return filteredOptions;
      }
    }
  } else {
    // 🔀 MERGE LOGIC: Combine all matching rules
    let matchingRuleFound = false;
    const visibleOptionsSet = new Set();
    
    conditionalRules.forEach((rule, index) => {
      // Skip rules without condition
      if (!rule.condition || !rule.condition.trim()) {
        return;
      }
      
      
      // Evaluate the FEEL expression
      const matches = evaluateFeelExpression(rule.condition, formData);
      
      
      if (matches) {
        matchingRuleFound = true;
        // Add this rule's visible options to the set
        (rule.visible_options || []).forEach(opt => visibleOptionsSet.add(opt));
      }
    });
    
    // If no rules matched, show all options (default behavior)
    if (!matchingRuleFound) {
      return allOptions;
    }
    
    // Filter options based on all matching rules
    const filteredOptions = allOptions.filter(opt => visibleOptionsSet.has(opt.value));

    
    return filteredOptions;
  }
  
  // If no rules matched, show all options (default behavior)
  return allOptions;
}

/**
 * Evaluate a FEEL expression
 */
function evaluateFeelExpression(expression, formData) {
  if (!expression || typeof expression !== 'string') {
    return false;
  }

  try {
    // Clean expression (remove leading =)
    let cleanExpr = expression.trim();
    if (cleanExpr.startsWith('=')) {
      cleanExpr = cleanExpr.substring(1).trim();
    }

    // Prepare context
    const context = {};
    Object.keys(formData).forEach(key => {
      const value = formData[key];
      
      if (value === null || value === undefined) {
        context[key] = null;
      } else if (typeof value === 'number') {
        context[key] = value;
      } else if (typeof value === 'boolean') {
        context[key] = value;
      } else if (typeof value === 'string') {
        const numValue = Number(value);
        context[key] = !isNaN(numValue) && value !== '' ? numValue : value;
      } else {
        context[key] = value;
      }
    });

    // Try FEEL evaluation
    if (typeof evaluate === 'function') {
      try {
        const result = evaluate('expression', cleanExpr, context);
        return !!result;
      } catch (feelErr) {
        console.warn('⚠️ [FEEL Evaluation] Failed, trying JavaScript:', feelErr.message);
      }
    }

    // Fallback to JavaScript evaluation
    try {
      const keys = Object.keys(context);
      const values = Object.values(context);
      
      const fnBody = `
        'use strict';
        try {
          return (${cleanExpr});
        } catch (e) {
          console.error('Expression error:', e.message);
          return false;
        }
      `;
      
      const fn = new Function(...keys, fnBody);
      const result = fn(...values);
      
      return !!result;
    } catch (jsErr) {
      console.error('❌ [JS Evaluation] Failed:', jsErr.message);
      return false;
    }
  } catch (err) {
    console.error('❌ [Expression Evaluation] Unexpected error:', err);
    return false;
  }
}

/**
 * Clean up selected values by removing options that are no longer visible
 * Useful for checklist multi-select
 * @param {Array|string} currentValue - Current field value(s)
 * @param {Array} visibleOptions - Filtered visible options
 * @param {boolean} isMulti - Whether field supports multi-select
 */
export function cleanSelectedValues(currentValue, visibleOptions, isMulti = false) {
  const visibleValues = visibleOptions.map(opt => opt.value);
  
  if (isMulti && Array.isArray(currentValue)) {
    // Filter out values that are no longer visible
    const cleanedValues = currentValue.filter(val => visibleValues.includes(val));
    
    if (cleanedValues.length !== currentValue.length) {
      //
    }
    
    return cleanedValues;
  }
  
  // Single select - clear if not in visible options
  if (currentValue && !visibleValues.includes(currentValue)) {
    return undefined;
  }
  
  return currentValue;
}