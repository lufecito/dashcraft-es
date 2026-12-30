// Tests of the Spanish interface catalog and lookup helpers (src/lib/i18n.ts): static Spanish
// default, English source fallback, placeholder parity and interpolation, count selection, and
// the document language. Synthetic strings only. Run with `node --test tests/i18n.test.ts`.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { en, es } from '../src/lib/i18n/catalog.ts'
import { formatMessage, t, tCount, translateMessage } from '../src/lib/i18n.ts'
import { plural } from '../src/lib/format.ts'
import { autoDateBlocker } from '../src/lib/autoDate.ts'
import { deleteTitle } from '../src/lib/deletion.ts'
import { kpiParams } from '../src/lib/kpi.ts'
import { roleNameError } from '../src/lib/roles.ts'
import { whatIfBlocker } from '../src/lib/whatIf.ts'

const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()

test('Spanish is the static default for the opening experience', () => {
  assert.equal(t('opening.home.title'), 'Te damos la bienvenida a DashCraft')
  assert.equal(t('opening.home.openFile'), 'Abrir archivo')
  assert.equal(t('opening.open.browse'), 'Examinar este dispositivo')
  assert.equal(t('recent.empty'), 'Los archivos y carpetas que abras aparecerán aquí.')
  assert.equal(t('opening.busy', { file: 'ventas.pbix' }), 'Abriendo ventas.pbix…')
  assert.equal(t('opening.welcome.title'), 'Abre un archivo de Power BI')
  assert.equal(t('report.empty.noPages'), 'El informe no tiene páginas.')
})

test('every English source message has a Spanish translation with the same placeholders', () => {
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort())
  for (const [key, english] of Object.entries(en)) {
    const spanish = es[key as keyof typeof en]
    assert.ok(spanish && spanish.trim().length > 0, `${key}: missing Spanish message`)
    assert.notEqual(spanish, english, `${key}: Spanish message is still English`)
    assert.deepEqual(placeholders(spanish), placeholders(english), `${key}: placeholders differ`)
  }
})

test('lookup falls back to the English source when Spanish is missing, and interpolates values', () => {
  const source = { greeting: 'Hello {name}', remaining: '{count} items left' }
  assert.equal(translateMessage(source, { greeting: 'Hola {name}' }, 'greeting', { name: 'Ana' }), 'Hola Ana')
  assert.equal(translateMessage(source, {}, 'remaining', { count: 3 }), '3 items left')
  assert.equal(translateMessage(source, { greeting: '' }, 'greeting', { name: 'Ana' }), 'Hello Ana')
  assert.equal(translateMessage(source, {}, 'unknown.key'), 'unknown.key')
  assert.equal(formatMessage('Hola {name}', {}), 'Hola {name}')
})

test('count messages select singular or plural and format numbers for Spanish', () => {
  assert.equal(tCount('opening.count.tableOne', 'opening.count.tableOther', 1), '1 tabla')
  assert.equal(tCount('opening.count.tableOne', 'opening.count.tableOther', 3), '3 tablas')
  assert.equal(tCount('opening.count.measureOne', 'opening.count.measureOther', 1), '1 medida')
  assert.equal(tCount('opening.count.reportOne', 'opening.count.reportOther', 12000), `${(12000).toLocaleString('es')} informes`)
  assert.equal(
    t('opening.opened', {
      file: 'ventas.pbix',
      tables: tCount('opening.count.tableOne', 'opening.count.tableOther', 2),
      measures: tCount('opening.count.measureOne', 'opening.count.measureOther', 1),
      reports: tCount('opening.count.reportOne', 'opening.count.reportOther', 0),
    }),
    'Se abrió ventas.pbix: 2 tablas, 1 medida, 0 informes',
  )
})

test('the document declares Spanish as its language', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<html\s+lang="es">/)
  assert.doesNotMatch(html, /lang="en"/)
})

test('the shell and navigation surfaces have Spanish messages', () => {
  assert.equal(t('shell.ribbon.file'), 'Archivo')
  assert.equal(t('shell.titleBar.qat'), 'Barra de herramientas de acceso rápido')
  assert.equal(t('shell.view.report'), 'Vista de informe')
  assert.equal(t('shell.pages.new'), 'Nueva página')
  assert.equal(t('shell.formula.commit'), 'Confirmar')
  assert.equal(t('shell.drop.title'), 'Suelta para abrir')
  assert.equal(t('shell.toast.dismiss'), 'Descartar')
  assert.equal(t('shell.statusBar.zoomIn'), 'Acercar')
  assert.equal(t('backstage.nav.export'), 'Exportar')
  assert.equal(t('backstage.export.title'), 'Exportar')
  assert.equal(t('ribbon.group.clipboard'), 'Portapapeles')
  assert.equal(t('ribbon.label.paste'), 'Pegar')
  assert.equal(t('app.status.ready'), 'Listo')
  assert.equal(t('app.status.refreshCancelled'), 'Actualización cancelada; se conservan los datos anteriores')
})

