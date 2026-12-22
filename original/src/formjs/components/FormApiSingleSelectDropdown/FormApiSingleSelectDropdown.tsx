import React, { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import { flattenApiItems } from '@/utils/apiSchemaMapper'
import { getApiClient, prepareApiGetRequest } from '@/utils/api'
import { DropdownBase } from '@/shared/components/DropdownBase'
import { isCancelledRequest, useLatestRequest } from '@/hooks/useLatestRequest'

interface FilterOption {
  filterKey?: string
  fieldKey?: string
}

interface FormApiSingleSelectDropdownProps {
  field: any
  formData: any
  apiInfo: {
    endpoint: string
    label: string
    value: string
    name?: string
    search_key: string
    parentFilter: string

    page_key?: string
    offset_key?: string
    page_size_key?: string
    first_page?: number | null
    result_key?: string
    total_key?: string
    fields?: string[]
    fieldsRaw?: string
    field_mappings?: string
  }
  value: string | null
  onChange?: (newValue: string | null) => void
  filterOptions?: FilterOption[]
  hasFilterOptions?: boolean
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  invalid?: boolean
  placeholder?: string
  allowEmpty?: boolean
  ariaLabel?: string
  ariaLabelledby?: string
}

interface Option {
  label: string
  value: string
  disabled?: boolean
}

/**
 * Single select of a form over an API list (paged, searched on the server,
 * optionally filtered by other fields of the form).
 * Look, keyboard and placement come from DropdownBase.
 */
export const FormApiSingleSelectDropdown: React.FC<FormApiSingleSelectDropdownProps> = ({
  field,
  formData = {},
  apiInfo,
  value = null,
  onChange,
  filterOptions = [],
  hasFilterOptions = false,
  disabled = false,
  readOnly = false,
  required = false,
  invalid = false,
  placeholder = 'Select Option',
  allowEmpty = false,
  ariaLabel,
  ariaLabelledby,
}) => {
  const [options, setOptions] = useState<Option[]>([])
  const [inputValue, setInputValue] = useState('')
  const [inputFocused, setInputFocused] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [page, setPage] = useState(1)
  const [nextPage, setNextPage] = useState<string | null>(null)
  // Label of the last known value; a value set from outside (binding, saved
  // data) that is not in the loaded page shows as it is.
  const [known, setKnown] = useState<Option | null>(null)
  const selectedLabel = !value ? null : known?.value === value ? known.label : String(value)

  const debounceRef = useRef<NodeJS.Timeout | null>(null)
  const lastSearch = useRef<string>('')

  const prevFilterValuesRef = useRef<Record<string, any>>({})

  const stableFilterOptions = useRef(filterOptions)

  useEffect(() => {
    stableFilterOptions.current = filterOptions
  }, [filterOptions])

  useEffect(() => {
    const option = value ? options.find(o => o.value === value) : undefined
    if (option) setKnown(option)
  }, [value, options])

  // ======================
  // Fetch options
  // ======================
  // A newer search (or page) cancels the request still running.
  const startRequest = useLatestRequest()

  const fetchOptions = useCallback(
    async (pageNum = 1, search = '', isLoadMore = false) => {
      if (disabled || readOnly) return
      const signal = startRequest()

      if (
        hasFilterOptions &&
        Array.isArray(stableFilterOptions.current) &&
        stableFilterOptions.current.some(opt => {
          if (!opt?.filterKey || !opt?.fieldKey) return false

          const val =
            formData && Object.prototype.hasOwnProperty.call(formData, opt.fieldKey)
              ? formData[opt.fieldKey]
              : undefined

          return val === undefined || val === null || val === ''
        })
      ) {
        //console.log('⏸️ Waiting for all filter options to have values before fetching...')
        setIsLoading(false)
        setIsLoadingMore(false)
        return
      }

      try {
        if (isLoadMore) {
          setIsLoadingMore(true)
        } else {
          setIsLoading(true)
        }

        // -----------------------------------------
        // NEW PAGINATION LOGIC (minimal patch)
        // -----------------------------------------
        const params: Record<string, any> = {}
        const pageSizeKey = apiInfo.page_size_key || 'page_size'
        const pageKey = apiInfo.page_key
        const offsetKey = apiInfo.offset_key
        const firstPage = apiInfo.first_page ?? 1
        const pageSize = 20 // optional: fixed size (you can change)

        // 1) PAGE MODE
        if (pageKey) {
          params[pageKey] = pageNum - (1 - firstPage)
          params[pageSizeKey] = pageSize
        }

        // 2) OFFSET MODE
        else if (offsetKey) {
          const offset = (pageNum - 1) * pageSize
          params[offsetKey] = Math.max(0, offset)
          params[pageSizeKey] = pageSize
        }

        // 3) DEFAULT MODE (page/page_size)
        else {
          params['page'] = pageNum - (1 - firstPage)
          params[pageSizeKey] = pageSize
        }

        if (stableFilterOptions.current && stableFilterOptions.current.length) {
          for (const opt of stableFilterOptions.current) {
            const filterKey = opt?.filterKey
            const fieldKey = opt?.fieldKey
            if (!fieldKey) continue

            const val =
              formData && Object.prototype.hasOwnProperty.call(formData, fieldKey)
                ? formData[fieldKey]
                : undefined

            // keep 0/false; skip only undefined/null/empty-string
            if (val !== undefined && val !== null && val !== '' && filterKey) {
              if (Array.isArray(val)) {
                // array → join
                params[filterKey] = val.join(',')
              } else {
                // single value → set directly
                params[filterKey] = val
              }
            }
          }
        }

        if (search) {
          params[apiInfo.search_key] = search
        }

        //const {data} = await axios.get(apiInfo.endpoint, {params})
        const apiClient = getApiClient(apiInfo.endpoint) ?? axios
        const { path, params: requestParams } = prepareApiGetRequest(apiInfo.endpoint, params)

        const { data } = await apiClient.get(path, { params: requestParams, signal })
        if (signal.aborted) return

        let rows: any[] = []

        // If custom result key provided
        if (apiInfo.result_key && data[apiInfo.result_key]) {
          rows = data[apiInfo.result_key]
        }
        // Fallbacks
        else {
          rows = data.values ?? data.data ?? data.items ?? data.results ?? []
        }

        rows = flattenApiItems(rows, {
          fields: apiInfo.fieldsRaw,
          field_mappings: apiInfo.field_mappings,
        })

        const newData: Option[] = rows.map((item: any) => ({
          label: item[apiInfo.label],
          value: String(item[apiInfo.value]),
        }))

        setOptions(prev => (pageNum === 1 ? newData : [...prev, ...newData]))

        // -----------------------------------------
        // NEXT PAGE LOGIC BASED ON total_key
        // -----------------------------------------
        //const totalRecords =(apiInfo.total_key && data[apiInfo.total_key]) ?? data.count ?? data.total ?? 0
        const totalRecords = apiInfo.total_key
          ? getNestedValue(data, apiInfo.total_key)
          : (data.count ?? data.total ?? 0)

        const totalPages = Math.ceil(totalRecords / pageSize) || 1

        const current = pageNum ?? data.page ?? data.current_page ?? 1

        setPage(current)

        // Infinite scroll next page:
        if (current < totalPages) {
          setNextPage((current + 1).toString())
        } else {
          setNextPage(null)
        }

      } catch (e) {
        if (signal.aborted || isCancelledRequest(e)) return
        setOptions([])
      } finally {
        if (!signal.aborted) {
          setIsLoading(false)
          setIsLoadingMore(false)
        }
      }
    },
    [apiInfo, disabled, readOnly, hasFilterOptions, startRequest],
  )

  // this useEffect to watch filter field changes
  useEffect(() => {
    if (!hasFilterOptions || !Array.isArray(filterOptions) || filterOptions.length === 0) {
      return
    }

    // Get current filter values from formData
    const currentFilterValues: Record<string, any> = {}

    filterOptions.forEach(opt => {
      if (
        opt.fieldKey &&
        formData &&
        Object.prototype.hasOwnProperty.call(formData, opt.fieldKey)
      ) {
        currentFilterValues[opt.fieldKey] = formData[opt.fieldKey]
      }
    })

    // Check if any filter value has changed
    const hasFilterChanged = Object.keys(currentFilterValues).some(key => {
      return prevFilterValuesRef.current[key] !== currentFilterValues[key]
    })

    // If filter changed and we have a value selected, clear it
    if (hasFilterChanged && Object.keys(prevFilterValuesRef.current).length > 0) {
      // Clear the current field's selection
      if (value) {
        onChange?.(null)
      }

      setOptions([])
    }

    // Update ref with current values
    prevFilterValuesRef.current = currentFilterValues
  }, [formData, filterOptions, hasFilterOptions, value, onChange])

  // ======================
  // Debounce search
  // ======================
  useEffect(() => {
    if (!inputFocused) return
    if (inputValue === lastSearch.current) return
    if (debounceRef.current) clearTimeout(debounceRef.current)

    debounceRef.current = setTimeout(() => {
      setPage(1)
      fetchOptions(1, inputValue, false)
      lastSearch.current = inputValue
    }, 600)
  }, [inputValue, inputFocused, fetchOptions])

  const toggleOpen = (next: boolean) => {
    if (next === inputFocused) return
    setInputFocused(next)
    setInputValue('')
    lastSearch.current = ''
    if (next) fetchOptions(1, '', false)
    else if (debounceRef.current) clearTimeout(debounceRef.current)
  }

  // ======================
  // Selection logic
  // ======================
  const isSelected = (val: string) => value === val

  const selectItem = (item: Option) => {
    if (item.disabled) return

    if (allowEmpty && isSelected(item.value)) {
      clearSelection()
      toggleOpen(false)
      return
    }

    // ✅ Store label locally
    setKnown(item)

    // Store value in form
    onChange?.(item.value)

    // ✅ Dispatch event for BindingEvaluator to store label
    if (field) {
      const event = new CustomEvent('dropdown:labelSelected', {
        detail: {
          fieldKey: field.key,
          value: item.value,
          label: item.label,
        },
        bubbles: true,
      })
      document.dispatchEvent(event)
    }

    toggleOpen(false)
  }

  const clearSelection = () => onChange?.(null)

  // Helper
  const getNestedValue = (obj: any, path: string) => {
    return path.split('.').reduce((acc, part) => acc?.[part], obj)
  }

  return (
    <DropdownBase
      open={inputFocused}
      onOpenChange={toggleOpen}
      selected={selectedLabel ? [{ key: String(value), label: selectedLabel }] : []}
      options={options.map(o => ({ key: o.value, label: o.label, disabled: o.disabled }))}
      onSelect={index => selectItem(options[index])}
      onClear={clearSelection}
      search={{
        value: inputValue,
        onChange: setInputValue,
        id: `api-single-select-${field?.key ?? 'field'}`,
        pasteAsList: true,
      }}
      loading={isLoading}
      loadingMore={isLoadingMore}
      onEndReached={() => {
        if (nextPage && !isLoadingMore) fetchOptions(page + 1, inputValue, true)
      }}
      emptyText="List empty"
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      invalid={invalid}
      ariaLabel={ariaLabel ?? field?.label}
      ariaLabelledby={ariaLabelledby}
    />
  )
}

export default FormApiSingleSelectDropdown
