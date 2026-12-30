// The ribbon of each view, as in Power BI Desktop (tab, group and button names and order from
// Microsoft Learn: see app/docs/desktop-ui-reference.md). Commands DashCraft implements are
// enabled and wired to `RibbonContext.act`; everything else is shown disabled with the "Not
// available in DashCraft (yet)" tooltip.

import type { BlobMapDto, ColumnDto, MeasureDto, ReportThemeDto, TableDto } from './bindings'
import { dataTypeLabel } from './data'
import { groupBlocker } from './groups'
import { calcGroupBlocker } from './calcGroups'
import { fieldParameterBlocker } from './fieldParameters'
import { rolesBlocker } from './roles'
import {
  DATA_CATEGORIES,
  DATA_TYPES,
  SUMMARIZE_BY,
  dataCategoryValue,
  dataTypeBlocker,
  dateTableBlocker,
  dateTableMenu,
  enterDataBlocker,
  homeTableOptions,
  isDateTable,
  newColumnBlocker,
  newMeasureBlocker,
  newMeasureTable,
  newTableBlocker,
  summarizeByValue,
  withCurrent,
} from './modeling'
import { sortByChoices, type ColumnToolsField } from './tableview'
import {
  KIND_LABELS,
  MAX_DECIMALS,
  currencyOptions,
  decimalsApply,
  decimalsValue,
  formatChange,
  formatOptions,
  formatValue,
  percentApplies,
  setCurrency,
  setThousands,
  stepDecimals,
  thousandsApplies,
  togglePercent,
  type FormatCatalog,
  type FormatChange,
  type FormatState,
} from './formatString'
import { button, field, group, row, small, stack, type MenuItem, type RibbonControl, type RibbonGroup, type RibbonTab, type ViewId, type ZoomMode } from './shell'
import { t } from './i18n'

/** The model object selected in the Data pane, for the contextual tabs. */
export type RibbonSelection =
  | { kind: 'measure'; measure: MeasureDto; table: TableDto }
  | { kind: 'column'; column: ColumnDto; table: TableDto }
  | { kind: 'table'; table: TableDto }

/** The measure or column a Formatting change applies to. */
export type FormatTarget = { kind: 'measure'; measure: MeasureDto } | { kind: 'column'; column: ColumnDto }

export interface RibbonActions {
  refresh: () => void
  transformData: () => void
  editParameters: () => void
  chooseBlobMap: () => void
  clearBlobMap: () => void
  loadCsv: (table: string) => void
  manageRelationships: () => void
  setZoomMode: (mode: ZoomMode) => void
  togglePane: (pane: 'filters' | 'bookmarks' | 'selection' | 'properties') => void
  setCanvasMode: (mode: 'wireframe' | 'outline') => void
  /** "Reset to default": the report's saved slicer selections, no cross-filter. */
  resetToDefault: () => void
  daxComment: (add: boolean) => void
  refreshTable: (table: string) => void
  setTableMode: (mode: 'grid' | 'schema') => void
  columnStats: (column: string) => void
  parsePeople: (column: string) => void
  about: () => void
  /** AI: the Suggest a measure dialog. */
  suggestMeasure: () => void
  /** AI: the Explain with AI pane for a measure. */
  explainMeasure: (measure: MeasureDto, table: TableDto) => void
  /** File → Options and settings → Options → AI. */
  aiOptions: () => void
  /** Modeling → View as: the "View as roles" dialog. */
  viewAs: () => void
  /** Modeling → Manage roles: the "Manage roles" dialog (create, rename, delete roles; table filters; members). */
  manageRoles: () => void
  /** Modeling → Perspectives: the Perspectives dialog (create, rename, delete perspectives; their tables and members). */
  perspectives: () => void
  /** Modeling → Translations: the Translations dialog (cultures; translated captions, descriptions and display folders). */
  translations: () => void
  /** New column: a calculated column of `table`, written in the formula bar. */
  newColumn: (table: TableDto) => void
  /** New measure: a measure whose home table is `table`, written in the formula bar. */
  newMeasure: (table: TableDto) => void
  /** New table: a calculated table, written in the formula bar. */
  newTable: () => void
  /** Calculation group: a new calculation group, shown in the Model view with its first item in the formula bar. */
  newCalcGroup: () => void
  /** New parameter → Fields: the Parameters dialog for a new field parameter (M11.2). */
  newFieldParameter: () => void
  /** New parameter → Numeric range: the Parameters dialog for a what-if parameter (M11.3). */
  newWhatIf: () => void
  /** Edit the selected field parameter's fields in the Parameters dialog. */
  editFieldParameter: (tableId: number) => void
  /** Enter data: the Create Table dialog (a static table typed or pasted in). */
  enterData: () => void
  /** Measure tools → Home table: moves `measure` to the table named `table`. */
  moveMeasure: (measure: MeasureDto, table: string) => void
  /** Mark as date table / Date table settings: the dialog for `table`. */
  markDateTable: (table: TableDto) => void
  /** Column tools: changes one property of `column` (one undo step; a refusal shows in the status bar). */
  editColumn: (column: ColumnDto, field: ColumnToolsField, value: string) => void
  /** Column tools / Table tools → Name: renames the object (`model.object.rename`). */
  rename: (objectId: number, name: string, newName: string) => void
  /** New group / Edit groups: the Groups dialog for `column` of `table`. */
  dataGroups: (table: TableDto, column: ColumnDto) => void
  /** Measure tools / Column tools → Formatting: applies a format change (one undo step; a refusal shows in the status bar). */
  applyFormat: (target: FormatTarget, change: FormatChange) => void
  /** Measure tools → KPI: the KPI dialog of `measure`. */
  openKpi: (measure: MeasureDto) => void
}

