// UI helpers over the registry's data results (refresh status, grid columns, filters). No data
// lives here.

import type { ColumnFilter, GridColumn, RefreshReport, TableStatus } from './backend'
import { daxColumnRef } from './model'
import type { DiagnosticOut } from './ops'
import { t, type MessageKey } from './i18n.ts'

/** Data state of a table, for chips and icons. */
export type TableState = 'notLoaded' | 'ok' | 'partial' | 'error' | 'skipped'

/**
 * Outcome of a refresh step: the registry's `StatusOut` (`data.refresh` results) or the
 * `pbi-session` status of a progress event (`reason` instead of `message` for skipped steps).
 */
export interface Status {
  /** `ok`, `error` or `skipped`. */
  state: string
  message?: string | null
  reason?: string | null
  unsupported?: boolean | null
  hint?: string | null
  csvFallback?: boolean | null
  /** Blob access is offline (no blob map). */
  offline?: boolean | null
}

/** One refresh step of a table, from a result or a progress event. */
export interface TableRefreshLike {
  name: string
  /** `m`, `calculated`, `pbix`, `cache`, `manual` or `skipped`. */
  kind: string
  rows: number
  durationMs: number
  status: Status
  columns?: Array<{ name: string; durationMs: number; status: Status }>
}

/** A `data.refresh` progress event (`OpsProgress.data`): the `pbi-session` refresh event. */
export type RefreshEvent =
  | { event: 'started'; tables: string[] }
  | { event: 'tableStarted'; name: string; kind: string }
  | { event: 'tableFinished'; table: TableRefreshLike }
  | { event: 'columnStarted'; table: string; column: string }
  | { event: 'columnFinished'; table: string; column: { name: string; durationMs: number; status: Status } }
  | { event: 'finished'; durationMs: number; ok: number; failed: number; skipped: number }

/** What to do about an offline blob source, in the app's words (as in the progress events). */
export const OFFLINE_HINT = t('tables.refresh.offlineHint')

export const REFRESH_KIND_LABEL: Record<string, string> = {
  m: 'Power Query (M)',
  calculated: t('tables.refresh.kind.calculated'),
  pbix: t('tables.refresh.kind.pbix'),
  cache: t('tables.refresh.kind.cache'),
  manual: t('tables.refresh.kind.manual'),
  skipped: t('tables.refresh.kind.skipped'),
}

export function kindLabel(kind: string): string {
  return REFRESH_KIND_LABEL[kind] ?? kind
}

/** `ok` with failed calculated columns is `partial`. */
export function refreshState(r: TableRefreshLike): TableState {
  if (r.status.state === 'error') return 'error'
  if (r.status.state === 'skipped') return 'skipped'
  return (r.columns ?? []).some((c) => c.status.state !== 'ok') ? 'partial' : 'ok'
}

/** The last refresh result wins: a failed refresh that kept earlier data still shows the error. */
export function tableState(t: TableStatus): TableState {
  if (t.lastRefresh) return refreshState(t.lastRefresh)
  return t.loaded ? 'ok' : 'notLoaded'
}

/** Error message or skip reason. */
export function statusMessage(s: Status): string | null {
  return s.state === 'ok' ? null : (s.message ?? s.reason ?? null)
}

/** What to do about a failed step. */
export function statusHint(s: Status): string | null {
  if (s.state !== 'error') return null
  return s.offline ? OFFLINE_HINT : (s.hint ?? null)
}

/** The status offers "Load CSV manually…". */
export function csvFallback(s: Status): boolean {
  return s.state === 'error' && !!s.csvFallback
}

