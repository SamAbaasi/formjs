// FormApiTable.tsx - API table component
import React, { useState, useEffect, useCallback, useRef } from 'react';
import styles from './FormApiTable.module.scss';
import { Copy, Close, ChevronLeft, ChevronRight } from '@carbon/icons-react';
import { getApiClient, prepareApiGetRequest } from '@/utils/api';
import { flattenApiItems } from '@/utils/apiSchemaMapper';
import axios from 'axios';
import { isCancelledRequest, useLatestRequest } from '@/hooks/useLatestRequest';
import {PageSizeSelect} from '@/shared/components/PageSizeSelect/PageSizeSelect';

interface ApiInfo {
  endpoint: string;
  columns: string[];
  search_key: string;
  page_size_key?: string;
  columnMappings?: Record<string, { key: string; label: string }>;
  page_key?: string;
  first_page?: number;
  offset_key?: string;
  result_key?: string;
  total_key?: string;
  parentFilter?: string;
  fields?: string[];
  fieldsRaw?: string;
  field_mappings?: string;
  headers?: Record<string, string>;
}

interface FilterOption {
  fieldKey: string;
  filterKey: string;
}

interface FormApiTableProps {
  field: any;
  formData: Record<string, any>;
  apiInfo: ApiInfo;
  filterOptions?: FilterOption[];
  hasFilterOptions?: boolean;
  value?: any;
  onChange?: (value: any) => void;
  disabled?: boolean;
  readOnly?: boolean;
  searchable?: boolean;
  selectionMode?: 'none' | 'single' | 'multi';
}