export interface RibbonContext {
  view: ViewId
  hasDoc: boolean
  hasBackend: boolean
  /** A local semantic model is loaded. */
  localModel: boolean
  /** The document's model can be edited (local, not read-only). */
  canEdit: boolean
  canRefresh: boolean
  refreshing: boolean
  blobMap: BlobMapDto | null
  /** Tables "Load CSV manually…" can fill. */
  csvTables: string[]
  hasParameters: boolean
  hasReport: boolean
  theme: ReportThemeDto | null
  zoomMode: ZoomMode
  panes: { filters: boolean; bookmarks: boolean; selection: boolean; properties: boolean }
  canvasMode: 'wireframe' | 'outline'
  /** The canvas has slicer selections or a cross-filter that differ from the report's saved state. */
  canReset: boolean
  /** Data pane selection (contextual tabs in the Report view). */
  selection: RibbonSelection | null
  /** The model's tables (New measure's default home table, Home table choices). */
  tables: TableDto[]
  /** Table view: the table shown, its grid mode and the selected grid column. */
  table: TableDto | null
  tableCanLoadCsv: boolean
  tableMode: 'grid' | 'schema'
  column: { name: string; dataType: string; derived: boolean; formatString: string | null } | null
  /** The opt-in AI features can run (enabled with a provider); else why not (tooltip). */
  ai: { ready: boolean; reason: string | null }
  /** The currencies and date/time formats of the Formatting controls (`model.format.catalog`; `null` until loaded). */
  formatCatalog: FormatCatalog | null
  /**
   * Row-level security and perspectives: the model's role and perspective counts (`null` until
   * known) and whether "View as" is active.
   */
  security: { roles: number | null; perspectives: number | null; cultures?: number | null; active: boolean; label: string }
  /** The selected table when it is a field parameter (`model.fieldParameter.get`), else `null`. */
  fieldParameter: { tableId: number; name: string } | null
  act: RibbonActions
}

const off = (id: string, label: string, icon: Parameters<typeof button>[2]) => button(id, label, icon)
const offSmall = (id: string, label: string, icon: Parameters<typeof button>[2]) => small(id, label, icon)

function clipboard(): RibbonGroup {
  return group(
    'clipboard',
    t('ribbon.group.clipboard'),
    button('paste', t('ribbon.label.paste'), 'paste'),
    stack('clip-stack', offSmall('cut', t('ribbon.label.cut'), 'cut'), offSmall('copy', t('ribbon.label.copy'), 'copy'), offSmall('format-painter', t('ribbon.label.formatPainter'), 'formatPainter')),
  )
}

function data(ctx: RibbonContext): RibbonGroup {
  return group(
    'data',
    t('ribbon.group.data'),
    off('get-data', t('ribbon.label.getData'), 'getData'),
    off('excel', t('ribbon.label.excel'), 'excel'),
    off('onelake', t('ribbon.label.onelake'), 'onelake'),
    off('sql-server', 'SQL Server', 'sqlServer'),
    enterData(ctx),
    off('dataverse', 'Dataverse', 'dataverse'),
    off('recent-sources', t('ribbon.label.recentSources'), 'recentSources'),
  )
}

function queries(ctx: RibbonContext): RibbonGroup {
  const { act } = ctx
  const menu: MenuItem[] = [
    { label: t('ribbon.label.transformData'), icon: 'transformData', enabled: ctx.localModel, title: t('ribbon.tip.transformDataMenu'), onclick: act.transformData },
    { label: t('ribbon.label.dataSourceSettings'), icon: 'blob', enabled: ctx.hasBackend && !ctx.refreshing, title: t('ribbon.tip.dataSourceSettings'), onclick: act.chooseBlobMap },
    ...(ctx.blobMap?.path ? [{ label: t('ribbon.label.stopBlobMap'), icon: 'close' as const, enabled: !ctx.refreshing, onclick: act.clearBlobMap }] : []),
    { label: t('ribbon.label.editParameters'), icon: 'parameter', enabled: ctx.hasParameters, title: t('ribbon.tip.editParameters'), onclick: act.editParameters },
    { separator: true, label: '' },
    { header: true, label: t('ribbon.label.loadCsv') },
    ...(ctx.csvTables.length > 0
      ? ctx.csvTables.map((t): MenuItem => ({ label: t, icon: 'csv', enabled: ctx.hasBackend && !ctx.refreshing, onclick: () => act.loadCsv(t) }))
      : [{ label: t('ribbon.label.noCsvTable'), enabled: false }]),
  ]
  return group(
    'queries',
    t('ribbon.group.queries'),
    button('transform-data', t('ribbon.label.transformData'), 'transformData', {
      enabled: ctx.localModel,
      split: true,
      menu,
      title: t('ribbon.tip.transformData'),
      onclick: act.transformData,
    }),
    button('refresh', t('ribbon.label.refresh'), 'refresh', {
      enabled: ctx.canRefresh && !ctx.refreshing,
      title: ctx.refreshing ? t('ribbon.tip.refreshing') : t('ribbon.tip.refresh'),
      onclick: act.refresh,
    }),
  )
}

/** Home → Calculations: New measure and Quick measure (not available). */
function calculations(ctx: RibbonContext): RibbonGroup {
  const quick = off('quick-measure', t('ribbon.label.quickMeasure'), 'quickMeasure')
  return ctx.view === 'model' ? group('calculations', t('ribbon.group.calculations'), newMeasure(ctx), quick, calcGroup(ctx)) : group('calculations', t('ribbon.group.calculations'), newMeasure(ctx), quick)
}

/**
 * DashCraft's opt-in AI features (pbi-ai; neutral name, Fluent "Sparkle" icon). Visible but
 * disabled until AI is turned on with a provider in Options; "AI options" always opens them.
 */
function aiGroup(ctx: RibbonContext, measure: { measure: MeasureDto; table: TableDto } | null): RibbonGroup {
  const { act } = ctx
  const offTitle = ctx.ai.reason ?? undefined
  const suggestTitle = !ctx.ai.ready
    ? offTitle
    : ctx.localModel
      ? t('ribbon.tip.suggestMeasure')
      : t('ribbon.tip.needsLocalModel')
  const explainTitle = !ctx.ai.ready
    ? offTitle
    : !ctx.localModel
      ? t('ribbon.tip.needsLocalModel')
      : measure
        ? t('ribbon.tip.explainMeasure', { name: measure.measure.name })
        : t('ribbon.tip.selectMeasureFirst')
  return group(
    'ai',
    t('ribbon.label.ai'),
    button('ai-suggest-measure', t('ribbon.label.suggestMeasure'), 'ai', { enabled: ctx.ai.ready && ctx.localModel, title: suggestTitle, onclick: act.suggestMeasure }),
    stack(
      'ai-stack',
      small('ai-explain-measure', t('ribbon.label.explainMeasure'), 'ai', {
        enabled: ctx.ai.ready && ctx.localModel && measure !== null,
        title: explainTitle,
        onclick: () => measure && act.explainMeasure(measure.measure, measure.table),
      }),
      small('ai-options', t('ribbon.label.aiOptions'), 'settings', { enabled: ctx.hasBackend, title: t('ribbon.tip.aiOptions'), onclick: act.aiOptions }),
    ),
  )
}