test('plural applies Spanish plural rules and formats the count for Spanish', () => {
  assert.equal(plural(1, 'tabla'), '1 tabla')
  assert.equal(plural(2, 'tabla'), '2 tablas')
  assert.equal(plural(2, 'relación'), '2 relaciones')
  assert.equal(plural(2, 'luz'), '2 luces')
  assert.equal(plural(2, 'archivo'), '2 archivos')
  assert.equal(plural(0, 'fila'), '0 filas')
  assert.equal(plural(12000, 'fila'), `${(12000).toLocaleString('es')} filas`)
  assert.equal(plural(2, 'cambio sin guardar', 'cambios sin guardar'), '2 cambios sin guardar')
})

test('the shell surfaces use the catalog instead of inline English copy', () => {
  const files = [
    'App.svelte',
    'components/DropOverlay.svelte',
    'components/Toasts.svelte',
    'components/shell/Backstage.svelte',
    'components/shell/FormulaBar.svelte',
    'components/shell/Menu.svelte',
    'components/shell/PageTabs.svelte',
    'components/shell/Pane.svelte',
    'components/shell/Ribbon.svelte',
    'components/shell/StatusBar.svelte',
    'components/shell/TitleBar.svelte',
    'components/shell/ViewRail.svelte',
    'lib/ribbon.ts',
    'lib/shell.ts',
  ]
  const strip = (text: string) =>
    text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  const source = files.map((file) => strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))).join('\n')
  for (const english of [
    'Quick access toolbar',
    'Search commands and fields (Alt+Q)',
    'Report view',
    'Desktop layout',
    'Formula bar shows',
    'Running in a plain browser',
    'Drop to open',
    'Dismiss',
    'File → Options and settings',
    'Not available in DashCraft (yet)',
    'aria-label="Ribbon"',
    "'Clipboard'",
  ]) {
    assert.ok(!source.includes(english), `inline English copy remains: ${english}`)
  }
  assert.match(source, /from '\.\/lib\/i18n'/)
  assert.match(source, /from '\.\/i18n'/)
  assert.match(source, /from '\.\.\/\.\.\/lib\/i18n'/)
})

