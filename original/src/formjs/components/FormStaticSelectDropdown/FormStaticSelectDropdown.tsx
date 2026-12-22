import React, {useEffect, useMemo, useRef, useState} from 'react'
import {evaluate} from '@/formjs/extention/FeelEngine'
import {DropdownBase, findOptions, toValueList, valueKey} from '@/shared/components/DropdownBase'

export interface StaticOption {
  label: string
  /** Usually text; form-js built-in selects also allow numbers, booleans and objects. */
  value: any
  disabled?: boolean
  tooltip?: string
}

interface FilterOption {
  condition: string
  visible_options: StaticOption[]
}

interface FormStaticSelectDropdownProps {
  formData?: any
  options: StaticOption[]
  filterOptions?: FilterOption[]
  priorityMode?: boolean
  mode?: 'single' | 'multi'
  searchable?: boolean
  inputId?: string
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  invalid?: boolean
  /** The form value; the field always shows it, also after it is cleared. */
  defaults?: any
  onChangeValue?: (value: any) => void
  /** Single: clicking the selected option clears it. */
  allowEmpty?: boolean
  placeholder?: string
  ariaLabel?: string
  ariaLabelledby?: string
  ariaDescribedby?: string
  onFocus?: () => void
  onBlur?: () => void
}

const NO_RULES: FilterOption[] = []

const evaluateFeelExpression = (expression: string, formData: any) => {
  if (!expression || typeof expression !== 'string') {
    return false
  }

  try {
    // Clean expression (remove leading =)
    let cleanExpr = expression.trim()
    if (cleanExpr.startsWith('=')) {
      cleanExpr = cleanExpr.substring(1).trim()
    }

    // Prepare context similar to BindingEvaluator
    const context: any = {}
    Object.keys(formData).forEach(key => {
      const value = formData[key]

      if (value === null || value === undefined) {
        context[key] = null
      } else if (typeof value === 'number') {
        context[key] = value
      } else if (typeof value === 'boolean') {
        context[key] = value
      } else if (typeof value === 'string') {
        const numValue = Number(value)
        context[key] = !isNaN(numValue) && value !== '' ? numValue : value
      } else {
        context[key] = value
      }
    })

    // Try FEEL evaluation
    if (typeof evaluate === 'function') {
      try {
        const result = evaluate('expression', cleanExpr, context)
        return !!result
      } catch (feelErr) {}
    }

    // Fallback to JavaScript evaluation
    try {
      const keys = Object.keys(context)
      const values = Object.values(context)

      const fnBody = `
        'use strict';
        try {
          return (${cleanExpr});
        } catch (e) {
          return false;
        }
      `

      const fn = new Function(...keys, fnBody)
      const result = fn(...values)

      return !!result
    } catch (jsErr) {
      return false
    }
  } catch (err) {
    return false
  }
}

// ✅ UPDATED: Support both PRIORITY and MERGE modes
const applyFilterOptions = (
  allOptions: StaticOption[],
  conditionalRules: FilterOption[],
  formData: any,
  usePriorityMode: boolean = true, // ✅ ADD THIS PARAMETER
) => {
  // If no rules defined, show all options
  if (!conditionalRules || conditionalRules.length === 0) {
    return allOptions
  }

  if (usePriorityMode) {
    // 🎯 PRIORITY MODE: Use only the FIRST matching rule
    for (let index = 0; index < conditionalRules.length; index++) {
      const rule = conditionalRules[index]

      if (!rule.condition || !rule.condition.trim()) {
        continue
      }

      const matches = evaluateFeelExpression(rule.condition, formData)

      if (matches) {
        // 🎯 FIRST MATCH WINS - Use this rule's visible_options and stop
        const visibleValues = new Set<string>()

        ;(rule.visible_options || []).forEach(opt => {
          const value = typeof opt === 'string' ? opt : (opt as StaticOption).value
          visibleValues.add(value)
        })

        const filteredOptions = allOptions.filter(opt => visibleValues.has(opt.value))

        return filteredOptions
      }
    }

    // No rules matched in PRIORITY mode → return empty
    return []
  } else {
    // 🔀 MERGE MODE: Combine all matching rules
    let matchingRuleFound = false
    const visibleOptionsSet = new Set<string>()

    conditionalRules.forEach((rule, index) => {
      if (!rule.condition || !rule.condition.trim()) {
        return
      }

      const matches = evaluateFeelExpression(rule.condition, formData)

      if (matches) {
        matchingRuleFound = true
        // Add this rule's visible options to the set
        ;(rule.visible_options || []).forEach(opt => {
          const value = typeof opt === 'string' ? opt : (opt as StaticOption).value
          visibleOptionsSet.add(value)
        })
      }
    })

    // If no rules matched, return empty (not all options)
    if (!matchingRuleFound) {
      return []
    }

    // Filter options based on all matching rules
    const filteredOptions = allOptions.filter(opt => visibleOptionsSet.has(opt.value))

    return filteredOptions
  }
}