function selectedMeasure(ctx: RibbonContext): { measure: MeasureDto; table: TableDto } | null {
  return ctx.selection?.kind === 'measure' ? { measure: ctx.selection.measure, table: ctx.selection.table } : null
}

function manageRelationships(ctx: RibbonContext) {
  return button('manage-relationships', t('ribbon.label.manageRelationships'), 'manageRelationships', {
    enabled: ctx.localModel,
    title: t('ribbon.tip.manageRelationships'),
    onclick: ctx.act.manageRelationships,
  })
}

/** New column: a calculated column of `table` (Table view: the table shown; else the Data pane selection's). */
function newColumn(ctx: RibbonContext, table: TableDto | null = ctx.view === 'table' ? ctx.table : (ctx.selection?.table ?? null)) {
  const blocker = newColumnBlocker(table, ctx.hasBackend && ctx.localModel)
  return button('new-column', t('ribbon.label.newColumn'), 'newColumn', {
    enabled: blocker === null,
    title: blocker ?? t('ribbon.tip.newColumn', { table: table?.name ?? '' }),
    onclick: () => {
      if (table) ctx.act.newColumn(table)
    },
  })
}

/**
 * New measure: a measure of `preferred` (Table view: the table shown; else the Data pane
 * selection's), else of the first visible table that can hold measures.
 */
function newMeasure(ctx: RibbonContext, preferred: TableDto | null = ctx.view === 'table' ? ctx.table : (ctx.selection?.table ?? null)) {
  const table = newMeasureTable(ctx.tables, preferred)
  const blocker = newMeasureBlocker(table, ctx.hasBackend && ctx.localModel)
  return button('new-measure', t('ribbon.label.newMeasure'), 'newMeasure', {
    enabled: blocker === null,
    title: blocker ?? t('ribbon.tip.newMeasure', { table: table?.name ?? '' }),
    onclick: () => {
      if (table) ctx.act.newMeasure(table)
    },
  })
}

/** New table: a calculated table written in the formula bar. */
function newTable(ctx: RibbonContext) {
  const blocker = newTableBlocker(ctx.hasBackend && ctx.localModel)
  return button('new-table', t('ribbon.label.newTable'), 'newTable', {
    enabled: blocker === null,
    title: blocker ?? t('ribbon.tip.newTable'),
    onclick: ctx.act.newTable,
  })
}

/** Calculation group (Modeling, Model view Home): a new calculation group with one item (M11.1). */
function calcGroup(ctx: RibbonContext) {
  const blocker = calcGroupBlocker(ctx.hasBackend && ctx.localModel)
  return button('calculation-group', t('ribbon.label.calculationGroup'), 'calcGroup', {
    enabled: blocker === null,
    title: blocker ?? t('ribbon.tip.calcGroup'),
    onclick: ctx.act.newCalcGroup,
  })
}

/** New parameter (Modeling): Numeric range, a what-if parameter (M11.3), and Fields, a field parameter (M11.2); edits the selected field parameter. */
function newParameter(ctx: RibbonContext) {
  const blocker = fieldParameterBlocker(ctx.hasBackend && ctx.localModel)
  const fp = ctx.fieldParameter
  return button('new-parameter', t('ribbon.label.newParameter'), 'newParameter', {
    enabled: blocker === null,
    title: blocker ?? t('ribbon.tip.newParameter'),
    menu: [
      {
        label: t('ribbon.label.numericRange'),
        icon: 'newParameter',
        enabled: blocker === null,
        title: blocker ?? t('ribbon.tip.numericRange'),
        onclick: ctx.act.newWhatIf,
      },
      {
        label: t('ribbon.label.fields'),
        icon: 'newParameter',
        enabled: blocker === null,
        title: blocker ?? t('ribbon.tip.addFieldParameter'),
        onclick: ctx.act.newFieldParameter,
      },
      {
        label: fp ? t('ribbon.tip.editFieldsOf', { name: fp.name }) : t('ribbon.label.editFields'),
        icon: 'settings',
        enabled: blocker === null && fp !== null,
        title: blocker ?? (fp ? t('ribbon.tip.changeFields', { name: fp.name }) : t('ribbon.tip.selectFieldParameter')),
        onclick: () => {
          if (fp) ctx.act.editFieldParameter(fp.tableId)
        },
      },
    ],
  })
}

/** Table tools → Calendars → Mark as date table: a dropdown with Mark as date table and Date table settings. */
function markDateTable(ctx: RibbonContext, tbl: TableDto) {
  const editable = ctx.hasBackend && ctx.localModel
  const blocker = dateTableBlocker(tbl, editable)
  return button('mark-date-table', t('ribbon.label.markDateTable'), 'markDateTable', {
    enabled: blocker === null,
    title: blocker ?? (isDateTable(tbl) ? t('ribbon.tip.dateMarked', { name: tbl.name }) : t('ribbon.tip.markDate', { name: tbl.name })),
    menu: dateTableMenu(tbl, editable, ctx.act.markDateTable),
  })
}

/** Column tools → Groups → Data groups: New data group, or Edit data groups of a group column. */
function dataGroups(ctx: RibbonContext, target: { table: TableDto; column: ColumnDto } | null) {
  const blocker = target ? groupBlocker(target.table, target.column, ctx.hasBackend && ctx.localModel) : t('ribbon.tip.selectColumnFirst')
  const isGroup = target?.column.isGroup ?? false
  const name = target?.column.name ?? ''
  const open = () => {
    if (target) ctx.act.dataGroups(target.table, target.column)
  }
  return button('data-groups', t('ribbon.label.dataGroups'), 'dataGroups', {
    enabled: blocker === null,
    title: blocker ?? (isGroup ? t('ribbon.tip.groupsOf', { name }) : t('ribbon.tip.groupValues', { name })),
    menu: [
      {
        label: t('ribbon.label.newDataGroup'),
        icon: 'dataGroups',
        enabled: blocker === null && !isGroup,
        title: blocker ?? (isGroup ? t('ribbon.tip.groupColumn', { name }) : t('ribbon.tip.groupValuesShort', { name })),
        onclick: open,
      },
      {
        label: t('ribbon.label.editDataGroups'),
        icon: 'settings',
        enabled: blocker === null && isGroup,
        title: blocker ?? (isGroup ? t('ribbon.tip.groupsOf', { name }) : t('ribbon.tip.notGroupColumn', { name })),
        onclick: open,
      },
    ],
  })
}

