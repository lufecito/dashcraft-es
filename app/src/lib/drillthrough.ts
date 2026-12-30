// The data point context menu of the report canvas (no DOM, so `npm run check` tests it in Node).

import type { DrillActionParam, DrillOut, DrillthroughTargetOut } from './ops.gen.ts'
import { t } from './i18n.ts'

/** A context menu item (a `MenuItem` of `lib/shell`). */
export interface DrillMenuItem {
  label: string
  enabled?: boolean
  title?: string
  header?: boolean
  onclick?: () => void
}

/**
 * The right-click menu of a data point: a "Drill through" section with one item per drillthrough
 * page it can go to (`canvas.drillthroughTargets`), or one disabled item when there is none, as
 * in Power BI's context menu.
 */
export function drillthroughMenu(targets: DrillthroughTargetOut[], pick: (target: DrillthroughTargetOut) => void): DrillMenuItem[] {
  if (targets.length === 0) {
    return [{ label: t('report.drill.through'), enabled: false, title: t('report.drill.unavailable') }]
  }
  return [
    { label: t('report.drill.through'), header: true },
    ...targets.map((target) => ({
      label: target.report ? `${target.displayName} (${target.report})` : target.displayName,
      title: `${target.report ? t('report.drill.inReport', { report: target.report }) : ''}${t('report.drill.filteredOn', { fields: target.fields.join(', ') })}${target.keepAllFilters ? t('report.drill.keepFilters') : ''}`,
      onclick: () => pick(target),
    })),
  ]
}

/** The drill commands of a visual with drill levels, as in Power BI's context menu and visual header. */
export const DRILL_COMMANDS: { action: DrillActionParam; label: string; title: string }[] = [
  { action: 'down', label: t('report.drill.down'), title: t('report.drill.downTitle') },
  { action: 'up', label: t('report.drill.up'), title: t('report.drill.upTitle') },
  { action: 'next', label: t('report.drill.next'), title: t('report.drill.nextTitle') },
  { action: 'expand', label: t('report.drill.expand'), title: t('report.drill.expandTitle') },
]

/** Whether `action` is possible on a visual in drill state `drill` (`onPoint`: a data point was right-clicked). */
export function canDrill(drill: DrillOut, action: DrillActionParam, onPoint: boolean): boolean {
  if (action === 'up') return drill.canDrillUp
  return drill.canDrillDown && (action !== 'down' || onPoint)
}

/**
 * The drill section of a visual's right-click menu (`canvas.drill`): empty when the visual has no
 * levels to drill on; "Drill down" needs a data point.
 */
export function drillMenu(drill: DrillOut | null | undefined, onPoint: boolean, act: (action: DrillActionParam) => void): DrillMenuItem[] {
  if (!drill) return []
  return DRILL_COMMANDS.map((c) => ({
    label: c.label,
    title: c.title,
    enabled: canDrill(drill, c.action, onPoint),
    onclick: () => act(c.action),
  }))
}