/** `3,900`, `12.3K`, `1.2M`. */
export function compactCount(n: number): string {
  if (n < 10_000) return n.toLocaleString()
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 100_000 ? 1 : 0)}K`
  return `${(n / 1_000_000).toFixed(1)}M`
}

/** Tooltip of a table status chip. */
export function tableTooltip(status: TableStatus): string {
  const lines = [
    status.loaded
      ? t('tables.tooltip.tableLoaded', {
          name: status.name,
          rows: status.rows.toLocaleString('es'),
          columns: status.columns,
        })
      : t('tables.tooltip.tableNoData', { name: status.name }),
  ]
  const r = status.lastRefresh
  if (r) {
    lines.push(t('tables.tooltip.lastRefresh', { kind: kindLabel(r.kind), ms: r.durationMs.toLocaleString('es') }))
    const message = statusMessage(r.status)
    if (message) lines.push(r.status.state === 'error' ? t('tables.tooltip.error', { message }) : t('tables.tooltip.skipped', { message }))
    const hint = statusHint(r.status)
    if (hint) lines.push(t('tables.tooltip.hint', { hint }))
    for (const c of r.columns) {
      const m = statusMessage(c.status)
      if (m) lines.push(t('tables.tooltip.column', { column: c.name, message: m }))
    }
  } else if (!status.loaded) {
    lines.push(t('tables.tooltip.refreshToLoad'))
  }
  if (status.derivedColumns.length > 0) lines.push(t('tables.tooltip.derived', { columns: status.derivedColumns.join(', ') }))
  return lines.join('\n')
}

/** SQL identifier for the grid filter: `"Store Name"`. */
export function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`
}

const GRID_KIND_LABEL: Record<GridColumn['kind'], string> = {
  data: t('tables.grid.kind.data'),
  calculated: t('tables.grid.kind.calculated'),
  calculatedTableColumn: t('tables.grid.kind.calculatedTableColumn'),
  rowNumber: t('tables.grid.kind.rowNumber'),
  derived: t('tables.grid.kind.derived'),
  other: t('tables.grid.kind.other'),
}

/** Grid header tooltip: kind, source name, data type, format. */
export function columnTooltip(c: GridColumn): string {
  return [
    `${c.name} — ${GRID_KIND_LABEL[c.kind]}`,
    c.sourceName && c.sourceName !== c.name ? t('tables.tooltip.source', { source: c.sourceName }) : null,
    t('tables.tooltip.type', { type: c.dataType }),
    c.formatString ? t('tables.tooltip.format', { format: c.formatString }) : null,
    c.expression ? t('tables.tooltip.expression', { expression: c.expression }) : null,
    c.description,
    t('tables.tooltip.sortHint'),
  ]
    .filter(Boolean)
    .join('\n')
}

/** `Stores[Channel] IN {"Retail"}`. */
export function filterSummary(f: ColumnFilter): string {
  const values = f.values.map((v) => (v == null ? 'BLANK' : typeof v === 'string' ? `"${v}"` : String(v)))
  return `${daxColumnRef(f.table, f.column)} ${f.exclude ? 'NOT IN' : 'IN'} {${values.join(', ')}}`
}

/** Display text of a column type (`int64` → `Whole number`). */
export function dataTypeLabel(dataType: string): string {
  const labels: Record<string, MessageKey> = {
    string: 'tables.datatype.string',
    int64: 'tables.datatype.int64',
    double: 'tables.datatype.double',
    decimal: 'tables.datatype.decimal',
    dateTime: 'tables.datatype.dateTime',
    boolean: 'tables.datatype.boolean',
  }
  const key = labels[dataType]
  return key ? t(key) : dataType
}

// ---------------------------------------------------------------------------
// Refresh runs (progress panel)
// ---------------------------------------------------------------------------

export type StepState = 'pending' | 'running' | TableState

export interface RefreshEntry {
  name: string
  state: StepState
  /** `m`, `calculated`, `pbix`, `cache`, `manual` or `skipped`. */
  kind: string | null
  rows: number | null
  durationMs: number | null
  /** Error message or skip reason. */
  message: string | null
  hint: string | null
  csvFallback: boolean
  /** Calculated column being computed. */
  current: string | null
  columnsDone: number
  columnErrors: Array<{ name: string; message: string }>
}

export interface RefreshRun {
  /** The document (`docId`) the run belongs to. */
  docId: string
  /** Requested tables (`null` = all). */
  scope: string[] | null
  outcome: 'running' | 'ok' | 'failed' | 'cancelled' | 'error'
  cancelling: boolean
  entries: RefreshEntry[]
  durationMs: number | null
  diagnostics: DiagnosticOut[]
  /** Why the refresh call itself failed. */
  error: string | null
}

