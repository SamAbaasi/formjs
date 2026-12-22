// FormMegaTable.tsx - Mega table with modal dialog
import React, { useState, useEffect, useCallback, useRef } from 'react';
import styles from './FormMegaTable.module.scss';
import baseStyles from '../styles/_formTableCommon.module.scss';
import {
  Close,
  ChevronDown,
  ChevronUp,
  Copy,
  ChevronLeft,
  ChevronRight,
  View,
  ViewOff,
  PageFirst,
  PageLast,
} from '@carbon/icons-react';
import { getApiClient, prepareApiGetRequest } from '@/utils/api';
import axios from 'axios';
import { isCancelledRequest, useLatestRequest } from '@/hooks/useLatestRequest';
import {PageSizeSelect} from '@/shared/components/PageSizeSelect/PageSizeSelect';

interface ApiInfo {
  endpoint: string;
  columns: string[];
  search_key: string;
  page_size_key?: string;
  page_key?: string;
  first_page?: number;
  offset_key?: string;
  result_key?: string;
  total_key?: string;
  parentFilter?: string;
  name?: string;
  fields?: string[];
  headers?: Record<string, string>;
}

interface FilterOption {
  fieldKey: string;
  filterKey: string;
}

interface FormMegaTableProps {
  field: any;
  formData: Record<string, any>;
  apiInfo: ApiInfo;
  filterOptions?: FilterOption[];
  hasFilterOptions?: boolean;
  inputId?: string;
  title?: string;
  disabled?: boolean;
  readOnly?: boolean;
  value?: any;
  onChangeValue?: (value: any) => void;
  searchable?: boolean;
  selectionMode?: 'none' | 'single' | 'multi';
}

