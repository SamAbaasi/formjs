// /formjs/fieldTypes/select/render/SelectFieldRenderer.js

import React from 'react'
import {createRoot} from 'react-dom/client'
import {Errors, Description, Label, Select, Taglist} from '@bpmn-io/form-js'
import {html, useEffect, useLayoutEffect, useRef} from 'diagram-js/lib/ui'
import {FormStaticSelectDropdown} from '@/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx'
import {
  findOptions,
  isEmptyValue,
  toValueList,
} from '@/shared/components/DropdownBase/dropdownValue'
import {useFieldOptions, useStable} from './useFieldOptions'

/**
 * Draws the form-js built-in `select` and `taglist` fields with our own dropdown
 * (FormStaticSelectDropdown). Only the drawing changes: the field types, their
 * schema, their properties panel and the submitted values stay form-js's own,
 * so existing forms work without any edit.
 */
function SelectionField(props) {
  const {
    type,
    isMulti,
    searchable,
    disabled,
    errors = [],
    domId,
    field,
    onBlur,
    onChange,
    onFocus,
    readonly,
    value,
  } = props
  const {description, label, validate = {}} = field

  const {options, loaded} = useFieldOptions(field)
  const currentValue = useStable(isMulti ? toValueList(value) : value)

  // Like form-js: a value that is not one of the options is removed.
  useEffect(() => {
    if (!loaded || isEmptyValue(currentValue)) return
    const values = toValueList(currentValue)
    const known = findOptions(options, values)
    if (known.length === values.length) return
    onChange({value: isMulti ? known.map(o => o.value) : null})
  }, [options, currentValue, loaded])

  const labelId = `${domId}-label`
  const descriptionId = `${domId}-description`
  const errorId = `${domId}-error-message`

  const containerRef = useRef(null)
  const rootRef = useRef(null)

  // The React dropdown lives in its own root inside this Preact component.
  useLayoutEffect(() => {
    const root = createRoot(containerRef.current)
    rootRef.current = root
    return () => {
      rootRef.current = null
      // React must not unmount a root while it may still be rendering.
      setTimeout(() => root.unmount(), 0)
    }
  }, [])

  useLayoutEffect(() => {
    rootRef.current?.render(
      React.createElement(FormStaticSelectDropdown, {
        mode: isMulti ? 'multi' : 'single',
        options,
        defaults: currentValue,
        searchable,
        disabled,
        readOnly: readonly,
        required: !!validate.required,
        invalid: errors.length > 0,
        placeholder: 'Select',
        ariaLabelledby: labelId,
        ariaDescribedby: [description && descriptionId, errors.length && errorId]
          .filter(Boolean)
          .join(' '),
        onChangeValue: newValue => onChange({value: newValue}),
        onFocus: () => onFocus && onFocus(),
        onBlur: () => onBlur && onBlur(),
      }),
    )
  })

  const shownValue = findOptions(options, toValueList(currentValue))
    .map(o => o.label)
    .join(', ')

  // The hidden <input id=domId> is what form-js's label points to and what our
  // FEEL evaluators (hide, disabled, readonly, required) and "go to the field
  // with the error" look up. Keep it: without it those stop working here.
  // It is disabled with the field, or a click on the label would count twice in
  // the form builder (select and un-select the field).
  return html`
    <div
      class=${[
        'fjs-form-field',
        `fjs-form-field-${type}`,
        errors.length > 0 && 'fjs-has-errors',
        disabled && 'fjs-disabled',
        readonly && 'fjs-readonly',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <${Label} id=${labelId} htmlFor=${domId} label=${label} required=${!!validate.required} />
      <div style="position: relative">
        <input
          id=${domId}
          type="text"
          tabindex="-1"
          aria-hidden="true"
          disabled=${disabled}
          autocomplete="off"
          value=${shownValue}
          onFocus=${() => containerRef.current?.querySelector('[data-dropdown-field]')?.focus()}
          style="position: absolute; inset: 0; inline-size: 100%; block-size: 100%; min-block-size: 0; margin: 0; padding: 0; border: 0; opacity: 0; pointer-events: none;"
        />
        <div ref=${containerRef}></div>
      </div>
      <${Description} id=${descriptionId} description=${description} />
      <${Errors} id=${errorId} errors=${errors} />
    </div>
  `
}

export function SelectFieldRenderer(props) {
  return html`<${SelectionField}
    ...${props}
    type="select"
    isMulti=${false}
    searchable=${!!props.field.searchable}
  />`
}
SelectFieldRenderer.config = Select.config

export function TaglistFieldRenderer(props) {
  return html`<${SelectionField} ...${props} type="taglist" isMulti=${true} searchable=${true} />`
}
TaglistFieldRenderer.config = Taglist.config