test('the opening surfaces use the catalog instead of inline English copy', () => {
  const files = ['App.svelte', 'components/shell/Backstage.svelte', 'components/views/ReportView.svelte']
  const source = files.map((file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')).join('\n')
  for (const english of [
    'Welcome to DashCraft',
    'Files and folders you open appear here.',
    'Browse this device',
    'Open a Power BI file',
    'This file has no report pages.',
    'The report has no pages.',
    'No visuals on this page.',
    'Opening ${baseName(path)}',
  ]) {
    assert.ok(!source.includes(english), `inline English copy remains: ${english}`)
  }
  assert.match(source, /from '\.\/lib\/i18n'/)
  assert.match(source, /from '\.\.\/\.\.\/lib\/i18n'/)
})

test('the report viewer and panes surfaces have Spanish messages', () => {
  assert.equal(t('report.view.visual'), 'Objeto visual')
  assert.equal(t('report.visual.stackedBarChart'), 'Gráfico de barras apiladas')
  assert.equal(t('report.visual.slicer'), 'Segmentación de datos')
  assert.equal(t('report.drill.through'), 'Desglosar')
  assert.equal(t('report.period.minutes'), 'Minutos')
  assert.equal(t('report.canvas.clearSelections'), 'Borrar selecciones')
  assert.equal(t('report.canvas.exportTruncated', { rows: 10, name: 'Ventas' }), 'Se exportaron las primeras 10 filas de Ventas; el resto se cortó al alcanzar el límite de filas.')
  assert.equal(t('panes.bookmarks.empty'), 'Este informe no tiene marcadores.')
  assert.equal(t('panes.filters.onVisual'), 'Filtros de este objeto visual')
  assert.equal(t('panes.filters.andMore', { list: 'a, b, c', count: 2 }), 'a, b, c y 2 más')
  assert.equal(t('panes.model.treeLabel'), 'Explorador del modelo')
  assert.equal(t('panes.format.kind.wholeNumber'), 'Número entero')
  assert.equal(t('panes.format.unknown', { value: 'x' }), "Formato desconocido: 'x'")
  assert.equal(t('panes.props.newCalcItem'), 'Nuevo elemento de cálculo')
  assert.equal(t('panes.field.inputTitle', { label: 'Nombre' }), 'Nombre: Enter o salir del campo para aplicar; Esc para revertir')
})

test('the report viewer and panes surfaces use the catalog instead of inline English copy', () => {
  const files = [
    'components/views/ReportView.svelte',
    'components/views/ReportCanvas.svelte',
    'components/panes/BookmarksPane.svelte',
    'components/panes/DataPane.svelte',
    'components/panes/FiltersPane.svelte',
    'components/panes/FormatPane.svelte',
    'components/panes/ModelExplorer.svelte',
    'components/panes/SelectionPane.svelte',
    'components/panes/VisualizationsPane.svelte',
    'components/PropertiesPane.svelte',
    'components/PropertyField.svelte',
    'lib/visuals.ts',
    'lib/drillthrough.ts',
    'lib/slicerRange.ts',
    'lib/formatPane.ts',
    'lib/formatString.ts',
  ]
  const strip = (text: string) =>
    text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  const source = files.map((file) => strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))).join('\n')
  for (const english of [
    'Stacked bar chart',
    'Drill through',
    'Drill down',
    'Build visual',
    'Format visual',
    'Filters on this visual',
    'Layer order',
    'Tab order',
    'This report has no bookmarks.',
    'Search the model',
    'Multiple fields',
    'Explain with AI',
    'Delete from model',
    'Back to report',
    'Clear selections',
    'Add data fields here',
    'Reset to default',
    'Not drawn yet',
    'No matching settings.',
    'Filter type',
    'Page name',
    'Sort by column',
    'Key column',
    'Decimal places',
    'Date/time format',
    'Other formatting (read-only)',
    'New calculation item',
    'Unknown format',
    'Change the format of',
    'not listed',
    'Visual types',
    'Search tables and fields',
    'Show as a table',
  ]) {
    assert.ok(!source.includes(english), `inline English copy remains: ${english}`)
  }
  for (const file of files) {
    const text = strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))
    assert.match(text, /from '[^']*i18n(\.ts)?'/, `${file} should import the catalog`)
  }
})

test('the table, model, query, dialog and editor surfaces have Spanish messages', () => {
  assert.equal(t('tables.menu.sortAsc'), 'Orden ascendente')
  assert.equal(t('tables.menu.refreshTitle', { table: 'Orders' }), "Actualizar 'Orders' y lo que depende de ella (sin conexión)")
  assert.equal(t('tables.status.table', { table: 'Orders', rows: '1 fila', column: '' }), 'Tabla: Orders (1 fila)')
  assert.equal(t('tables.stats.label', { column: 'Region' }), 'Estadísticas de Region')
  assert.equal(t('tables.people.add', { name: 'Owner (analizada)' }), 'Agregar “Owner (analizada)”')
  assert.equal(t('tables.copy.copiedOther', { what: "'Orders'", count: '5' }), "Se copió 'Orders': 5 filas")
  assert.equal(t('model.cardinality.manyToOne'), 'Varios a uno')
  assert.equal(t('model.layout.nameExists', { name: 'Sales' }), "Ya existe una presentación llamada 'Sales'.")
  assert.equal(t('model.card.dragHint'), 'Arrastra para mover · clic derecho para opciones de presentación')
  assert.equal(t('queries.section.mQueries'), 'Consultas M')
  assert.equal(t('queries.items.measureInFormat', { table: 'Sales', format: '0.00' }), 'Medida en Sales · formato 0.00')
  assert.equal(t('queries.dax.resultOf', { index: 1, count: 2 }), 'Resultado 1 de 2')
  assert.equal(t('queries.measures.failedOne'), '1 medida con error')
  assert.equal(t('queries.preview.showing', { shown: 1, total: 250, cols: 2 }), 'Mostrando 1 de 250 filas × 2 columnas')
  assert.equal(t('dialogs.csv.title', { table: 'Orders' }), 'Cargar CSV manualmente — Orders')
  assert.equal(t('dialogs.enterData.autoType', { type: 'Texto' }), 'Automático: Texto')
  assert.equal(t('dialogs.rel.title.create'), 'Crear relación')
  assert.equal(t('dialogs.date.title'), 'Marcar como tabla de fechas')
  assert.equal(t('editors.status.inserted', { label: 'COUNTROWS' }), 'Se insertó COUNTROWS')
  assert.equal(t('editors.pq.ariaLabel'), 'Editor de Power Query (solo lectura)')
  assert.equal(t('functions.nameInvalid'), 'Usa letras, dígitos, _ y . (primero una letra o _), p. ej. Sales.Net')
})

