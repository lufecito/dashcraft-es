// The shared delete confirmation (M10.1): the dry run of `model.{table,column,measure,hierarchy,
// relationship}.delete` says what refers to the object (and breaks) and what goes with it; the
// dialog lists the dependents grouped by kind, as Power BI Desktop's delete questions do, and
// Delete applies the delete as one undo step (with `cascade` where the column's uses go too).

import type { ColumnDto } from './bindings.ts'
import type { DependentOut } from './ops.gen.ts'
import { t } from './i18n.ts'

/** The object kinds with a delete command. */
export type DeleteKind = 'table' | 'column' | 'measure' | 'hierarchy' | 'relationship'

/** What a delete is about to do: the dry run's answer. */
export interface DeletionCheck {
  kind: DeleteKind
  /** The object's id (for the real delete). */
  id: number
  /** The object's name; a relationship's is `'Orders'[Product ID] → 'Products'[Product ID]`. */
  name: string
  /** The table of a column, measure or hierarchy; `null` for tables and relationships. */
  table: string | null
  /** What refers to the object and breaks (or loses its filter path). */
  dependents: DependentOut[]
  /** What goes with it: relationships, role filters, levels, sort-by settings. */
  removed: string[]
  /** References that cannot be confirmed. */
  warnings: string[]
  /** The delete needs `cascade`: the column's relationships, levels or sort orders go too. */
  cascade: boolean
}

/** Dependents of one kind, in the dialog's order. */
export interface DependentGroup {
  kind: string
  label: string
  items: { location: string; property: string }[]
}

const KINDS: readonly DeleteKind[] = ['table', 'column', 'measure', 'hierarchy', 'relationship']

/** The delete kind of a model object kind (`ObjectKindDto`), or `null` when it has no delete. */
export function deleteKind(kind: string): DeleteKind | null {
  return (KINDS as readonly string[]).includes(kind) ? (kind as DeleteKind) : null
}

const GROUPS: readonly (readonly [string, string])[] = [
  ['measure', t('system.deletion.group.measures')],
  ['calculatedColumn', t('system.deletion.group.calculatedColumns')],
  ['calculatedTable', t('system.deletion.group.calculatedTables')],
  ['calculationGroup', t('system.deletion.group.calculationGroups')],
  ['calculationItem', t('system.deletion.group.calculationItems')],
  ['table', t('system.deletion.group.tables')],
  ['expression', t('system.deletion.group.expressions')],
  ['role', t('system.deletion.group.roles')],
  ['relationship', t('system.deletion.group.relationships')],
  ['level', t('system.deletion.group.hierarchyLevels')],
  ['sortBy', t('system.deletion.group.sortBy')],
  ['reportMeasure', t('system.deletion.group.reportMeasures')],
  ['derivedColumn', t('system.deletion.group.reportColumns')],
  ['visual', t('system.deletion.group.visuals')],
  ['pageFilter', t('system.deletion.group.pageFilters')],
  ['reportFilter', t('system.deletion.group.reportFilters')],
]

const PROPERTIES: Record<string, string> = {
  expression: t('system.deletion.prop.expression'),
  filterExpression: t('system.deletion.prop.filterExpression'),
  formatStringDefinition: t('system.deletion.prop.formatStringDefinition'),
  detailRowsDefinition: t('system.deletion.prop.detailRowsDefinition'),
  fields: t('system.deletion.prop.fields'),
  filters: t('system.deletion.prop.filters'),
  table: t('system.deletion.prop.table'),
  fromColumn: t('system.deletion.prop.fromColumn'),
  toColumn: t('system.deletion.prop.toColumn'),
  tablePermission: t('system.deletion.prop.tablePermission'),
  column: t('system.deletion.prop.column'),
  sortByColumn: t('system.deletion.prop.sortByColumn'),
  filterPath: t('system.deletion.prop.filterPath'),
}

/** A dependent's property in words (`filterPath` → "loses its filter path"). */
export function propertyLabel(property: string): string {
  return PROPERTIES[property] ?? property
}

