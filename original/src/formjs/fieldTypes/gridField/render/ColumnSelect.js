// /formjs/fieldTypes/gridField/render/ColumnSelect.js

import React from 'react'
import {createRoot} from 'react-dom/client'
import {html, useLayoutEffect, useRef} from 'diagram-js/lib/ui'
import {StaticSelectDropdown} from '@/shared/components/StaticSelectDropdown/StaticSelectDropdown.tsx'

/** Maps a column of an imported file to an expected column (our dropdown inside Preact). */
export function ColumnSelect({value, columns, disabled, onChange}) {
  const containerRef = useRef(null)
  const rootRef = useRef(null)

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
      React.createElement(StaticSelectDropdown, {
        ariaLabel: 'Column',
        size: 'sm',
        options: columns.map(column => ({value: column, label: column})),
        value,
        clearable: false,
        disabled,
        placeholder: value || 'Select',
        onChangeValue: onChange,
      }),
    )
  })

  return html`<div ref=${containerRef}></div>`
}