test('the table, model, query, dialog and editor surfaces use the catalog instead of inline English copy', () => {
  const files = [
    'components/views/TableView.svelte',
    'components/views/DataGrid.svelte',
    'components/views/ColumnStatsPanel.svelte',
    'components/views/ModelView.svelte',
    'components/views/DaxQueryView.svelte',
    'components/views/MeasuresPanel.svelte',
    'components/views/TmdlView.svelte',
    'components/views/MPreviewPanel.svelte',
    'components/views/QueriesView.svelte',
    'components/views/PeopleDialog.svelte',
    'components/DaxEditor.svelte',
    'components/PowerQueryDialog.svelte',
    'components/CsvDialog.svelte',
    'components/EnterDataDialog.svelte',
    'components/RelationshipsDialog.svelte',
    'components/DateTableDialog.svelte',
    'lib/model.ts',
    'lib/tableview.ts',
    'lib/data.ts',
    'lib/diagram.ts',
    'lib/powerQuery.ts',
    'lib/functions.ts',
  ]
  const strip = (text: string) =>
    text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  const source = files.map((file) => strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))).join('\n')
  for (const english of [
    'This document cannot be edited: it has no local model.',
    'No tables to show.',
    'Select a table in the Data pane.',
    'Statistics of ',
    'Column statistics',
    'Parse people field',
    'Drag to resize',
    'Model diagram',
    'Add related tables',
    'No semantic model loaded.',
    'DAX query',
    'Run the query',
    'The model has no measures.',
    'TMDL scripts',
    'Applied Steps',
    'No M queries or DAX expressions.',
    'Load CSV manually',
    'No file chosen',
    'Add a column',
    'Manage relationships',
    'New relationship',
    'Mark as date table',
    'Choose a date column',
    'No suggestions',
    'Power Query Editor',
    'Enter a name',
    'A layout needs a name.',
    'Showing {shown} of {total} rows',
  ]) {
    assert.ok(!source.includes(english), `inline English copy remains: ${english}`)
  }
  for (const file of files) {
    const text = strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))
    assert.match(text, /from '[^']*i18n(\.ts)?'/, `${file} should import the catalog`)
  }
})

test('the advanced modeling, system, diagnostics and AI surfaces have Spanish messages', () => {
  assert.equal(t('advanced.groups.title'), 'Grupos')
  assert.equal(t('advanced.roles.title'), 'Administrar roles')
  assert.equal(t('advanced.perspectives.title'), 'Perspectivas')
  assert.equal(t('advanced.translations.title'), 'Traducciones')
  assert.equal(t('advanced.whatIf.title'), 'Parámetros')
  assert.equal(t('advanced.kpi.title', { name: 'Ventas' }), 'KPI de Ventas')
  assert.equal(t('advanced.modelSettings.regional'), 'Configuración regional')
  assert.equal(t('system.autoDate.noDocument'), 'Abre un archivo para establecer su opción de fecha y hora automáticas.')
  assert.equal(t('system.autoRecovery.title'), 'Recuperación automática')
  assert.equal(t('system.dataLoad.title'), 'Carga de datos')
  assert.equal(t('system.diagnostics.title'), 'Diagnósticos')
  assert.equal(t('system.recovery.title'), 'Recuperación de documentos')
  assert.equal(t('system.codeView.copy'), 'Copiar')
  assert.equal(t('compare.title.disk', { file: 'Ventas.pbip' }), 'Comparar Ventas.pbip con los archivos en disco')
  assert.equal(t('system.deletion.title', { kind: 'columna' }), 'Eliminar columna')
  assert.equal(t('ai.library.offTitle'), 'Activa la IA en Opciones (Archivo → Opciones y configuración → Opciones → IA)')
  assert.equal(t('options.title'), 'Opciones')
  assert.equal(t('ai.options.title'), 'IA')
  assert.equal(t('ai.consent.title'), '¿Permitir esta solicitud de IA?')
  assert.equal(t('ai.explain.aria'), 'Explicar con IA')
  assert.equal(t('ai.suggest.title'), 'Sugerir una medida (IA)')
  assert.equal(autoDateBlocker(false, true), 'Abre un archivo para establecer su opción de fecha y hora automáticas.')
  assert.equal(deleteTitle('column'), 'Eliminar columna')
  const kpiDraft = {
    targetKind: 'value',
    targetValue: 'x',
    targetMeasure: '',
    targetExpression: '',
    statusKind: 'thresholds',
    low: '40',
    high: '80',
    direction: 'higherIsBetter',
    statusExpression: '',
    statusGraphic: '',
    trend: false,
    trendExpression: '',
    trendGraphic: '',
    description: '',
  } as const
  assert.equal((kpiParams(kpiDraft, null) as { ok: false; error: string }).error, 'El valor de destino debe ser un número')
  assert.match(roleNameError('', [], null) ?? '', /nombre/)
  assert.equal(whatIfBlocker(false), 'Los parámetros de rango numérico necesitan un documento con un modelo local')
})