/** Enter data: a static table typed or pasted into the Create Table dialog. */
function enterData(ctx: RibbonContext) {
  const blocker = enterDataBlocker(ctx.hasBackend && ctx.localModel)
  return button('enter-data', t('ribbon.label.enterData'), 'enterData', {
    enabled: blocker === null,
    title: blocker ?? t('ribbon.tip.enterData'),
    onclick: ctx.act.enterData,
  })
}

/**
 * Security: Manage roles (`security.role.*`), View as (row-level security, perspectives and
 * cultures, `security.viewAs`), Perspectives (`model.perspective.*`) and Translations
 * (`model.culture.*`, `model.translation.set`); the last two are DashCraft additions: Desktop has
 * no perspective or translation editor.
 */
function security(ctx: RibbonContext): RibbonGroup {
  const { roles, perspectives, active, label } = ctx.security
  const cultures = ctx.security.cultures ?? null
  const manage = ctx.hasBackend ? rolesBlocker(ctx.localModel) : t('ribbon.tip.manageRolesNeedsDesktop')
  const enabled = ctx.hasBackend && ctx.localModel && ((roles ?? 0) > 0 || (perspectives ?? 0) > 0 || (cultures ?? 0) > 0)
  const title = !ctx.hasBackend
    ? undefined
    : !ctx.localModel
      ? t('ribbon.tip.viewAsNeedsModel')
      : roles == null
        ? t('ribbon.tip.viewAsReadingRoles')
        : roles === 0 && (perspectives ?? 0) === 0 && (cultures ?? 0) === 0
          ? t('ribbon.tip.viewAsNoRoles')
          : active
            ? t('ribbon.tip.viewAsActive', { label })
            : t('ribbon.tip.viewAs')
  return group(
    'security',
    t('ribbon.group.security'),
    button('manage-roles', t('ribbon.label.manageRoles'), 'manageRoles', {
      enabled: manage === null && roles != null,
      title: manage ?? (roles == null ? t('ribbon.tip.manageRolesReading') : t('ribbon.tip.manageRoles')),
      onclick: ctx.act.manageRoles,
    }),
    button('view-as', t('ribbon.label.viewAs'), 'viewAs', { enabled, pressed: active, title, onclick: ctx.act.viewAs }),
    button('perspectives', t('ribbon.label.perspectives'), 'perspectives', {
      enabled: manage === null && perspectives != null,
      title: manage
        ? manage.replace(t('ribbon.label.manageRoles'), t('ribbon.label.perspectives'))
        : perspectives == null
          ? t('ribbon.tip.perspectivesReading')
          : t('ribbon.tip.perspectives'),
      onclick: ctx.act.perspectives,
    }),
    button('translations', t('ribbon.label.translations'), 'language', {
      enabled: manage === null && cultures != null,
      title: manage
        ? manage.replace(t('ribbon.label.manageRoles'), t('ribbon.label.translations'))
        : cultures == null
          ? t('ribbon.tip.translationsReading')
          : t('ribbon.tip.translations'),
      onclick: ctx.act.translations,
    }),
  )
}

function share(): RibbonGroup[] {
  return [group('sensitivity', t('ribbon.label.sensitivity'), off('sensitivity', t('ribbon.label.sensitivity'), 'sensitivity')), group('share', t('ribbon.group.share'), off('publish', t('ribbon.label.publish'), 'publish'))]
}

function homeTab(ctx: RibbonContext): RibbonTab {
  const groups: RibbonGroup[] = [clipboard()]
  switch (ctx.view) {
    case 'report':
      groups.push(
        data(ctx),
        queries(ctx),
        group('insert', t('ribbon.tab.insert'), off('new-visual', t('ribbon.label.newVisual'), 'newVisual'), off('text-box', t('ribbon.label.textBox'), 'textBox'), off('more-visuals', t('ribbon.label.moreVisuals'), 'moreVisuals')),
        calculations(ctx),
        aiGroup(ctx, selectedMeasure(ctx)),
        ...share(),
      )
      break
    case 'table':
      groups.push(data(ctx), queries(ctx), calculations(ctx), aiGroup(ctx, selectedMeasure(ctx)), ...share())
      break
    case 'model':
      groups.push(
        data(ctx),
        queries(ctx),
        group('relationships', t('ribbon.label.relationships'), manageRelationships(ctx)),
        calculations(ctx),
        aiGroup(ctx, selectedMeasure(ctx)),
        security(ctx),
        ...share(),
      )
      break
    case 'dax':
    case 'tmdl': {
      const editable = ctx.view === 'dax'
      groups.push(
        group(
          'editing',
          t('ribbon.group.editing'),
          off('format', t('ribbon.label.format'), 'format'),
          button('comment', t('ribbon.label.comment'), 'comment', { enabled: editable, title: editable ? t('ribbon.tip.comment') : undefined, onclick: () => ctx.act.daxComment(true) }),
          button('uncomment', t('ribbon.label.uncomment'), 'uncomment', { enabled: editable, title: editable ? t('ribbon.tip.uncomment') : undefined, onclick: () => ctx.act.daxComment(false) }),
          off('find', t('ribbon.label.find'), 'find'),
          off('replace', t('ribbon.label.replace'), 'replace'),
          off('command-palette', t('ribbon.label.commandPalette'), 'commandPalette'),
        ),
      )
      break
    }
  }
  return { id: 'home', label: t('ribbon.tab.home'), groups }
}

