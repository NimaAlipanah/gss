import { useState, useMemo, ReactNode, Fragment } from 'react'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  TableSortLabel,
  TextField,
  InputAdornment,
  IconButton,
  Collapse,
  Typography,
  Chip,
  CircularProgress,
  useTheme,
  SxProps,
  Theme,
} from '@mui/material'
import {
  Search as SearchIcon,
  KeyboardArrowDown as ExpandIcon,
  KeyboardArrowUp as CollapseIcon,
  FilterList as FilterIcon,
  Clear as ClearIcon,
} from '@mui/icons-material'
import { ExcelIcon } from '../icons/ExcelIcon'
import { toPersianDigits } from '../utils'

export interface Column<T> {
  id: string
  label: string
  minWidth?: number
  width?: number
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
  filterable?: boolean
  hidden?: boolean
  render?: (row: T, index: number) => ReactNode
  getValue?: (row: T) => string | number
  exportValue?: (row: T) => string | number
}

export interface DataTableConfig {
  pagination?: boolean
  defaultRowsPerPage?: number
  rowsPerPageOptions?: number[]
  sortable?: boolean
  defaultSortColumn?: string
  defaultSortDirection?: 'asc' | 'desc'
  filterable?: boolean
  filterPlaceholder?: string
  exportable?: boolean
  exportFileName?: string
  exportSheetName?: string
  expandable?: boolean
  selectable?: boolean
  dense?: boolean
  stickyHeader?: boolean
  maxHeight?: number | string
  emptyMessage?: string
  loadingMessage?: string
  showRowNumber?: boolean
  striped?: boolean
  hover?: boolean
  bordered?: boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  config?: DataTableConfig
  loading?: boolean
  getRowId?: (row: T) => string
  renderExpandedRow?: (row: T) => ReactNode
  onRowClick?: (row: T) => void
  headerActions?: ReactNode
  sx?: SxProps<Theme>
}

const defaultConfig: DataTableConfig = {
  pagination: true,
  defaultRowsPerPage: 10,
  rowsPerPageOptions: [5, 10, 25, 50, 100],
  sortable: true,
  filterable: true,
  filterPlaceholder: 'جستجو...',
  exportable: true,
  exportFileName: 'data',
  exportSheetName: 'Sheet1',
  expandable: false,
  selectable: false,
  dense: false,
  stickyHeader: false,
  emptyMessage: 'داده‌ای یافت نشد',
  loadingMessage: 'در حال بارگذاری...',
  showRowNumber: false,
  striped: false,
  hover: true,
  bordered: false,
}