test('the advanced modeling, options, diagnostics and AI surfaces use the catalog instead of inline English copy', () => {
  const files = [
    'App.svelte',
    'components/AutoRecoveryOptionsPage.svelte',
    'components/CodeView.svelte',
    'components/CompareDialog.svelte',
    'components/DataLoadOptionsPage.svelte',
    'components/DeleteDialog.svelte',
    'components/DependentsList.svelte',
    'components/DiagnosticsPanel.svelte',
    'components/FieldParameterDialog.svelte',
    'components/FunctionDialog.svelte',
    'components/GroupDialog.svelte',
    'components/KpiDialog.svelte',
    'components/ManageRolesDialog.svelte',
    'components/ModelSettingsOptionsPage.svelte',
    'components/NumericRangeDialog.svelte',
    'components/PerspectivesDialog.svelte',
    'components/RecoveryDialog.svelte',
    'components/RefreshPanel.svelte',
    'components/TranslationsDialog.svelte',
    'components/ViewAsDialog.svelte',
    'components/ai/AiOptionsPage.svelte',
    'components/ai/ConsentDialog.svelte',
    'components/ai/ExplainPane.svelte',
    'components/ai/Markdown.svelte',
    'components/ai/OptionsDialog.svelte',
    'components/ai/SuggestMeasureDialog.svelte',
    'lib/modeling.ts',
    'lib/enterData.ts',
    'lib/deletion.ts',
    'lib/groups.ts',
    'lib/calcGroups.ts',
    'lib/roles.ts',
    'lib/ols.ts',
    'lib/perspectives.ts',
    'lib/whatIf.ts',
    'lib/fieldParameters.ts',
    'lib/synonyms.ts',
    'lib/modelSettings.ts',
    'lib/autoDate.ts',
    'lib/kpi.ts',
    'lib/editing.ts',
    'lib/problems.ts',
    'lib/ai.ts',
    'lib/markdown.ts',
    'lib/backend.ts',
  ]
  const strip = (text: string) =>
    text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  const source = files.map((file) => strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))).join('\n')
  for (const english of [
    'Keep unsaved edits for recovery',
    'Copy to clipboard',
    'Compare with the files on disk',
    'Auto date/time',
    'Show fewer',
    'No diagnostics: the file was read without problems.',
    'Add fields: let report readers switch',
    'New function',
    'Ungrouped values',
    'Remove KPI',
    'Manage roles',
    'Compatibility level',
    'Creating…',
    '>Perspectives<',
    'Document recovery',
    'Refresh finished',
    'New culture',
    'View as roles',
    'Off by default. Nothing leaves this computer unless you allow it.',
    'Allow this AI request?',
    'Explain with AI',
    'Options pages',
    'Suggest a measure (AI)',
    'Quick queries',
    'Delete from model',
    'Remove from hierarchy',
    'Bookmark slideshow',
  ]) {
    assert.ok(!source.includes(english), `inline English copy remains: ${english}`)
  }
  for (const file of [
    'components/AutoRecoveryOptionsPage.svelte',
    'components/CodeView.svelte',
    'components/CompareDialog.svelte',
    'components/DataLoadOptionsPage.svelte',
    'components/DeleteDialog.svelte',
    'components/DependentsList.svelte',
    'components/DiagnosticsPanel.svelte',
    'components/FieldParameterDialog.svelte',
    'components/FunctionDialog.svelte',
    'components/GroupDialog.svelte',
    'components/KpiDialog.svelte',
    'components/ManageRolesDialog.svelte',
    'components/ModelSettingsOptionsPage.svelte',
    'components/NumericRangeDialog.svelte',
    'components/PerspectivesDialog.svelte',
    'components/RecoveryDialog.svelte',
    'components/RefreshPanel.svelte',
    'components/TranslationsDialog.svelte',
    'components/ViewAsDialog.svelte',
    'components/ai/AiOptionsPage.svelte',
    'components/ai/ConsentDialog.svelte',
    'components/ai/ExplainPane.svelte',
    'components/ai/OptionsDialog.svelte',
    'components/ai/SuggestMeasureDialog.svelte',
    'lib/modeling.ts',
    'lib/enterData.ts',
    'lib/deletion.ts',
    'lib/groups.ts',
    'lib/calcGroups.ts',
    'lib/roles.ts',
    'lib/ols.ts',
    'lib/perspectives.ts',
    'lib/whatIf.ts',
    'lib/fieldParameters.ts',
    'lib/synonyms.ts',
    'lib/modelSettings.ts',
    'lib/autoDate.ts',
    'lib/kpi.ts',
    'lib/editing.ts',
    'lib/problems.ts',
    'lib/ai.ts',
  ]) {
    const text = strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))
    assert.match(text, /from '[^']*i18n(\.ts)?'/, `${file} should import the catalog`)
  }
})