function insertTab(): RibbonTab {
  return {
    id: 'insert',
    label: t('ribbon.tab.insert'),
    groups: [
      group('pages', t('ribbon.label.pages'), off('new-page', t('ribbon.label.newPage'), 'newPage')),
      group('visuals', t('ribbon.group.visuals'), off('new-visual', t('ribbon.label.newVisual'), 'newVisual'), off('more-visuals', t('ribbon.label.moreVisuals'), 'moreVisuals')),
      group(
        'ai-visuals',
        t('ribbon.group.aiVisuals'),
        off('key-influencers', t('ribbon.label.keyInfluencers'), 'keyInfluencers'),
        off('decomposition-tree', t('ribbon.label.decompositionTree'), 'decompositionTree'),
        off('qna', t('ribbon.label.qna'), 'qna'),
        off('narrative', t('ribbon.label.narrative'), 'narrative'),
      ),
      group('power-platform', 'Power Platform', off('paginated', t('ribbon.label.paginated'), 'paginated'), off('power-apps', 'Power Apps', 'powerApps'), off('power-automate', 'Power Automate', 'powerAutomate')),
      group('elements', t('ribbon.group.elements'), off('text-box', t('ribbon.label.textBox'), 'textBox'), off('buttons', t('ribbon.label.buttons'), 'buttons'), off('shapes', t('ribbon.label.shapes'), 'shapes'), off('image', t('ribbon.label.image'), 'image')),
      group('sparklines', t('ribbon.group.sparklines'), off('add-sparkline', t('ribbon.label.add'), 'sparklines')),
    ],
  }
}

function modelingTab(ctx: RibbonContext): RibbonTab {
  return {
    id: 'modeling',
    label: t('ribbon.tab.modeling'),
    groups: [
      group('relationships', t('ribbon.label.relationships'), manageRelationships(ctx)),
      group(
        'calculations',
        t('ribbon.group.calculations'),
        newMeasure(ctx),
        off('quick-measure', t('ribbon.label.quickMeasure'), 'quickMeasure'),
        newColumn(ctx),
        newTable(ctx),
        calcGroup(ctx),
      ),
      aiGroup(ctx, selectedMeasure(ctx)),
      group('parameters', t('ribbon.group.parameters'), newParameter(ctx)),
      group('page-refresh', t('ribbon.group.pageRefresh'), off('change-detection', t('ribbon.label.changeDetection'), 'pageRefresh')),
      security(ctx),
      group(
        'qna',
        t('ribbon.label.qna'),
        off('qna-setup', t('ribbon.label.qnaSetup'), 'qnaSetup'),
        stack('qna-stack', offSmall('language', t('ribbon.label.language'), 'language'), offSmall('linguistic-schema', t('ribbon.label.linguisticSchema'), 'linguisticSchema')),
      ),
    ],
  }
}

function designTab(ctx: RibbonContext): RibbonTab {
  return {
    id: 'design',
    label: t('ribbon.tab.design'),
    groups: [
      group(
        'themes',
        t('ribbon.group.themes'),
        { kind: 'themes', id: 'theme-gallery-view', theme: ctx.theme },
        off('theme-gallery', t('ribbon.label.themeGallery'), 'themeGallery'),
        stack('theme-stack', offSmall('customize-theme', t('ribbon.label.customizeTheme'), 'customizeTheme'), offSmall('download-theme', t('ribbon.label.downloadTheme'), 'downloadTheme'), offSmall('import-theme', t('ribbon.label.importTheme'), 'importTheme')),
      ),
      group('customize-page', t('ribbon.group.customizePage'), off('page-size', t('ribbon.label.pageSize'), 'pageSize'), off('page-background', t('ribbon.label.pageBackground'), 'pageBackground'), off('wallpaper', t('ribbon.label.wallpaper'), 'wallpaper')),
      group('design-help', t('ribbon.tab.help'), off('theme-help', t('ribbon.label.themeHelp'), 'help')),
    ],
  }
}

function viewTab(ctx: RibbonContext): RibbonTab {
  const { act } = ctx
  const mode = (m: ZoomMode, label: string): MenuItem => ({ label, checked: ctx.zoomMode === m, enabled: ctx.hasReport, onclick: () => act.setZoomMode(m) })
  return {
    id: 'view',
    label: t('ribbon.tab.view'),
    groups: [
      group(
        'scale',
        t('ribbon.group.scale'),
        button('page-view', t('ribbon.label.pageView'), 'pageView', {
          enabled: ctx.hasReport,
          title: t('ribbon.tip.pageView'),
          menu: [mode('fitPage', t('ribbon.label.fitPage')), mode('fitWidth', t('ribbon.label.fitWidth')), mode('actual', t('ribbon.label.actualSize'))],
        }),
      ),
      group('mobile', t('ribbon.group.mobile'), off('mobile-layout', t('ribbon.label.mobileLayout'), 'mobileLayout')),
      group('page-options', t('ribbon.group.pageOptions'), stack('page-options-stack', offSmall('gridlines', t('ribbon.label.gridlines'), 'gridlines'), offSmall('snap-to-grid', t('ribbon.label.snapToGrid'), 'snapToGrid'), offSmall('lock-objects', t('ribbon.label.lockObjects'), 'lockObjects'))),
      group(
        'show-panes',
        t('ribbon.group.showPanes'),
        button('pane-filters', t('ribbon.label.filters'), 'filter', { enabled: ctx.hasReport, pressed: ctx.panes.filters, title: t('ribbon.tip.paneFilters'), onclick: () => act.togglePane('filters') }),
        button('pane-bookmarks', t('ribbon.label.bookmarks'), 'bookmarks', { enabled: ctx.hasReport, pressed: ctx.panes.bookmarks, title: t('ribbon.tip.paneBookmarks'), onclick: () => act.togglePane('bookmarks') }),
        button('pane-selection', t('ribbon.label.selection'), 'selection', { enabled: ctx.hasReport, pressed: ctx.panes.selection, title: t('ribbon.tip.paneSelection'), onclick: () => act.togglePane('selection') }),
        off('pane-performance', t('ribbon.label.performanceAnalyzer'), 'performance'),
        off('pane-sync-slicers', t('ribbon.label.syncSlicers'), 'syncSlicers'),
      ),
      group(
        'dashcraft-canvas',
        'DashCraft',
        button('pane-properties', t('ribbon.label.properties'), 'settings', {
          enabled: ctx.hasDoc,
          pressed: ctx.panes.properties,
          title: t('ribbon.tip.properties'),
          onclick: () => act.togglePane('properties'),
        }),
        button('reset-default', t('ribbon.label.resetDefault'), 'undo', {
          enabled: ctx.hasReport && ctx.canReset,
          title: ctx.canReset
            ? t('ribbon.tip.resetDefault')
            : t('ribbon.tip.resetDefaultClean'),
          onclick: act.resetToDefault,
        }),
        button('canvas-outline', t('ribbon.label.outline'), 'hierarchy', {
          enabled: ctx.hasReport,
          pressed: ctx.canvasMode === 'outline',
          title: t('ribbon.tip.outline'),
          onclick: () => act.setCanvasMode(ctx.canvasMode === 'outline' ? 'wireframe' : 'outline'),
        }),
      ),
    ],
  }
}

