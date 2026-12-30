// Pure helpers of the Table view (M10.10): the column header menu, the edits its commands make,
// the status bar text and the Copy / Copy table text. No backend calls, so they are unit-tested
// with `node --test`.

import type { ColumnDto, TableDto } from './bindings.ts'
import { columnPatch, sortByOptions, type ColumnField, type Option } from './modeling.ts'
import type { EditOperation } from './ops.gen.ts'
import { t, tCount, type MessageKey } from './i18n.ts'

/** The grid column a header menu is for (`GridColumn` of the backend; `derived` = session only). */
export interface MenuColumn {
  name: string
  id: number | null
  kind: 'data' | 'calculated' | 'calculatedTableColumn' | 'rowNumber' | 'derived' | 'other'
  dataType: string
  hidden: boolean
}

export type HeaderAction =
  | 'sortAsc'
  | 'sortDesc'
  | 'clearSort'
  | 'clearFilter'
  | 'clearAllFilters'
  | 'copy'
  | 'copyTable'
  | 'newMeasure'
  | 'newColumn'
  | 'refresh'
  | 'rename'
  | 'delete'
  | 'hide'
  | 'unhideAll'
  | 'sortBy'
  | 'stats'
  | 'filterOn'
  | 'parsePeople'
  | 'removeDerived'
  | 'group'

/** The icons of the header menu (names of `icons.ts`, which `node --test` cannot load). */
export type MenuIcon = 'sortAsc' | 'sortDesc' | 'close' | 'filter' | 'copy' | 'newMeasure' | 'newColumn' | 'refresh' | 'tag' | 'hidden' | 'eye' | 'sortByColumn' | 'stats' | 'people' | 'dataGroups'

export type HeaderMenuEntry =
  | { separator: true }
  | { separator?: false; action: HeaderAction; label: string; icon: MenuIcon; enabled: boolean; title?: string; checked?: boolean; submenu?: boolean }

export interface HeaderMenuContext {
  table: Pick<TableDto, 'name' | 'kind' | 'columns'>
  sort: { column: string; ascending: boolean } | null
  /** The applied SQL filter (`''` = none). */
  filter: string
  /** The table's rows are loaded (Copy needs them). */
  loaded: boolean
  /** The document has a local model that can be edited. */
  canEdit: boolean
  canRefresh: boolean
  refreshing: boolean
  /** Why New column / New measure cannot run (`null` = they can). */
  newColumnBlocker: string | null
  newMeasureBlocker: string | null
}

const READ_ONLY = t('tables.readOnly')

const FIELD_KEYS: Record<ColumnField, MessageKey> = {
  dataType: 'tables.field.dataType',
  isHidden: 'tables.field.isHidden',
  sortByColumn: 'tables.field.sortByColumn',
  summarizeBy: 'tables.field.summarizeBy',
  dataCategory: 'tables.field.dataCategory',
  isKey: 'tables.field.isKey',
}

/** Whether the SQL filter names `column` (quoted, `"Region"`, or as a plain word, `Region`). */
export function filterMentions(filter: string, column: string): boolean {
  const text = filter.toLowerCase()
  const name = column.toLowerCase()
  if (text.includes(`"${name.replaceAll('"', '""')}"`)) return true
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) return false
  return new RegExp(`(^|[^a-z0-9_"])${name}($|[^a-z0-9_"])`).test(text)
}

/**
 * The column header menu of the Table view, in Power BI Desktop's order (sort, filters, copy,
 * new measure / column, refresh, rename, delete, visibility, sort by column), then DashCraft's
 * extras (statistics, the SQL filter, Parse people field, derived columns). Commands that cannot
 * run stay listed, disabled, with the reason as their title.
 */