export const FormApiTable: React.FC<FormApiTableProps> = ({
  field,
  formData = {},
  apiInfo,
  filterOptions = [],
  hasFilterOptions = false,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  searchable = true,
  selectionMode = 'none',
}) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  const prevFilterValuesRef = useRef<Record<string, any>>({});

  // Debounce search
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 600);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Initialize selected rows from value
  useEffect(() => {
    if (selectionMode === 'none') {
      setSelectedRows([]);
      return;
    }

    if (value) {
      if (Array.isArray(value)) {
        setSelectedRows(value);
      } else if (typeof value === 'string' || typeof value === 'number') {
        setSelectedRows([String(value)]);
      }
    } else {
      setSelectedRows([]);
    }
  }, [value, selectionMode]);

  // Watch for parent field changes
  useEffect(() => {
    if (!hasFilterOptions || filterOptions.length === 0) return;

    const currentFilterValues: Record<string, any> = {};

    filterOptions.forEach(opt => {
      if (opt.fieldKey && formData[opt.fieldKey] !== undefined) {
        currentFilterValues[opt.fieldKey] = formData[opt.fieldKey];
      }
    });

    const hasFilterChanged = Object.keys(currentFilterValues).some(key => {
      return prevFilterValuesRef.current[key] !== currentFilterValues[key];
    });

    if (hasFilterChanged && Object.keys(prevFilterValuesRef.current).length > 0) {
      // Clear data and selection when parent changes
      setData([]);
      setSelectedRows([]);
      onChange?.(selectionMode === 'multi' ? [] : null);
      setCurrentPage(1);
    }

    prevFilterValuesRef.current = currentFilterValues;
  }, [formData, filterOptions, hasFilterOptions]);

  // Fetch data
  // A newer search, page or filter cancels the request still running.
  const startRequest = useLatestRequest();

  const fetchData = useCallback(async () => {
    if (disabled || readOnly) return;
    const signal = startRequest();

    // Check if required filter values are present
    if (hasFilterOptions && filterOptions.some(opt => {
      const val = formData[opt.fieldKey];
      return val === undefined || val === null || val === '';
    })) {
      setLoading(false);
      setData([]);
      return;
    }

    try {
      setLoading(true);

      const params: Record<string, any> = {};

      // Pagination
      const pageSizeKey = apiInfo.page_size_key || 'page_size';
      if (apiInfo.page_key) {
        const firstPage = apiInfo.first_page ?? 1;
        params[apiInfo.page_key] = currentPage - (1 - firstPage);
        params[pageSizeKey] = pageSize;
      } else if (apiInfo.offset_key) {
        params[apiInfo.offset_key] = (currentPage - 1) * pageSize;
        params[pageSizeKey] = pageSize;
      } else {
        params['page'] = currentPage;
        params[pageSizeKey] = pageSize;
      }

      // Search
      if (debouncedSearch) {
        params[apiInfo.search_key] = debouncedSearch;
      }

      // Parent filters
      if (filterOptions.length > 0) {
        filterOptions.forEach(opt => {
          const val = formData[opt.fieldKey];
          if (val !== undefined && val !== null && val !== '') {
            if (Array.isArray(val)) {
              params[opt.filterKey] = val.join(',');
            } else {
              params[opt.filterKey] = val;
            }
          }
        });
      }

      const apiClient = getApiClient(apiInfo.endpoint) ?? axios;
      const { path, params: requestParams } = prepareApiGetRequest(apiInfo.endpoint, params);

      const response = await apiClient.get(path, { params: requestParams, signal });
      if (signal.aborted) return;
      const responseData = response.data;

      // Extract rows
      let rows: any[] = [];
      if (apiInfo.result_key && responseData[apiInfo.result_key]) {
        rows = responseData[apiInfo.result_key];
      } else {
        rows = responseData.data ?? responseData.items ?? responseData.results ?? [];
      }

      rows = flattenApiItems(rows, {
        fields: apiInfo.fieldsRaw,
        field_mappings: apiInfo.field_mappings,
      });

      // Extract total
      const total = (apiInfo.total_key && responseData[apiInfo.total_key]) ??
        responseData.total ?? responseData.count ?? rows.length ?? 0;

      setData(rows);
      setTotalRecords(total);
    } catch (error) {
      if (signal.aborted || isCancelledRequest(error)) return;
      console.error('Error fetching table data:', error);
      setData([]);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [apiInfo, currentPage, pageSize, debouncedSearch, filterOptions, formData, hasFilterOptions, disabled, readOnly, startRequest]);

  // Fetch data on mount and when dependencies change
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  // Helper function to get column label
  const getColumnLabel = (columnKey: string): string => {
    if (apiInfo.columnMappings && apiInfo.columnMappings[columnKey]) {
      return apiInfo.columnMappings[columnKey].label;
    }
    // Fallback: capitalize and replace underscores
    return columnKey
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  // Helper function to get cell value
  const getCellValue = (row: any, columnKey: string): any => {
    // Try original column key first
    if (row[columnKey] !== undefined) {
      return row[columnKey];
    }
    
    // Try mapped key if available
    if (apiInfo.columnMappings && apiInfo.columnMappings[columnKey]) {
      const mappedKey = apiInfo.columnMappings[columnKey].key;
      if (row[mappedKey] !== undefined) {
        return row[mappedKey];
      }
    }
    
    return '';
  };

  // Handle row selection
  const toggleRowSelection = (rowId: string) => {
    if (disabled || readOnly || selectionMode === 'none') return;

    if (selectionMode === 'single') {
      const newSelection = [rowId];
      setSelectedRows(newSelection);
      onChange?.(rowId);
    } else {
      const newSelection = selectedRows.includes(rowId)
        ? selectedRows.filter(id => id !== rowId)
        : [...selectedRows, rowId];
      setSelectedRows(newSelection);
      onChange?.(newSelection);
    }
  };

  const selectAll = () => {
    if (disabled || readOnly || selectionMode !== 'multi') return;
    const allIds = data.map((row, idx) => row.id || getCellValue(row, apiInfo.columns[0]) || idx.toString());
    setSelectedRows(allIds);
    onChange?.(allIds);
  };

  const clearSelection = () => {
    if (disabled || readOnly || selectionMode === 'none') return;
    setSelectedRows([]);
    onChange?.(selectionMode === 'multi' ? [] : null);
  };

  const copyAsText = () => {
    const text = data
      .map(row => apiInfo.columns.map(col => getCellValue(row, col)).join('\t'))
      .join('\n');
    navigator.clipboard.writeText(text);
  };

  const totalPages = Math.ceil(totalRecords / pageSize);

  return (
    <div className={`${styles.container} ${disabled ? styles.disabled : ''} ${readOnly ? styles.readOnly : ''}`}>
      {/* Header */}
      {searchable && (
        <div className={styles.header}>
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className={styles.searchInput}
            disabled={disabled}
          />
          <div className={styles.actions}>
            {selectedRows.length > 0 && (
              <span className={styles.selectedCount}>
                {selectedRows.length} selected
              </span>
            )}
            <button
              type="button"
              className={styles.btnAction}
              onClick={copyAsText}
              title="Copy as text"
              disabled={data.length === 0}
            >
              <Copy size={16} />
            </button>
            {selectedRows.length > 0 && selectionMode !== 'none' && !readOnly && !disabled && (
              <button
                type="button"
                className={styles.btnClear}
                onClick={clearSelection}
                title="Clear selection"
              >
                <Close size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              {selectionMode !== 'none' && (
                <th className={styles.checkboxCell}>
                  {selectionMode === 'multi' && (
                    <input
                      type="checkbox"
                      checked={data.length > 0 && selectedRows.length === data.length}
                      onChange={e => e.target.checked ? selectAll() : clearSelection()}
                      disabled={disabled || readOnly || data.length === 0 || loading}
                    />
                  )}
                </th>
              )}
              {apiInfo.columns.map((columnKey, index) => (
                <th key={`header-${columnKey}-${index}`}>
                  {getColumnLabel(columnKey)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={apiInfo.columns.length + (selectionMode !== 'none' ? 1 : 0)} className={styles.loading}>
                  Loading...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={apiInfo.columns.length + (selectionMode !== 'none' ? 1 : 0)} className={styles.noData}>
                  No data available
                </td>
              </tr>
            ) : (
              data.map((row, idx) => {
                const rowId = row.id || getCellValue(row, apiInfo.columns[0]) || idx.toString();
                const isSelected = selectedRows.includes(rowId);

                return (
                  <tr
                    key={`row-${rowId}-${idx}`}
                    className={isSelected ? styles.selectedRow : ''}
                    onClick={() => toggleRowSelection(rowId)}
                  >
                    {selectionMode !== 'none' && (
                      <td className={styles.checkboxCell}>
                        <input
                          type={selectionMode === 'single' ? 'radio' : 'checkbox'}
                          checked={isSelected}
                          onChange={() => toggleRowSelection(rowId)}
                          disabled={disabled || readOnly}
                        />
                      </td>
                    )}
                    {apiInfo.columns.map((columnKey, colIdx) => (
                      <td key={`cell-${idx}-${columnKey}-${colIdx}`}>
                        {getCellValue(row, columnKey)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer with pagination */}
      {data.length > 0 && (
        <div className={styles.footer}>
          <span className={styles.info}>
            Page {currentPage} of {totalPages} ({totalRecords} total)
          </span>
          <div className={styles.pagination}>
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1 || loading}
              className={styles.pageBtn}
            >
              <ChevronLeft size={16} />
            </button>
            <span className={styles.pageInfo}>
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages || loading}
              className={styles.pageBtn}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <PageSizeSelect
            value={pageSize}
            sizes={[5, 10, 25, 50]}
            onChange={size => {
              setPageSize(size);
              setCurrentPage(1);
            }}
            disabled={loading}
          />
        </div>
      )}
    </div>
  );
};

export default FormApiTable;