function optimizeTab(): RibbonTab {
  return {
    id: 'optimize',
    label: t('ribbon.tab.optimize'),
    groups: [
      group('optimize-queries', t('ribbon.group.queries'), off('pause-visuals', t('ribbon.label.pauseVisuals'), 'pause'), off('refresh-visuals', t('ribbon.label.refreshVisuals'), 'refresh')),
      group('optimize-report', t('ribbon.group.optimizeReport'), off('optimization-presets', t('ribbon.label.optimizationPresets'), 'optimizationPresets')),
      group('review', t('ribbon.group.review'), off('performance-analyzer', t('ribbon.label.performanceAnalyzer'), 'performance')),
      group('apply', t('ribbon.group.apply'), off('apply-all-slicers', t('ribbon.label.applyAllSlicers'), 'applySlicers')),
    ],
  }
}

function helpTab(ctx: RibbonContext): RibbonTab {
  return {
    id: 'help',
    label: t('ribbon.tab.help'),
    groups: [
      group(
        'help',
        t('ribbon.tab.help'),
        off('guided-learning', t('ribbon.label.guidedLearning'), 'guidedLearning'),
        off('documentation', t('ribbon.label.documentation'), 'documentation'),
        off('training-videos', t('ribbon.label.trainingVideos'), 'training'),
        off('support', t('ribbon.label.support'), 'support'),
        button('about', t('ribbon.label.about'), 'about', { enabled: true, title: t('ribbon.tip.about'), onclick: ctx.act.about }),
      ),
      group('community', t('ribbon.label.community'), off('blog', 'Blog', 'blog'), off('community', t('ribbon.label.community'), 'community'), off('submit-idea', t('ribbon.label.submitIdea'), 'idea')),
    ],
  }
}

/** Measure tools → Home table: a list of the tables that can hold the measure (read-only without a local model). */
function homeTable(ctx: RibbonContext, m: MeasureDto, tbl: TableDto) {
  if (!ctx.hasBackend || !ctx.localModel) return field('home-table', t('ribbon.label.homeTable'), tbl.name, { icon: 'table', width: 170 })
  return field('home-table', t('ribbon.label.homeTable'), tbl.name, {
    icon: 'table',
    width: 170,
    title: t('ribbon.tip.homeTable', { name: m.name }),
    options: homeTableOptions(ctx.tables, tbl.name),
    onchange: (table) => {
      if (table !== tbl.name) ctx.act.moveMeasure(m, table)
    },
  })
}

const DYNAMIC_REASON = t('ribbon.tip.dynamicReason')

/**
 * Measure tools / Column tools → Formatting, as in Desktop: the Format list, then Currency, %,
 * the thousands separator, the decimal buttons and Decimal places (`reason`: why it is read-only).
 */
function formatControls(ctx: RibbonContext, target: FormatTarget, state: FormatState, reason: string | undefined): RibbonControl[] {
  const c = state.controls
  if (reason !== undefined) return [field('format', t('ribbon.label.format'), state.formatString ?? 'General', { width: 140, title: reason })]
  const apply = (change: FormatChange) => ctx.act.applyFormat(target, change)
  const spec = (s: ReturnType<typeof setCurrency>) => apply(s ? { spec: s } : null)
  const dynamic = state.owner.kind === 'measure' && state.owner.dynamic
  const why = (applies: boolean, what: string) => (dynamic ? DYNAMIC_REASON : applies ? undefined : t('ribbon.tip.formatApplies', { what, kind: KIND_LABELS[c.kind] }))
  const numbers = state.owner.kind === 'measure' || ['int64', 'double', 'decimal'].includes(state.owner.dataType)
  const currencyReason = dynamic ? DYNAMIC_REASON : numbers ? undefined : t('ribbon.tip.currencyFormats')
  const current = c.kind === 'currency' ? (c.currency ?? 'en-US') : null
  const currency = small('format-currency', t('ribbon.label.currency'), 'currency', {
    enabled: currencyReason === undefined,
    title: currencyReason ?? t('ribbon.tip.currency'),
    menu: currencyOptions(ctx.formatCatalog, current).map((o): MenuItem => ({ label: o.label, checked: o.value === current, onclick: () => spec(setCurrency(c, o.value)) })),
  })
  const percentReason = why(percentApplies(c), t('ribbon.label.percentage'))
  const percent = small('format-percent', t('ribbon.label.percentage'), 'percent', { enabled: percentReason === undefined, pressed: c.kind === 'percentage', title: percentReason ?? t('ribbon.tip.percentage'), onclick: () => spec(togglePercent(c)) })
  const thousandsReason = why(thousandsApplies(c), t('ribbon.tip.thousandsReason'))
  const thousands = small('format-thousands', t('ribbon.label.thousandsSeparator'), 'thousands', { enabled: thousandsReason === undefined, pressed: c.thousands, title: thousandsReason ?? t('ribbon.tip.thousands'), onclick: () => spec(setThousands(c, !c.thousands)) })
  const decimalsReason = why(decimalsApply(c), t('ribbon.label.decimalPlaces'))
  const more = small('format-decimals-up', t('ribbon.label.increaseDecimals'), 'decimalsUp', { enabled: decimalsReason === undefined, title: decimalsReason ?? t('ribbon.tip.moreDecimals', { max: MAX_DECIMALS }), onclick: () => spec(stepDecimals(c, 1)) })
  const fewer = small('format-decimals-down', t('ribbon.label.decreaseDecimals'), 'decimalsDown', { enabled: decimalsReason === undefined, title: decimalsReason ?? t('ribbon.tip.decreaseDecimals'), onclick: () => spec(stepDecimals(c, -1)) })
  const shown = decimalsValue(c) || t('ribbon.label.auto')
  const places =
    decimalsReason === undefined
      ? field('decimal-places', t('ribbon.label.decimalPlaces'), shown, { width: 50, title: t('ribbon.tip.decimalPlaces', { max: MAX_DECIMALS }), oncommit: (v) => apply(formatChange(state, 'decimals', v, ctx.formatCatalog)) })
      : field('decimal-places', t('ribbon.label.decimalPlaces'), dynamic ? '' : shown, { width: 50, title: decimalsReason })
  return [
    field('format', t('ribbon.label.format'), formatValue(state.owner, c), { width: 140, title: t('ribbon.tip.formatPresets'), options: formatOptions(state.owner, c), onchange: (v) => apply(formatChange(state, 'kind', v, ctx.formatCatalog)) }),
    row('format-number', currency, percent, thousands, more, fewer),
    places,
  ]
}

