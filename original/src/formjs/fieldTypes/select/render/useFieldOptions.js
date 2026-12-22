import {FormContext, useExpressionEvaluation} from '@bpmn-io/form-js'
import {useContext, useMemo, useRef} from 'diagram-js/lib/ui'

/**
 * A service of the form this field is in. Not `useService` of '@bpmn-io/form-js':
 * that one belongs to the form editor and finds nothing in the form viewer.
 */
export function useFormService(type, strict) {
  return useContext(FormContext).getService(type, strict)
}

/**
 * Options of a form-js selection field, from its three possible sources:
 * static `values`, input data (`valuesKey`) or an expression (`valuesExpression`).
 *
 * form-js keeps its own version (useOptionsAsync) private, so this mirrors it
 * (form-js-viewer 1.21): same precedence, same clean-up of the raw data.
 *
 * @returns {{ options: Array<{label: string, value: any}>, loaded: boolean }}
 */
export function useFieldOptions(field) {
  const {valuesExpression, valuesKey, values: staticOptions} = field
  const initialData = useFormService('form')._getState().initialData
  const evaluated = useStable(useExpressionEvaluation(valuesExpression) || [])

  return useMemo(() => {
    if (valuesKey !== undefined) {
      const keyed = (initialData || {})[valuesKey]
      return {loaded: true, options: normalizeOptions(keyed)}
    }
    if (staticOptions !== undefined) {
      return {loaded: true, options: normalizeOptions(staticOptions)}
    }
    if (valuesExpression && Array.isArray(evaluated)) {
      return {loaded: true, options: normalizeOptions(evaluated)}
    }
    return {loaded: false, options: []}
  }, [valuesKey, staticOptions, initialData, valuesExpression, evaluated])
}

/** Same reference as long as the content is the same. */
export function useStable(value) {
  const ref = useRef(value)
  if (JSON.stringify(ref.current) !== JSON.stringify(value)) ref.current = value
  return ref.current
}

const isObject = value => value !== null && typeof value === 'object'

const isPrimitive = value =>
  ['number', 'string', 'boolean'].includes(typeof value) &&
  (!!value || value === 0 || value === false)

const isAllowed = value => (isObject(value) ? Object.keys(value).length > 0 : isPrimitive(value))

/** Accepts plain values and {label, value} objects; drops everything else. */
export function normalizeOptions(data) {
  if (!Array.isArray(data)) return []
  return data
    .map(option => {
      if (isPrimitive(option)) return {value: option, label: `${option}`}
      if (!isObject(option)) return null
      const hasLabel = !!option.label && typeof option.label === 'string'
      if (!hasLabel && isPrimitive(option.value)) {
        return {...option, label: `${option.value}`}
      }
      return hasLabel && isAllowed(option.value) ? option : null
    })
    .filter(Boolean)
}
