// /formjs/fieldTypes/common/render/AutoFillFieldRenderer.js

import { useState, useEffect } from 'preact/hooks';
import { get } from 'min-dash';
import { extractMappedValueFromResponse } from '@/utils/apiSchemaMapper';
import { appendQueryString } from '@/utils/api';

/**
 * Auto-Fill Hook
 * 
 * This hook handles automatic field population based on API configuration
 * 
 * Usage in field renderer:
 * const autoFillValue = useAutoFill(field, formData, value, onChange);
 */
export function useAutoFill(field, formData = {}, currentValue, onChange) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const autoFillConfig = get(field, ['autoFillLogic']) || {};
  const {
    endpoint,
    mapResult,
    filterKey,
    filterBy,
    predefined_api_details
  } = autoFillConfig;

  // Check if auto-fill is configured
  const isConfigured = endpoint && mapResult && filterKey;

  useEffect(() => {
    // Skip if not configured or if field already has a value
    if (!isConfigured || currentValue) {
      return;
    }

    // If filterBy is configured, we need to evaluate it
    let filterValue = null;
    
    if (filterBy) {
      // Evaluate the FEEL expression
      filterValue = evaluateFilterBy(filterBy, formData, field.key);
      
      // Don't proceed if filter value is not available yet
      if (!filterValue) {
        return;
      }
    }

    // Fetch data from API
    fetchAutoFillData(endpoint, filterKey, filterValue, mapResult, predefined_api_details)
      .then(result => {
        if (result && result.value) {
          // Auto-fill the field
          onChange({ value: result.value, field });
        }
      })
      .catch(err => {
        console.error('❌ [Auto-Fill] Error:', err);
        setError(err.message);
      });
  }, [isConfigured, currentValue, filterBy, formData, endpoint, filterKey, mapResult]);

  return {
    isLoading,
    error,
    isConfigured
  };
}

/**
 * Evaluate Filter By expression
 */
function evaluateFilterBy(filterExpression, formData, currentFieldKey) {
  if (!filterExpression || typeof filterExpression !== 'string') {
    return null;
  }

  try {
    // Clean expression (remove leading =)
    let cleanExpr = filterExpression.trim();
    if (cleanExpr.startsWith('=')) {
      cleanExpr = cleanExpr.substring(1).trim();
    }

    // Check if it's a simple field reference (most common case)
    if (formData[cleanExpr] !== undefined) {
      const value = formData[cleanExpr];
      return value;
    }

    // Check for _label variant (for dropdowns)
    const labelKey = `${cleanExpr}_label`;
    if (formData[labelKey] !== undefined) {
      const value = formData[labelKey];
      return value;
    }

    // Check if the expression is evaluated by BindingEvaluator
    const bindingKey = `${currentFieldKey}_filterBy`;
    if (formData[bindingKey] !== undefined) {
      const value = formData[bindingKey];
      return value;
    }

    // Fallback: Try to find any matching key containing the expression
    const matchingKey = Object.keys(formData).find(key => 
      key.includes(cleanExpr) || cleanExpr.includes(key)
    );
    
    if (matchingKey && formData[matchingKey] !== undefined) {
      const value = formData[matchingKey];
      return value;
    }

    console.warn(`⚠️ [Auto-Fill Filter] Could not resolve: ${filterExpression}`);
    return null;
  } catch (err) {
    console.error('❌ [Auto-Fill Filter] Evaluation error:', err);
    return null;
  }
}

/**
 * Fetch auto-fill data from API
 */
async function fetchAutoFillData(endpoint, filterKey, filterValue, mapResult, apiDetails) {
  try {
    // Build URL with filter parameter
    let url = endpoint;
    
    // Add base URL if endpoint is relative
    if (!endpoint.startsWith('http')) {
      url = `${window.location.origin}/${endpoint.replace(/^\//, '')}`;
    }
    
    // Add filter parameter if provided
    if (filterKey && filterValue) {
      url = appendQueryString(url, `${filterKey}=${encodeURIComponent(filterValue)}`);
    }

    // Prepare headers
    const headers = {
      'Content-Type': 'application/json',
      ...(apiDetails?.headers || {})
    };

    const response = await fetch(url, {
      method: 'GET',
      headers: headers
    });

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json();

    const extractedValue = extractMappedValueFromResponse(data, mapResult, {
      fields: apiDetails?.fields,
      field_mappings: apiDetails?.field_mappings,
      result_key: apiDetails?.result_key,
    });

    if (extractedValue === null || extractedValue === undefined) {
      console.warn('⚠️ [Auto-Fill] Could not extract value from response');
      return null;
    }

    return {
      value: extractedValue,
      rawData: data
    };
  } catch (err) {
    console.error('❌ [Auto-Fill] Fetch error:', err);
    throw err;
  }
}

/**
 * HOC to wrap field renderers with auto-fill functionality
 */
export function withAutoFill(FieldRenderer) {
  return function AutoFillEnabledField(props) {
    const { field, value, onChange, formData } = props;
    
    // Use auto-fill hook
    const { isLoading, error } = useAutoFill(field, formData, value, onChange);
    
    // Add loading/error states to the field
    const enhancedProps = {
      ...props,
      autoFillLoading: isLoading,
      autoFillError: error
    };
    
    return FieldRenderer(enhancedProps);
  };
}

export default {
  useAutoFill,
  withAutoFill
};