/** The dependents grouped by kind, in a fixed order (unknown kinds last, as "Other"). */
export function groupDependents(dependents: DependentOut[]): DependentGroup[] {
  const groups = new Map<string, DependentGroup>()
  for (const [kind, label] of GROUPS) groups.set(kind, { kind, label, items: [] })
  const other: DependentGroup = { kind: 'other', label: t('system.deletion.group.other'), items: [] }
  for (const d of dependents) {
    const group = groups.get(d.kind) ?? other
    group.items.push({ location: d.location, property: d.property })
  }
  return [...groups.values(), other].filter((g) => g.items.length > 0)
}

const NOUNS: Record<DeleteKind, string> = {
  table: t('system.deletion.noun.table'),
  column: t('system.deletion.noun.column'),
  measure: t('system.deletion.noun.measure'),
  hierarchy: t('system.deletion.noun.hierarchy'),
  relationship: t('system.deletion.noun.relationship'),
}

/** The dialog's title: "Delete column". */
export function deleteTitle(kind: DeleteKind): string {
  return t('system.deletion.title', { kind: NOUNS[kind] })
}

/** The question: "Delete the column 'Line Cost' from 'Orders'? You can undo it." */
export function deleteQuestion(check: Pick<DeletionCheck, 'kind' | 'name' | 'table'>): string {
  if (check.kind === 'relationship') return t('system.deletion.question.relationship', { name: check.name })
  const from = check.table != null && check.kind !== 'table' ? t('system.deletion.from', { table: check.table }) : ''
  return t('system.deletion.question.object', { kind: NOUNS[check.kind], name: check.name, from })
}

/** The line above the grouped dependents. */
export function dependentsHeading(check: Pick<DeletionCheck, 'kind' | 'dependents'>): string {
  const n = check.dependents.length
  if (n === 0) return t('system.deletion.dependents.none')
  if (check.kind === 'relationship' && check.dependents.every((d) => d.property === 'filterPath')) {
    return n === 1 ? t('system.deletion.dependents.filterPathOne') : t('system.deletion.dependents.filterPathOther', { count: n })
  }
  return n === 1 ? t('system.deletion.dependents.one') : t('system.deletion.dependents.other', { count: n })
}

/** The line above what goes with the object, or `null` when nothing does. */
export function removedHeading(check: Pick<DeletionCheck, 'kind' | 'removed'>): string | null {
  if (check.removed.length === 0) return null
  return check.kind === 'column' ? t('system.deletion.removed.column') : t('system.deletion.removed.other')
}

/** The dialog's text as plain lines (the e2e and screen-reader summary), each group capped at `limit`. */
export function deletionLines(check: DeletionCheck, limit = 8): string[] {
  const lines = [deleteQuestion(check)]
  const removed = removedHeading(check)
  if (removed) {
    lines.push(removed)
    for (const r of check.removed) lines.push(`• ${r}`)
  }
  lines.push(dependentsHeading(check))
  for (const g of groupDependents(check.dependents)) {
    lines.push(`${g.label} (${g.items.length})`)
    for (const d of g.items.slice(0, limit)) lines.push(`• ${d.location} (${propertyLabel(d.property)})`)
    if (g.items.length > limit) lines.push(t('system.deletion.more', { count: g.items.length - limit }))
  }
  for (const w of check.warnings) lines.push(t('system.deletion.note', { warning: w }))
  return lines
}

/** A relationship's name in the dialog: `'Orders'[Product ID] → 'Products'[Product ID]`. */
export function relationshipName(from: { table: string; column: string }, to: { table: string; column: string }): string {
  return `'${from.table}'[${from.column}] → '${to.table}'[${to.column}]`
}

/**
 * Why a column cannot be deleted, or `null`: only calculated columns can, for now (a data column
 * comes from the table's query, which DashCraft does not edit yet).
 */
export function columnDeleteBlocker(column: Pick<ColumnDto, 'kind'>): string | null {
  switch (column.kind) {
    case 'calculated':
      return null
    case 'data':
      return t('system.deletion.blocker.dataColumn')
    case 'calculatedTableColumn':
      return t('system.deletion.blocker.calculatedTable')
    default:
      return t('system.deletion.blocker.rowNumber')
  }
}