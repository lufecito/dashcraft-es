// Visual types: the Visualizations pane gallery (Desktop's order) and icons per type.

import type { IconName } from './icons'
import { t, type MessageKey } from './i18n'

export interface GalleryVisual {
  /** PBIR `visualType`s shown by this gallery entry. */
  types: string[]
  labelKey: MessageKey
  icon: IconName
}

/** The built-in visuals of Desktop's Visualizations pane, in gallery order. */
export const GALLERY: GalleryVisual[] = [
  { types: ['barChart'], labelKey: 'report.visual.stackedBarChart', icon: 'vBar' },
  { types: ['columnChart'], labelKey: 'report.visual.stackedColumnChart', icon: 'vColumn' },
  { types: ['clusteredBarChart'], labelKey: 'report.visual.clusteredBarChart', icon: 'vBar' },
  { types: ['clusteredColumnChart'], labelKey: 'report.visual.clusteredColumnChart', icon: 'vColumn' },
  { types: ['hundredPercentStackedBarChart'], labelKey: 'report.visual.hundredPercentStackedBarChart', icon: 'vBar' },
  { types: ['hundredPercentStackedColumnChart'], labelKey: 'report.visual.hundredPercentStackedColumnChart', icon: 'vColumn' },
  { types: ['lineChart'], labelKey: 'report.visual.lineChart', icon: 'vLine' },
  { types: ['areaChart'], labelKey: 'report.visual.areaChart', icon: 'vArea' },
  { types: ['stackedAreaChart', 'hundredPercentStackedAreaChart'], labelKey: 'report.visual.stackedAreaChart', icon: 'vArea' },
  { types: ['lineStackedColumnComboChart'], labelKey: 'report.visual.lineStackedColumnComboChart', icon: 'vCombo' },
  { types: ['lineClusteredColumnComboChart'], labelKey: 'report.visual.lineClusteredColumnComboChart', icon: 'vCombo' },
  { types: ['ribbonChart'], labelKey: 'report.visual.ribbonChart', icon: 'vRibbon' },
  { types: ['waterfallChart'], labelKey: 'report.visual.waterfallChart', icon: 'vWaterfall' },
  { types: ['funnel'], labelKey: 'report.visual.funnel', icon: 'vFunnel' },
  { types: ['scatterChart'], labelKey: 'report.visual.scatterChart', icon: 'vScatter' },
  { types: ['pieChart'], labelKey: 'report.visual.pieChart', icon: 'vPie' },
  { types: ['donutChart'], labelKey: 'report.visual.donutChart', icon: 'vDonut' },
  { types: ['treemap'], labelKey: 'report.visual.treemap', icon: 'vTreemap' },
  { types: ['map'], labelKey: 'report.visual.map', icon: 'vMap' },
  { types: ['filledMap', 'shapeMap'], labelKey: 'report.visual.filledMap', icon: 'vMap' },
  { types: ['azureMap'], labelKey: 'report.visual.azureMap', icon: 'vAzureMap' },
  { types: ['gauge'], labelKey: 'report.visual.gauge', icon: 'vGauge' },
  { types: ['cardVisual'], labelKey: 'report.visual.card', icon: 'vCard' },
  { types: ['card'], labelKey: 'report.visual.cardLegacy', icon: 'vCard' },
  { types: ['multiRowCard'], labelKey: 'report.visual.multiRowCard', icon: 'vMultiCard' },
  { types: ['kpi'], labelKey: 'report.visual.kpi', icon: 'vKpi' },
  { types: ['slicer', 'advancedSlicerVisual', 'listSlicer', 'textSlicer'], labelKey: 'report.visual.slicer', icon: 'vSlicer' },
  { types: ['tableEx'], labelKey: 'report.visual.table', icon: 'vTable' },
  { types: ['pivotTable'], labelKey: 'report.visual.matrix', icon: 'vMatrix' },
  { types: ['scriptVisual'], labelKey: 'report.visual.rVisual', icon: 'vScript' },
  { types: ['pythonVisual'], labelKey: 'report.visual.pythonVisual', icon: 'vScript' },
  { types: ['keyDriversVisual'], labelKey: 'report.visual.keyInfluencers', icon: 'keyInfluencers' },
  { types: ['decompositionTreeVisual'], labelKey: 'report.visual.decompositionTree', icon: 'decompositionTree' },
  { types: ['qnaVisual'], labelKey: 'report.visual.qna', icon: 'qna' },
  { types: ['aiNarratives', 'narrativeVisual'], labelKey: 'report.visual.narrative', icon: 'narrative' },
  { types: ['paginatedReportVisual'], labelKey: 'report.visual.paginatedReport', icon: 'paginated' },
  { types: ['scorecard'], labelKey: 'report.visual.metrics', icon: 'vKpi' },
  { types: ['powerApps'], labelKey: 'report.visual.powerApps', icon: 'powerApps' },
  { types: ['powerAutomate'], labelKey: 'report.visual.powerAutomate', icon: 'powerAutomate' },
]

const OTHER: Record<string, { labelKey: MessageKey; icon: IconName }> = {
  textbox: { labelKey: 'report.visual.textbox', icon: 'vTextbox' },
  image: { labelKey: 'report.visual.image', icon: 'image' },
  shape: { labelKey: 'report.visual.shape', icon: 'shapes' },
  basicShape: { labelKey: 'report.visual.shape', icon: 'shapes' },
  actionButton: { labelKey: 'report.visual.button', icon: 'buttons' },
  bookmarkNavigator: { labelKey: 'report.visual.bookmarkNavigator', icon: 'bookmarks' },
  pageNavigator: { labelKey: 'report.visual.pageNavigator', icon: 'buttons' },
  group: { labelKey: 'report.visual.group', icon: 'vGroup' },
}

/** Label of a gallery entry in the interface language. */
export function galleryLabel(gallery: GalleryVisual): string {
  return t(gallery.labelKey)
}

/** Gallery entry of a visual type, if it is a built-in gallery visual. */
export function galleryEntry(visualType: string): GalleryVisual | null {
  return GALLERY.find((g) => g.types.includes(visualType)) ?? null
}

/** Display name and icon of any visual type (custom visuals: the type name, generic icon). */
export function visualKind(visualType: string): { label: string; icon: IconName } {
  const g = galleryEntry(visualType)
  if (g) return { label: t(g.labelKey), icon: g.icon }
  const other = OTHER[visualType]
  if (other) return { label: t(other.labelKey), icon: other.icon }
  return { label: visualType || t('report.visual.generic'), icon: 'moreVisuals' }
}