test('shared dialog chrome, registry errors and translation helpers have Spanish messages', () => {
  assert.equal(t('modal.close'), 'Cerrar')
  assert.equal(t('modal.closeTitle'), 'Cerrar (Esc)')
  assert.equal(t('ops.noBackend'), 'Sin backend de Rust: inicia la aplicación con `npm run tauri dev`.')
  assert.equal(t('ops.error.invalidParams', { message: 'x' }), 'Solicitud no válida: x')
  assert.equal(t('ops.error.notFound', { message: 'x' }), 'No encontrado: x')
  assert.equal(t('ops.error.unsupported', { message: 'x' }), 'No compatible: x')
  assert.equal(t('ops.error.pathDenied', { message: 'x' }), 'Acceso denegado: x')
  assert.equal(t('ops.error.io', { message: 'x' }), 'Error de E/S: x')
  assert.equal(t('ops.error.cancelled', { message: 'x' }), 'Cancelada: x')
  assert.equal(t('ops.error.busy', { message: 'x' }), 'Ocupado: x')
  assert.equal(t('ops.error.conflict', { message: 'x' }), 'Cambió en el disco: x')
  assert.equal(t('ops.error.internal', { message: 'x' }), 'Error interno: x')
  assert.equal(t('tables.tooltip.error', { message: 'x' }), 'Con error: x')
  assert.equal(t('tables.tooltip.skipped', { message: 'x' }), 'Omitida: x')
  assert.equal(t('advanced.modeling.hierarchy.hide', { name: 'Fecha' }), "Ocultar la jerarquía 'Fecha'")
  assert.equal(t('advanced.modeling.hierarchy.unhide', { name: 'Fecha' }), "Mostrar la jerarquía 'Fecha'")
  assert.equal(t('advanced.translations.tooltipName', { name: 'Ventas' }), 'Nombre: Ventas')
})

test('the shared modal, registry errors and translation helpers use the catalog instead of inline English', () => {
  const strip = (text: string) =>
    text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  const files = ['components/Modal.svelte', 'lib/ops.ts', 'lib/translations.ts', 'lib/data.ts']
  const source = files.map((file) => strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))).join('\n')
  for (const english of [
    'Close (Esc)',
    'aria-label="Close"',
    'No Rust backend:',
    'Invalid request:',
    'Not found:',
    'Not supported:',
    'Access denied:',
    'I/O error:',
    'Cancelled:',
    'Changed on disk:',
    'Internal error:',
    'Name: ${name}',
    "'Model'",
    'Enter a culture such as',
    'is not a culture name',
    'already has the culture',
    "? 'Error' :",
  ]) {
    assert.ok(!source.includes(english), `inline English copy remains: ${english}`)
  }
  for (const file of ['components/Modal.svelte', 'lib/ops.ts', 'lib/translations.ts']) {
    const text = strip(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))
    assert.match(text, /from '[^']*i18n(\.ts)?'/, `${file} should import the catalog`)
  }
})