export const FormMegaTable: React.FC<FormMegaTableProps> = ({
  field,
  formData = {},
  apiInfo,
  filterOptions = [],
  hasFilterOptions = false,
  inputId = 'mega-table',
  title = 'Table',
  disabled = false,
  readOnly = false,
  value,
  onChangeValue,
  searchable = true,
  selectionMode = 'multi',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);

  const [appliedRows, setAppliedRows] = useState<any[]>([]);
  const [tempRows, setTempRows] = useState<any[]>([]);
  const [isShowModalSelected, setIsShowModalSelected] = useState(false);

  const prevFilterValuesRef = useRef<Record<string, any>>({});
  const selectInputRef = useRef<HTMLDivElement>(null);
  const modalShowSelectedBtnRef = useRef<HTMLButtonElement>(null);
  const modalShowSelectedDropdownRef = useRef<HTMLDivElement>(null);

  // Debounce search
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 600);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Initialize from value
  useEffect(() => {
    if (value && Array.isArray(value)) {
      setAppliedRows(value);
      setTempRows(value);
    } else {
      setAppliedRows([]);
      setTempRows([]);
    }
  }, [value]);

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
      setAppliedRows([]);
      setTempRows([]);
      onChangeValue?.([]);
      setData([]);
    }

    prevFilterValuesRef.current = currentFilterValues;
  }, [formData, filterOptions, hasFilterOptions]);

  // Fetch data
  // A newer search, page or filter cancels the request still running.
  const startRequest = useLatestRequest();

  const fetchData = useCallback(async () => {
    if (disabled || readOnly) return;
    const signal = startRequest();

    if (hasFilterOptions && filterOptions.some(opt => {
      const val = formData[opt.fieldKey];
      return val === undefined || val === null || val === '';
    })) {
      setLoading(false);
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
            params[opt.filterKey] = Array.isArray(val) ? val.join(',') : val;
          }
        });
      }

      const apiClient = getApiClient(apiInfo.endpoint) ?? axios;
      const { path, params: requestParams } = prepareApiGetRequest(apiInfo.endpoint, params);

      const response = await apiClient.get(path, { params: requestParams, signal });
      if (signal.aborted) return;
      const responseData = response.data;

      let rows: any[] = [];
      if (apiInfo.result_key && responseData[apiInfo.result_key]) {
        rows = responseData[apiInfo.result_key];
      } else {
        rows = responseData.data ?? responseData.items ?? responseData.results ?? [];
      }

      const total = (apiInfo.total_key && responseData[apiInfo.total_key]) ??
        responseData.total ?? responseData.count ?? rows.length ?? 0;

      setData(rows);
      setTotalRecords(total);
    } catch (error) {
      if (signal.aborted || isCancelledRequest(error)) return;
      console.error('Error fetching mega table data:', error);
      setData([]);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [apiInfo, currentPage, pageSize, debouncedSearch, filterOptions, formData, hasFilterOptions, disabled, readOnly, startRequest]);

  useEffect(() => {
    if (isOpen && !disabled && !readOnly) {
      fetchData();
    }
  }, [isOpen, fetchData]);

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  // Modal open handler
  useEffect(() => {
    if (isOpen) {
      setTempRows([...appliedRows]);
      setSearchTerm('');
      setCurrentPage(1);
      setIsShowModalSelected(false);
    }
  }, [isOpen, appliedRows]);

  // Selection helpers
  const getRowId = (row: any, idx: number) => {
    return row.id || row[apiInfo.columns[0]] || idx.toString();
  };

  const isSelected = (row: any, idx: number) => {
    const rowId = getRowId(row, idx);
    return tempRows.some(r => getRowId(r, -1) === rowId);
  };

  const toggleRow = (row: any, idx: number) => {
    if (isSelected(row, idx)) {
      setTempRows(prev => prev.filter(r => getRowId(r, -1) !== getRowId(row, idx)));
    } else {
      setTempRows(prev => [...prev, row]);
    }
  };

  const selectAll = () => {
    const newRows = data.filter(row => !isSelected(row, -1));
    setTempRows(prev => [...prev, ...newRows]);
  };

  const deselectAll = () => {
    const dataIds = data.map((row, idx) => getRowId(row, idx));
    setTempRows(prev => prev.filter(r => !dataIds.includes(getRowId(r, -1))));
  };

  const clearAll = () => {
    setTempRows([]);
  };

  const handleApply = () => {
    setAppliedRows([...tempRows]);
    onChangeValue?.(tempRows);
    setIsOpen(false);
  };

  const handleCancel = () => {
    setTempRows([...appliedRows]);
    setIsOpen(false);
  };

  const removeAppliedRow = (rowIdx: number) => {
    const updated = [...appliedRows];
    updated.splice(rowIdx, 1);
    setAppliedRows(updated);
    onChangeValue?.(updated);
  };

  const copyAsText = () => {
    const text = appliedRows
      .map(row => apiInfo.columns.map(col => row[col]).join('\t'))
      .join('\n');
    navigator.clipboard.writeText(text);
  };

  const totalPages = Math.ceil(totalRecords / pageSize);
  const areAllCurrentPageSelected = () => {
    return data.length > 0 && data.every((row, idx) => isSelected(row, idx));
  };

  const getPageNumbers = () => {
    const pages: number[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
      let endPage = Math.min(totalPages, startPage + maxVisible - 1);

      if (endPage - startPage < maxVisible - 1) {
        startPage = Math.max(1, endPage - maxVisible + 1);
      }

      for (let i = startPage; i <= endPage; i++) {
        pages.push(i);
      }
    }

    return pages;
  };

  // Outside click handler
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;

      if (selectInputRef.current?.contains(target)) {
        if (!readOnly && !disabled) {
          setIsOpen(prev => !prev);
        }
      }

      if (
        modalShowSelectedDropdownRef.current &&
        !modalShowSelectedDropdownRef.current.contains(target) &&
        modalShowSelectedBtnRef.current &&
        !modalShowSelectedBtnRef.current.contains(target)
      ) {
        setIsShowModalSelected(false);
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [readOnly, disabled]);

  return (
    <div className={`${baseStyles.baseWrapper} ${isOpen ? baseStyles.focused : ''} ${disabled ? baseStyles.disabled : ''} ${readOnly ? baseStyles.readonly : ''}`}>
      {/* Input/Header */}
      <div ref={selectInputRef} className={baseStyles.selectInput} tabIndex={0}>
        <div className={styles.inputContent}>
          <div className={styles.chipsContainer}>
            {appliedRows.slice(0, 3).map((row, i) => (
              <div key={i} className={styles.chip}>
                <span className={styles.chipLabel}>
                  {row[apiInfo.columns[0]] || `Row ${i + 1}`}
                </span>
                {!disabled && !readOnly && (
                  <Close
                    size={16}
                    className={styles.closeIcon}
                    onClick={e => {
                      e.stopPropagation();
                      removeAppliedRow(i);
                    }}
                  />
                )}
              </div>
            ))}
          </div>
          {!appliedRows.length && (
            <label className={baseStyles.placeholder}>Select Rows</label>
          )}
        </div>

        <div className={styles.iconGroup}>
          {appliedRows.length > 3 && (
            <span className={styles.badge}>+{appliedRows.length - 3}</span>
          )}
          {appliedRows.length > 0 && !disabled && !readOnly && (
            <Close
              size={18}
              onClick={e => {
                e.stopPropagation();
                setAppliedRows([]);
                setTempRows([]);
                onChangeValue?.([]);
              }}
            />
          )}
          {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
      </div>

      {/* Backdrop */}
      {isOpen && !disabled && !readOnly && <div className={styles.backdrop} />}

      {/* Modal */}
      {isOpen && !disabled && !readOnly && (
        <div className={baseStyles.dialog}>
          <div className={baseStyles.dialogHeader}>
            <span>{title}</span>
            <button className={baseStyles.btnClose} onClick={handleCancel}>
              <Close size={18} />
            </button>
          </div>

          <div className={baseStyles.dialogBody}>
            {/* Search and actions */}
            <div className={styles.filterRow}>
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className={baseStyles.searchBox}
                autoFocus
              />

              {tempRows.length > 0 && (
                <div className={styles.modalShowSelectedWrapper}>
                  <button
                    ref={modalShowSelectedBtnRef}
                    className={styles.btnToggleSelected}
                    onClick={() => setIsShowModalSelected(p => !p)}
                  >
                    {isShowModalSelected ? <ViewOff size={20} /> : <View size={20} />}
                    <span>{tempRows.length} selected</span>
                  </button>

                  {isShowModalSelected && (
                    <div ref={modalShowSelectedDropdownRef} className={styles.modalShowSelectedDropdown}>
                      <div className={styles.modalDropdownHeader}>
                        <span>Selected Rows</span>
                        <Copy
                          size={16}
                          onClick={() => {
                            const text = tempRows.map(r => apiInfo.columns.map(c => r[c]).join('\t')).join('\n');
                            navigator.clipboard.writeText(text);
                          }}
                          style={{ cursor: 'pointer' }}
                        />
                      </div>
                      <div className={styles.modalDropdownList}>
                        {tempRows.map((row, i) => (
                          <label key={i} className={styles.modalDropdownItem}>
                            <input
                              type="checkbox"
                              checked={true}
                              onChange={() => {
                                setTempRows(prev => prev.filter((_, idx) => idx !== i));
                              }}
                            />
                            <span>{row[apiInfo.columns[0]] || `Row ${i + 1}`}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                className={styles.btnClear}
                onClick={clearAll}
                disabled={loading || !tempRows.length}
              >
                Clear All
              </button>
            </div>

            {/* Table */}
            <div className={styles.tableContainer}>
              <table className={baseStyles.table}>
                <thead>
                  <tr>
                    <th style={{ width: '2rem' }}>
                      <input
                        type="checkbox"
                        onChange={e => (e.target.checked ? selectAll() : deselectAll())}
                        checked={areAllCurrentPageSelected()}
                      />
                    </th>
                    {apiInfo.columns.map(col => (
                      <th key={col}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={apiInfo.columns.length + 1} style={{ textAlign: 'center', padding: '24px' }}>
                        Loading...
                      </td>
                    </tr>
                  ) : data.length === 0 ? (
                    <tr>
                      <td colSpan={apiInfo.columns.length + 1} style={{ textAlign: 'center', padding: '24px' }}>
                        No data found
                      </td>
                    </tr>
                  ) : (
                    data.map((row, idx) => (
                      <tr
                        key={idx}
                        onClick={() => toggleRow(row, idx)}
                        className={isSelected(row, idx) ? baseStyles.selectedRow : ''}
                      >
                        <td>
                          <input type="checkbox" checked={isSelected(row, idx)} readOnly />
                        </td>
                        {apiInfo.columns.map(col => (
                          <td key={col}>{row[col]}</td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className={styles.paginationWrapper}>
              <div className={styles.paginationInfo}>
                <span>Total: {totalRecords}</span>
              </div>

              <div className={baseStyles.pagination}>
                <button
                  className={styles.paginationBtn}
                  disabled={currentPage === 1 || loading}
                  onClick={() => setCurrentPage(1)}
                >
                  <PageFirst size={16} />
                </button>
                <button
                  className={styles.paginationBtn}
                  disabled={currentPage === 1 || loading}
                  onClick={() => setCurrentPage(p => p - 1)}
                >
                  <ChevronLeft size={16} />
                </button>

                <div className={styles.pageNumbers}>
                  {getPageNumbers().map(pageNum => (
                    <button
                      key={pageNum}
                      className={`${styles.pageNumberBtn} ${pageNum === currentPage ? styles.pageNumberBtnActive : ''}`}
                      onClick={() => setCurrentPage(pageNum)}
                      disabled={loading}
                    >
                      {pageNum}
                    </button>
                  ))}
                </div>

                <button
                  className={styles.paginationBtn}
                  disabled={currentPage >= totalPages || loading}
                  onClick={() => setCurrentPage(p => p + 1)}
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  className={styles.paginationBtn}
                  disabled={currentPage >= totalPages || loading}
                  onClick={() => setCurrentPage(totalPages)}
                >
                  <PageLast size={16} />
                </button>
              </div>

              <div className={styles.pageSizeSelector}>
                <label>Show:</label>
                <PageSizeSelect
                  value={pageSize}
                  onChange={size => {
                    setPageSize(size);
                    setCurrentPage(1);
                  }}
                  disabled={loading}
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className={baseStyles.dialogFooter}>
            <button className={baseStyles.btnCancel} onClick={handleCancel} disabled={loading}>
              Cancel
            </button>
            <button className={baseStyles.btnApply} onClick={handleApply} disabled={loading}>
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FormMegaTable;