/**
 * Select / multi-select of a form over options stored in the form (or bound to
 * a variable), with optional FEEL rules that decide which options are visible.
 * Look, keyboard and placement come from DropdownBase.
 */
export const FormStaticSelectDropdown: React.FC<FormStaticSelectDropdownProps> = ({
  formData = {},
  options = [],
  filterOptions = NO_RULES,
  priorityMode = true,
  mode = 'single',
  searchable = false,
  inputId,
  disabled = false,
  readOnly = false,
  required = false,
  invalid = false,
  defaults = null,
  onChangeValue,
  allowEmpty = false,
  placeholder = 'Select Option',
  ariaLabel,
  ariaLabelledby,
  ariaDescribedby,
  onFocus,
  onBlur,
}) => {
  const isMulti = mode === 'multi'
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  // Follow the form value by content: the form re-renders often and hands over
  // a new array each time.
  const [values, setValues] = useState<unknown[]>(() => toValueList(defaults))
  const defaultsKey = JSON.stringify(toValueList(defaults))
  useEffect(() => {
    setValues(toValueList(defaults))
  }, [defaultsKey])

  const selected = useMemo(() => {
    const found = findOptions(options, values)
    return isMulti ? found : found.slice(0, 1)
  }, [options, values, isMulti])

  const hasRules = !!filterOptions && filterOptions.length > 0

  const getFieldsFromConditions = useMemo(() => {
    if (!filterOptions || filterOptions.length === 0) return []

    const fields = new Set<string>()

    filterOptions.forEach(rule => {
      if (!rule.condition) return

      const matches = rule.condition.match(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g) || []

      matches.forEach(field => {
        if (formData && Object.prototype.hasOwnProperty.call(formData, field)) {
          fields.add(field)
        }
      })
    })

    return Array.from(fields)
  }, [filterOptions, formData])

  // When a field used by a rule changes, the old selection no longer applies.
  const prevConditionFieldsRef = useRef<Record<string, any>>({})
  useEffect(() => {
    if (!hasRules) {
      prevConditionFieldsRef.current = {}
      return
    }

    const prevValues = prevConditionFieldsRef.current
    const currentValues: Record<string, any> = {}
    getFieldsFromConditions.forEach(f => {
      currentValues[f] = formData[f]
    })

    const hasChanged = getFieldsFromConditions.some(f => {
      const prev = prevValues[f]
      const curr = currentValues[f]
      if (Array.isArray(prev) && Array.isArray(curr)) {
        return prev.length !== curr.length || prev.some((v, i) => v !== curr[i])
      }
      return prev !== curr
    })

    if (hasChanged && Object.keys(prevValues).length > 0 && selected.length > 0) {
      setValues([])
      onChangeValue?.(isMulti ? [] : null)
    }

    prevConditionFieldsRef.current = currentValues
  }, [formData, filterOptions, options, inputId, priorityMode])

  const allowed = useMemo(
    () => (hasRules ? applyFilterOptions(options, filterOptions, formData, priorityMode) : options),
    [hasRules, options, filterOptions, formData, priorityMode],
  )

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase()
    return text
      ? allowed.filter(o =>
          String(o.label ?? '')
            .toLowerCase()
            .includes(text),
        )
      : allowed
  }, [allowed, query])

  const toItem = (o: StaticOption) => ({
    key: valueKey(o.value),
    label: o.label,
    disabled: o.disabled,
    title: o.tooltip,
  })

  const change = (next: StaticOption[]) => {
    const nextValues = next.map(o => o.value)
    setValues(nextValues)
    onChangeValue?.(isMulti ? nextValues : (nextValues[0] ?? null))
  }

  const toggleOpen = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery('')
  }

  const pick = (index: number) => {
    const option = visible[index]
    const isSelected = selected.some(o => valueKey(o.value) === valueKey(option.value))
    if (!isSelected) change(isMulti ? [...selected, option] : [option])
    else if (isMulti || allowEmpty) {
      change(selected.filter(o => valueKey(o.value) !== valueKey(option.value)))
    }
    if (!isMulti) toggleOpen(false)
  }

  return (
    <DropdownBase
      mode={mode}
      open={open}
      onOpenChange={toggleOpen}
      selected={selected.map(toItem)}
      options={visible.map(toItem)}
      onSelect={pick}
      onClear={() => change([])}
      onRemove={index => change(selected.filter((_, i) => i !== index))}
      onSelectAll={indexes => change([...selected, ...indexes.map(i => visible[i])])}
      search={searchable ? {value: query, onChange: setQuery, id: inputId} : undefined}
      emptyText="List empty"
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      invalid={invalid}
      ariaLabel={ariaLabel}
      ariaLabelledby={ariaLabelledby}
      ariaDescribedby={ariaDescribedby}
      onFocus={onFocus}
      onBlur={onBlur}
    />
  )
}

export default FormStaticSelectDropdown