export function headerMenu(column: MenuColumn, ctx: HeaderMenuContext): HeaderMenuEntry[] {
  const model = column.kind !== 'derived' && column.kind !== 'other' && column.id != null
  const sorted = ctx.sort?.column === column.name
  const filtered = ctx.filter !== ''
  const mentioned = filtered && filterMentions(ctx.filter, column.name)
  const editBlocker = !model ? t('tables.blocker.derived') : !ctx.canEdit ? READ_ONLY : null
  const remote = ctx.table.kind === 'remote'
  const refreshBlocker = remote
    ? t('tables.blocker.remote')
    : ctx.refreshing
      ? t('tables.blocker.refreshing')
      : !ctx.canRefresh
        ? t('tables.blocker.nothingToRefresh')
        : null
  const copyBlocker = ctx.loaded ? null : t('tables.blocker.noData')
  const hidden = ctx.table.columns.filter((c) => c.hidden && c.kind !== 'rowNumber')
  const sortBy = model ? (ctx.table.columns.find((c) => c.id === column.id)?.sortByColumn ?? null) : null
  const entry = (action: HeaderAction, label: string, icon: MenuIcon, blocker: string | null, extra: { title?: string; checked?: boolean; submenu?: boolean } = {}): HeaderMenuEntry => ({
    action,
    label,
    icon,
    enabled: blocker === null,
    ...extra,
    title: blocker ?? extra.title,
  })
  const entries: HeaderMenuEntry[] = [
    entry('sortAsc', t('tables.menu.sortAsc'), 'sortAsc', null, { checked: sorted && ctx.sort?.ascending === true }),
    entry('sortDesc', t('tables.menu.sortDesc'), 'sortDesc', null, { checked: sorted && ctx.sort?.ascending === false }),
    entry('clearSort', t('tables.menu.clearSort'), 'close', sorted ? null : t('tables.blocker.notSorted')),
    { separator: true },
    entry('clearFilter', t('tables.menu.clearFilter'), 'filter', mentioned ? null : t('tables.blocker.filterNotColumn'), {
      title: t('tables.menu.clearFilterTitle'),
    }),
    entry('clearAllFilters', t('tables.menu.clearAllFilters'), 'filter', filtered ? null : t('tables.blocker.notFiltered'), {
      title: t('tables.menu.clearAllFiltersTitle'),
    }),
    { separator: true },
    entry('copy', t('tables.menu.copy'), 'copy', copyBlocker, { title: t('tables.menu.copyTitle') }),
    entry('copyTable', t('tables.menu.copyTable'), 'copy', copyBlocker, { title: t('tables.menu.copyTableTitle') }),
    { separator: true },
    entry('newMeasure', t('tables.menu.newMeasure'), 'newMeasure', ctx.newMeasureBlocker),
    entry('newColumn', t('tables.menu.newColumn'), 'newColumn', ctx.newColumnBlocker),
    entry('refresh', t('tables.menu.refresh'), 'refresh', refreshBlocker, { title: t('tables.menu.refreshTitle', { table: ctx.table.name }) }),
    { separator: true },
    entry('rename', t('tables.menu.rename'), 'tag', editBlocker, { title: t('tables.menu.renameTitle') }),
    entry('delete', t('tables.menu.delete'), 'close', editBlocker, { title: t('tables.menu.deleteTitle') }),
    entry('hide', column.hidden ? t('tables.menu.unhide') : t('tables.menu.hide'), column.hidden ? 'eye' : 'hidden', editBlocker, {
      title: column.hidden ? t('tables.menu.unhideTitle') : t('tables.menu.hideTitle'),
    }),
    entry('unhideAll', t('tables.menu.unhideAll'), 'eye', !ctx.canEdit ? READ_ONLY : hidden.length === 0 ? t('tables.blocker.noHidden') : null, {
      title: t('tables.menu.unhideAllTitle', { table: ctx.table.name }),
    }),
    entry('sortBy', t('tables.menu.sortBy'), 'sortByColumn', editBlocker, {
      submenu: true,
      title: sortBy ? t('tables.menu.sortedBy', { column: sortBy }) : t('tables.menu.sortByTitle'),
    }),
    { separator: true },
    entry('stats', t('tables.menu.stats'), 'stats', null),
    entry('filterOn', t('tables.menu.filterOn'), 'filter', null),
  ]
  if (column.dataType === 'string' && column.kind !== 'derived') entries.push(entry('parsePeople', t('tables.menu.parsePeople'), 'people', null))
  if (column.kind === 'derived') entries.push(entry('removeDerived', t('tables.menu.removeDerived'), 'close', null))
  return entries
}