function measureTools(ctx: RibbonContext, m: MeasureDto, table: TableDto): RibbonTab {
  const state: FormatState = { owner: { kind: 'measure', dynamic: m.formatStringDefinition != null }, controls: m.format, formatString: m.formatString }
  const reason = !ctx.hasBackend || !ctx.localModel ? READ_ONLY : undefined
  return {
    id: 'measure-tools',
    label: t('ribbon.tab.measureTools'),
    contextual: true,
    groups: [
      group('structure', t('ribbon.group.structure'), field('name', t('ribbon.label.name'), m.name, { icon: 'tag', width: 170 }), homeTable(ctx, m, table)),
      group('formatting', t('ribbon.group.formatting'), ...formatControls(ctx, { kind: 'measure', measure: m }, state, reason), field('display-folder', t('ribbon.label.displayFolder'), m.displayFolder ?? '', { width: 150 })),
      group('calculations', t('ribbon.group.calculations'), newMeasure(ctx, table), off('quick-measure', t('ribbon.label.quickMeasure'), 'quickMeasure')),
      group(
        'dashcraft-kpi',
        'DashCraft',
        button('kpi', 'KPI', 'kpi', {
          enabled: reason === undefined,
          pressed: m.hasKpi,
          title: reason ?? t('ribbon.tip.kpi', { action: m.hasKpi ? t('ribbon.label.edit') : t('ribbon.label.add'), name: m.name }),
          onclick: () => ctx.act.openKpi(m),
        }),
      ),
      group(
        'ai',
        t('ribbon.label.ai'),
        button('ai-explain', t('ribbon.label.explainWithAi'), 'ai', {
          enabled: ctx.ai.ready && ctx.localModel,
          title: ctx.ai.ready ? (ctx.localModel ? t('ribbon.tip.explainMeasureShort', { name: m.name }) : t('ribbon.tip.needsLocalModel')) : (ctx.ai.reason ?? undefined),
          onclick: () => ctx.act.explainMeasure(m, table),
        }),
      ),
    ],
  }
}

const READ_ONLY = t('ribbon.error.readOnly')

/** The grid column of the Table view, or the Data pane's column, for Column tools. */
interface ColumnInfo {
  name: string
  dataType: string
  formatString: string | null
  derived?: boolean
}

/**
 * Column tools: Name, Data type, Format, Summarization, Data category and Sort by column edit
 * `model` (the model column; `null` for a session-only derived column, read-only) as one undo
 * step each; Data groups opens the Groups dialog.
 */
function columnTools(ctx: RibbonContext, c: ColumnInfo, model: ColumnDto | null, table: TableDto | null): RibbonTab {
  const editable = ctx.canEdit && model !== null && model.kind !== 'rowNumber'
  const reason = model === null ? (dataTypeBlocker({ kind: 'derived' }) ?? undefined) : !ctx.canEdit ? READ_ONLY : undefined
  const edit = (f: ColumnToolsField) => (value: string) => {
    if (model) ctx.act.editColumn(model, f, value)
  }
  const typeBlocker = model ? dataTypeBlocker(model) : dataTypeBlocker({ kind: 'derived' })
  const name =
    editable && model
      ? field('name', t('ribbon.label.name'), model.name, { icon: 'tag', width: 160, title: t('ribbon.tip.nameEnter'), oncommit: (v) => ctx.act.rename(model.id, model.name, v) })
      : field('name', t('ribbon.label.name'), c.name, { icon: 'tag', width: 160, title: reason })
  const dataType =
    editable && model && typeBlocker === null
      ? field('data-type', t('ribbon.label.dataType'), model.dataType, {
          width: 160,
          title: model.kind === 'data' ? t('ribbon.tip.dataTypeLoaded') : t('ribbon.tip.dataTypeComputed'),
          options: withCurrent(DATA_TYPES, model.dataType),
          onchange: edit('dataType'),
        })
      : field('data-type', t('ribbon.label.dataType'), dataTypeLabel(c.dataType), { width: 160, title: typeBlocker ?? reason })
  const format =
    editable && model
      ? formatControls(ctx, { kind: 'column', column: model }, { owner: { kind: 'column', dataType: model.dataType }, controls: model.format, formatString: model.formatString }, undefined)
      : [field('format', t('ribbon.label.format'), c.formatString ?? 'General', { width: 140, title: reason })]
  const summarizeBy = summarizeByValue(model?.summarizeBy)
  const summarization =
    editable && model
      ? field('summarization', t('ribbon.label.summarization'), summarizeBy, { width: 120, options: withCurrent(SUMMARIZE_BY, summarizeBy), onchange: edit('summarizeBy') })
      : field('summarization', t('ribbon.label.summarization'), model?.summarizeBy ?? t('ribbon.label.default'), { width: 120, title: reason })
  const category = dataCategoryValue(model?.dataCategory)
  const dataCategory =
    editable && model
      ? field('data-category', t('ribbon.label.dataCategory'), category, { width: 120, options: withCurrent(DATA_CATEGORIES, category), onchange: edit('dataCategory') })
      : field('data-category', t('ribbon.label.dataCategory'), model?.dataCategory ?? t('ribbon.label.uncategorized'), { width: 120, title: reason })
  const sortBy =
    editable && model && table
      ? button('sort-by-column', t('ribbon.label.sortByColumn'), 'sortByColumn', {
          enabled: true,
          title: model.sortByColumn ? t('ribbon.tip.sortedBy', { column: model.sortByColumn }) : t('ribbon.tip.chooseSortColumn'),
          menu: sortByChoices(table, model).map((o): MenuItem => ({ label: o.label, checked: o.checked, onclick: () => edit('sortByColumn')(o.value) })),
        })
      : button('sort-by-column', t('ribbon.label.sortByColumn'), 'sortByColumn', { title: reason ?? t('ribbon.tip.sortUnavailable') })
  const groups: RibbonGroup[] = [
    group('structure', t('ribbon.group.structure'), name, dataType),
    group('formatting', t('ribbon.group.formatting'), ...format),
    group('properties', t('ribbon.label.properties'), summarization, dataCategory),
    group('sort', t('ribbon.label.sort'), sortBy),
    group('groups', t('ribbon.group.groups'), dataGroups(ctx, model && table ? { table, column: model } : null)),
    group('relationships', t('ribbon.label.relationships'), manageRelationships(ctx)),
    group('calculations', t('ribbon.group.calculations'), newColumn(ctx)),
  ]
  if (ctx.view === 'table') {
    const text = c.dataType === 'string' && !c.derived
    groups.push(
      group(
        'dashcraft-analyze',
        'DashCraft',
        button('column-stats', t('ribbon.label.columnStatistics'), 'stats', { enabled: true, title: t('ribbon.tip.columnStatistics'), onclick: () => ctx.act.columnStats(c.name) }),
        button('parse-people', t('ribbon.label.parsePeople'), 'people', {
          enabled: text && ctx.hasBackend,
          title: text ? t('ribbon.tip.parsePeople') : t('ribbon.tip.needsTextColumn'),
          onclick: () => ctx.act.parsePeople(c.name),
        }),
      ),
    )
  }
  return { id: 'column-tools', label: t('ribbon.tab.columnTools'), contextual: true, groups }
}