export function newRun(docId: string, scope: string[] | null): RefreshRun {
  return {
    docId,
    scope,
    outcome: 'running',
    cancelling: false,
    entries: (scope ?? []).map((name) => entry(name)),
    durationMs: null,
    diagnostics: [],
    error: null,
  }
}

function entry(name: string): RefreshEntry {
  return {
    name,
    state: 'pending',
    kind: null,
    rows: null,
    durationMs: null,
    message: null,
    hint: null,
    csvFallback: false,
    current: null,
    columnsDone: 0,
    columnErrors: [],
  }
}

function update(run: RefreshRun, name: string, f: (e: RefreshEntry) => RefreshEntry): RefreshRun {
  const exists = run.entries.some((e) => e.name === name)
  const entries = exists ? run.entries.map((e) => (e.name === name ? f(e) : e)) : [...run.entries, f(entry(name))]
  return { ...run, entries }
}

function finished(e: RefreshEntry, t: TableRefreshLike): RefreshEntry {
  const columns = t.columns ?? []
  return {
    ...e,
    state: refreshState(t),
    kind: t.kind,
    rows: t.rows,
    durationMs: t.durationMs,
    message: statusMessage(t.status),
    hint: statusHint(t.status),
    csvFallback: csvFallback(t.status),
    current: null,
    columnsDone: Math.max(e.columnsDone, columns.length),
    columnErrors: columns.flatMap((c) => {
      const message = statusMessage(c.status)
      return message ? [{ name: c.name, message }] : []
    }),
  }
}

/** Applies a `data.refresh` progress event. */
export function applyProgress(run: RefreshRun, event: RefreshEvent): RefreshRun {
  switch (event.event) {
    case 'started':
      return { ...run, entries: event.tables.map((name) => run.entries.find((e) => e.name === name) ?? entry(name)) }
    case 'tableStarted':
      return update(run, event.name, (e) => ({ ...e, state: 'running', kind: event.kind }))
    case 'tableFinished':
      return update(run, event.table.name, (e) => finished(e, event.table))
    case 'columnStarted':
      return update(run, event.table, (e) => ({
        ...e,
        state: e.state === 'error' || e.state === 'skipped' ? e.state : 'running',
        current: event.column,
      }))
    case 'columnFinished': {
      const message = statusMessage(event.column.status)
      return update(run, event.table, (e) => {
        const columnErrors = message ? [...e.columnErrors, { name: event.column.name, message }] : e.columnErrors
        const state: StepState = e.state !== 'running' ? e.state : columnErrors.length > 0 ? 'partial' : 'ok'
        return { ...e, state, current: null, columnsDone: e.columnsDone + 1, columnErrors }
      })
    }
    case 'finished':
      return { ...run, durationMs: event.durationMs }
  }
}

/** Merges final step results (the `data.refresh` / `data.loadCsv` report) into the run. */
export function applyReport(run: RefreshRun, report: RefreshReport, final = true): RefreshRun {
  let next = run
  for (const t of report.tables) next = update(next, t.name, (e) => finished(e, t))
  if (!final) {
    const failing = next.entries.some((e) => e.state === 'error' || e.state === 'partial' || e.state === 'skipped')
    return next.outcome === 'failed' && !failing ? { ...next, outcome: 'ok' } : next
  }
  return {
    ...next,
    outcome: report.ok ? 'ok' : 'failed',
    cancelling: false,
    durationMs: report.durationMs,
    diagnostics: report.diagnostics,
  }
}

/** Ends a run that did not complete: unfinished steps go back to pending (their data is unchanged). */
export function stopRun(run: RefreshRun, outcome: 'cancelled' | 'error', error: string | null = null): RefreshRun {
  return {
    ...run,
    outcome,
    cancelling: false,
    error,
    entries: run.entries.map((e) => (e.state === 'running' ? { ...e, state: 'pending', current: null } : e)),
  }
}

/** Steps done (not pending or running). */
export function runProgress(run: RefreshRun): { done: number; total: number } {
  const done = run.entries.filter((e) => e.state !== 'pending' && e.state !== 'running').length
  return { done, total: run.entries.length }
}