/** The menu with New group / Edit groups (`item`, from the app; `null`: none) after Sort by column. */
export function withGroupEntry(entries: HeaderMenuEntry[], item: { label: string; enabled?: boolean; title?: string } | null): HeaderMenuEntry[] {
  if (!item) return entries
  const at = entries.findIndex((e) => !e.separator && e.action === 'sortBy')
  const entry: HeaderMenuEntry = { action: 'group', label: item.label, icon: 'dataGroups', enabled: item.enabled !== false, title: item.title }
  return at < 0 ? [...entries, entry] : [...entries.slice(0, at + 1), entry, ...entries.slice(at + 1)]
}

/** Sort by column's choices for `column`, the current one checked. */
export function sortByChoices(table: Pick<TableDto, 'columns'>, column: Pick<ColumnDto, 'id'>): (Option & { checked: boolean })[] {
  const current = table.columns.find((c) => c.id === column.id)?.sortByColumn ?? ''
  return sortByOptions(table, column).map((o) => ({ ...o, checked: o.value === current }))
}

/** Unhide all: one edit per hidden column of the table (one undo step). */
export function unhideAllEdits(table: Pick<TableDto, 'columns'>): EditOperation[] {
  return table.columns.filter((c) => c.hidden && c.kind !== 'rowNumber').map((c) => columnPatch(c.id, 'isHidden', 'false'))
}

/** The fields Column tools edits: those of the Properties pane plus the format string. */
export type ColumnToolsField = ColumnField | 'formatString'

/** The `updateColumn` edit and its undo label for a Column tools field. */
export function columnToolsEdit(column: Pick<ColumnDto, 'id' | 'name'>, field: ColumnToolsField, value: string): { edit: EditOperation; label: string } {
  if (field === 'formatString') {
    return { edit: { type: 'updateColumn', columnId: column.id, formatString: value === '' ? null : value }, label: t('tables.undo.formatString', { column: column.name }) }
  }
  return { edit: columnPatch(column.id, field, value), label: t('tables.undo.changeField', { field: t(FIELD_KEYS[field]), column: column.name }) }
}

export interface TableStatusInfo {
  table: string
  /** The rows the grid shows (after the filter). */
  rows: number
  /** The table's rows without the filter (`null` = unknown). */
  tableRows: number | null
  filtered: boolean
  column: string | null
  /** Distinct values of `column` in the rows shown (`null` = not computed yet). */
  distinct: number | null
}

/**
 * The status bar of the Table view, as in Desktop (`Table: Orders (5,000 rows)   Column: Region
 * (4 distinct values)`); with a filter the counts are those of the filtered rows,
 * `Table: Orders (1,234 of 5,000 rows)`.
 */
export function tableStatusText(info: TableStatusInfo): string {
  const rows = info.filtered
    ? info.tableRows != null
      ? t('tables.status.ofRows', {
          rows: info.rows.toLocaleString('es'),
          total: tCount('tables.status.rowOne', 'tables.status.rowOther', info.tableRows),
        })
      : tCount('tables.status.matchingRowOne', 'tables.status.matchingRowOther', info.rows)
    : tCount('tables.status.rowOne', 'tables.status.rowOther', info.rows)
  const distinct = info.distinct != null ? ` (${tCount('tables.status.distinctOne', 'tables.status.distinctOther', info.distinct)})` : ''
  const column = info.column ? t('tables.status.column', { column: `${info.column}${distinct}` }) : ''
  return t('tables.status.table', { table: info.table, rows, column })
}

/** A cell as Excel reads tab-separated text: quoted when it holds a tab, a line break or a quote. */
function tsvCell(text: string): string {
  return /[\t\r\n"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Copy / Copy table: a header line, then one line per row, tab-separated. */
export function toTsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((r) => r.map(tsvCell).join('\t')).join('\n')
}
