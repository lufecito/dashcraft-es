// Pure helpers of auto date/time (M10.9): the CURRENT FILE → Data Load option of the Options dialog
// (`model.autoDateTime.get` / `model.autoDateTime.set`) and the date hierarchy the Data pane shows
// under a date column with a variation. No backend calls, so they are unit-tested with `node --test`.

import type { ColumnDto } from './bindings.ts'
import type { AutoDateTimeSetOut } from './ops.gen.ts'
import { t, tCount } from './i18n.ts'

/** Why the option cannot be changed now, or `null` when it can. */
export function autoDateBlocker(hasDocument: boolean, editable: boolean): string | null {
  if (!hasDocument) return t('system.autoDate.noDocument')
  if (!editable) return t('app.error.readOnly')
  return null
}

/** The status line after turning the option on or off. */
export function autoDateMessage(out: Pick<AutoDateTimeSetOut, 'changed' | 'enabled' | 'columns' | 'removedTables'>): string {
  if (!out.changed) return t(out.enabled ? 'system.autoDate.alreadyOn' : 'system.autoDate.alreadyOff')
  if (out.enabled) {
    const columns = out.columns ?? []
    return columns.length === 0
      ? t('system.autoDate.onNone')
      : t('system.autoDate.onSome', {
          columns: tCount('system.autoDate.dateColumnOne', 'system.autoDate.dateColumnOther', columns.length),
        })
  }
  const removed = (out.removedTables ?? []).filter((t) => t.startsWith('LocalDateTable_')).length
  return t('system.autoDate.off', {
    hierarchies: tCount('system.autoDate.dateHierarchyOne', 'system.autoDate.dateHierarchyOther', removed),
  })
}

/** The tooltip of a date column's auto date/time hierarchy in the Data pane. */
export function variationTooltip(column: Pick<ColumnDto, 'name' | 'variation'>): string | null {
  const v = column.variation
  if (!v) return null
  return t('system.autoDate.variationTooltip', {
    hierarchy: v.hierarchy.name,
    column: column.name,
    levels: v.hierarchy.levels.map((l) => l.name).join(' › '),
  })
}