export function DataTable<T>({
  columns,
  data,
  config: userConfig,
  loading = false,
  getRowId,
  renderExpandedRow,
  onRowClick,
  headerActions,
  sx,
}: DataTableProps<T>) {
  const theme = useTheme()
  const config = { ...defaultConfig, ...userConfig }

  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(config.defaultRowsPerPage!)
  const [sortColumn, setSortColumn] = useState<string | null>(config.defaultSortColumn || null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(
    config.defaultSortDirection || 'asc'
  )
  const [filterText, setFilterText] = useState('')
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  const visibleColumns = columns.filter((col) => !col.hidden)

  const filteredData = useMemo(() => {
    if (!filterText.trim() || !config.filterable) return data

    const searchText = filterText.toLowerCase().trim()
    return data.filter((row) => {
      return columns.some((col) => {
        if (col.filterable === false) return false
        const value = col.getValue ? col.getValue(row) : (row as Record<string, unknown>)[col.id]
        return String(value ?? '').toLowerCase().includes(searchText)
      })
    })
  }, [data, filterText, columns, config.filterable])

  const sortedData = useMemo(() => {
    if (!sortColumn || !config.sortable) return filteredData

    const column = columns.find((c) => c.id === sortColumn)
    if (!column || column.sortable === false) return filteredData

    return [...filteredData].sort((a, b) => {
      const aVal = column.getValue ? column.getValue(a) : (a as Record<string, unknown>)[column.id]
      const bVal = column.getValue ? column.getValue(b) : (b as Record<string, unknown>)[column.id]

      let comparison = 0
      if (aVal == null && bVal == null) comparison = 0
      else if (aVal == null) comparison = 1
      else if (bVal == null) comparison = -1
      else if (typeof aVal === 'number' && typeof bVal === 'number') {
        comparison = aVal - bVal
      } else {
        comparison = String(aVal).localeCompare(String(bVal), 'fa')
      }

      return sortDirection === 'asc' ? comparison : -comparison
    })
  }, [filteredData, sortColumn, sortDirection, columns, config.sortable])

  const paginatedData = useMemo(() => {
    if (!config.pagination) return sortedData
    const start = page * rowsPerPage
    return sortedData.slice(start, start + rowsPerPage)
  }, [sortedData, page, rowsPerPage, config.pagination])

  const handleSort = (columnId: string) => {
    if (sortColumn === columnId) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortColumn(columnId)
      setSortDirection('asc')
    }
  }

  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10))
    setPage(0)
  }

  const toggleExpand = (rowId: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(rowId)) {
        next.delete(rowId)
      } else {
        next.add(rowId)
      }
      return next
    })
  }

  const handleExport = () => {
    const exportData = sortedData.map((row, index) => {
      const rowData: Record<string, unknown> = {}

      if (config.showRowNumber) {
        rowData['ردیف'] = index + 1
      }

      columns.forEach((col) => {
        if (!col.label) return
        const value = col.exportValue
          ? col.exportValue(row)
          : col.getValue
            ? col.getValue(row)
            : (row as Record<string, unknown>)[col.id]
        rowData[col.label] = value ?? ''
      })

      return rowData
    })

    const ws = XLSX.utils.json_to_sheet(exportData)

    const colWidths = columns
      .filter((c) => c.label)
      .map((col) => ({ wch: Math.max(col.label.length * 2, 12) }))
    if (config.showRowNumber) {
      colWidths.unshift({ wch: 6 })
    }
    ws['!cols'] = colWidths

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, config.exportSheetName)

    const fileName = `${config.exportFileName}-${new Date().toLocaleDateString('fa-IR')}.xlsx`
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    saveAs(new Blob([buffer]), fileName)
  }

  const getRowKey = (row: T, index: number): string => {
    if (getRowId) return getRowId(row)
    return String(index)
  }

  const headerBgColor =
    theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)'

  const stripedBgColor =
    theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)'

  return (
    <Paper sx={{ borderRadius: 2, overflow: 'hidden', ...sx }}>
      {(config.filterable || config.exportable || headerActions) && (
        <Box
          sx={{
            p: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 2,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1 }}>
            {config.filterable && (
              <TextField
                size="small"
                placeholder={config.filterPlaceholder}
                value={filterText}
                onChange={(e) => {
                  setFilterText(e.target.value)
                  setPage(0)
                }}
                sx={{ minWidth: 200, maxWidth: 300 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: filterText && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setFilterText('')}>
                        <ClearIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            )}

            {filterText && (
              <Chip
                icon={<FilterIcon sx={{ fontSize: 16 }} />}
                label={`${sortedData.length} نتیجه`}
                size="small"
                onDelete={() => setFilterText('')}
              />
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {headerActions}

            {config.exportable && sortedData.length > 0 && (
              <Box
                component="span"
                onClick={handleExport}
                title="خروجی Excel"
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  p: 0.75,
                  borderRadius: 1,
                  cursor: 'pointer',
                  bgcolor: (t) => t.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)',
                  '&:hover': { 
                    bgcolor: (t) => t.palette.mode === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(15, 119, 61, 0.12)',
                  },
                }}
              >
                <ExcelIcon sx={{ fontSize: 28 }} />
              </Box>
            )}
          </Box>
        </Box>
      )}

      <TableContainer sx={{ maxHeight: config.maxHeight }}>
        <Table
          size={config.dense ? 'small' : 'medium'}
          stickyHeader={config.stickyHeader}
          sx={{
            ...(config.bordered && {
              '& td, & th': { border: 1, borderColor: 'divider' },
            }),
          }}
        >
          <TableHead>
            <TableRow sx={{ bgcolor: headerBgColor }}>
              {config.expandable && renderExpandedRow && <TableCell sx={{ width: 50 }} />}
              {config.showRowNumber && (
                <TableCell sx={{ width: 60, fontWeight: 600 }} align="center">
                  ردیف
                </TableCell>
              )}
              {visibleColumns.map((column) => (
                <TableCell
                  key={column.id}
                  align={column.align || 'right'}
                  sx={{
                    fontWeight: 600,
                    minWidth: column.minWidth,
                    width: column.width,
                  }}
                >
                  {config.sortable && column.sortable !== false ? (
                    <TableSortLabel
                      active={sortColumn === column.id}
                      direction={sortColumn === column.id ? sortDirection : 'asc'}
                      onClick={() => handleSort(column.id)}
                    >
                      {column.label}
                    </TableSortLabel>
                  ) : (
                    column.label
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={
                    visibleColumns.length +
                    (config.expandable ? 1 : 0) +
                    (config.showRowNumber ? 1 : 0)
                  }
                  align="center"
                  sx={{ py: 6 }}
                >
                  <CircularProgress size={32} />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                    {config.loadingMessage}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : paginatedData.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={
                    visibleColumns.length +
                    (config.expandable ? 1 : 0) +
                    (config.showRowNumber ? 1 : 0)
                  }
                  align="center"
                  sx={{ py: 6 }}
                >
                  <Typography variant="body2" color="text.secondary">
                    {config.emptyMessage}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              paginatedData.map((row, index) => {
                const rowKey = getRowKey(row, page * rowsPerPage + index)
                const isExpanded = expandedRows.has(rowKey)
                const globalIndex = page * rowsPerPage + index

                return (
                  <Fragment key={rowKey}>
                    <TableRow
                      hover={config.hover}
                      onClick={() => {
                        if (config.expandable && renderExpandedRow) {
                          toggleExpand(rowKey)
                        }
                        onRowClick?.(row)
                      }}
                      sx={{
                        cursor:
                          (config.expandable && renderExpandedRow) || onRowClick
                            ? 'pointer'
                            : 'default',
                        ...(config.striped &&
                          globalIndex % 2 === 1 && {
                            bgcolor: stripedBgColor,
                          }),
                        ...(isExpanded && {
                          '& > *': { borderBottom: 0 },
                        }),
                      }}
                    >
                      {config.expandable && renderExpandedRow && (
                        <TableCell sx={{ width: 50 }}>
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation()
                              toggleExpand(rowKey)
                            }}
                          >
                            {isExpanded ? <CollapseIcon /> : <ExpandIcon />}
                          </IconButton>
                        </TableCell>
                      )}
                      {config.showRowNumber && (
                        <TableCell align="center">
                          <Typography variant="body2" color="text.secondary">
                            {toPersianDigits(globalIndex + 1)}
                          </Typography>
                        </TableCell>
                      )}
                      {visibleColumns.map((column) => (
                        <TableCell key={column.id} align={column.align || 'right'}>
                          {column.render
                            ? column.render(row, globalIndex)
                            : String((row as Record<string, unknown>)[column.id] ?? '')}
                        </TableCell>
                      ))}
                    </TableRow>

                    {config.expandable && renderExpandedRow && (
                      <TableRow>
                        <TableCell
                          colSpan={
                            visibleColumns.length +
                            (config.expandable ? 1 : 0) +
                            (config.showRowNumber ? 1 : 0)
                          }
                          sx={{ py: 0, px: 0 }}
                        >
                          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                            {renderExpandedRow(row)}
                          </Collapse>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {config.pagination && sortedData.length > 0 && (
        <TablePagination
          component="div"
          count={sortedData.length}
          page={page}
          onPageChange={handleChangePage}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={handleChangeRowsPerPage}
          rowsPerPageOptions={config.rowsPerPageOptions}
          labelRowsPerPage="تعداد در صفحه:"
          labelDisplayedRows={({ from, to, count }) =>
            `${from.toLocaleString('fa-IR')}-${to.toLocaleString('fa-IR')} از ${count.toLocaleString('fa-IR')}`
          }
          sx={{
            borderTop: 1,
            borderColor: 'divider',
            '& .MuiTablePagination-toolbar': { pr: 2 },
          }}
        />
      )}
    </Paper>
  )
}

export default DataTable