function tableTools(ctx: RibbonContext, table: TableDto): RibbonTab {
  const groups: RibbonGroup[] = [
    group(
      'structure',
      t('ribbon.group.structure'),
      ctx.canEdit && table.kind !== 'remote'
        ? field('name', t('ribbon.label.name'), table.name, { icon: 'tag', width: 170, title: t('ribbon.tip.nameEnterM'), oncommit: (v) => ctx.act.rename(table.id, table.name, v) })
        : field('name', t('ribbon.label.name'), table.name, { icon: 'tag', width: 170, title: ctx.canEdit ? t('ribbon.tip.remoteTableRename') : READ_ONLY }),
    ),
    group('calendars', t('ribbon.group.calendars'), markDateTable(ctx, table)),
    group('relationships', t('ribbon.label.relationships'), manageRelationships(ctx)),
    group('calculations', t('ribbon.group.calculations'), newMeasure(ctx, table), off('quick-measure', t('ribbon.label.quickMeasure'), 'quickMeasure'), newColumn(ctx, table), newTable(ctx)),
  ]
  const fp = ctx.fieldParameter
  if (fp && fp.tableId === table.id) {
    groups.push(
      group(
        'field-parameter',
        t('ribbon.label.fieldParameter'),
        button('edit-field-parameter', t('ribbon.label.editFields'), 'newParameter', {
          enabled: ctx.canEdit,
          title: ctx.canEdit ? t('ribbon.tip.changeFields', { name: fp.name }) : READ_ONLY,
          onclick: () => ctx.act.editFieldParameter(fp.tableId),
        }),
      ),
    )
  }
  if (ctx.view === 'table') {
    const remote = table.kind === 'remote'
    groups.push(
      group(
        'dashcraft-data',
        'DashCraft',
        button('refresh-table', t('ribbon.label.refreshTable'), 'refresh', {
          enabled: !remote && ctx.canRefresh && !ctx.refreshing,
          title: t('ribbon.tip.refreshTable'),
          onclick: () => ctx.act.refreshTable(table.name),
        }),
        button('load-csv', t('ribbon.label.loadCsvShort'), 'csv', {
          enabled: ctx.tableCanLoadCsv && ctx.hasBackend && !ctx.refreshing,
          title: ctx.tableCanLoadCsv ? t('ribbon.tip.loadCsv') : t('ribbon.tip.noCsvCalculated'),
          onclick: () => ctx.act.loadCsv(table.name),
        }),
        stack(
          'table-mode',
          small('mode-rows', t('ribbon.label.modeRows'), 'data', { enabled: true, pressed: ctx.tableMode === 'grid', title: t('ribbon.tip.modeRows'), onclick: () => ctx.act.setTableMode('grid') }),
          small('mode-schema', t('ribbon.label.modeSchema'), 'column', { enabled: true, pressed: ctx.tableMode === 'schema', title: t('ribbon.tip.modeSchema'), onclick: () => ctx.act.setTableMode('schema') }),
        ),
      ),
    )
  }
  return { id: 'table-tools', label: t('ribbon.tab.tableTools'), contextual: true, groups }
}

/** The ribbon tabs for the current view and selection (File is rendered by the ribbon). */
export function buildRibbon(ctx: RibbonContext): RibbonTab[] {
  const tabs: RibbonTab[] = [homeTab(ctx)]
  if (ctx.view === 'report') tabs.push(insertTab(), modelingTab(ctx), designTab(ctx), viewTab(ctx), optimizeTab())
  tabs.push(helpTab(ctx))
  const sel = ctx.selection
  if (ctx.view === 'report' && sel) {
    if (sel.kind === 'measure') tabs.push(measureTools(ctx, sel.measure, sel.table))
    else if (sel.kind === 'column') tabs.push(columnTools(ctx, sel.column, sel.column, sel.table))
    else tabs.push(tableTools(ctx, sel.table))
  }
  if (ctx.view === 'table' && ctx.table) {
    tabs.push(tableTools(ctx, ctx.table))
    if (ctx.column) {
      const model = ctx.column.derived ? null : (ctx.table.columns.find((c) => c.name === ctx.column?.name) ?? null)
      tabs.push(columnTools(ctx, ctx.column, model, ctx.table))
    }
  }
  return tabs
}
