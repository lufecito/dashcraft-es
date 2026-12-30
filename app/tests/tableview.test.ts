// Tests of the Table view's pure helpers (src/lib/tableview.ts): the column header menu, the
// edits of Unhide all, Sort by column and Column tools, the status bar text
// with and without a filter, and the Copy text. Run by `npm run check`.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dataTypeBlocker } from '../src/lib/modeling.ts'
import {
  columnToolsEdit,
  filterMentions,
  headerMenu,
  sortByChoices,
  tableStatusText,
  toTsv,
  unhideAllEdits,
  type HeaderMenuContext,
  type HeaderMenuEntry,
  type MenuColumn,
} from '../src/lib/tableview.ts'

const col = (id: number, name: string, extra: Record<string, unknown> = {}) => ({ id, name, kind: 'data', hidden: false, sortByColumn: null, ...extra }) as never
const DATE = {
  name: 'Date',
  kind: 'regular',
  columns: [col(1, 'Date'), col(2, 'Month', { sortByColumn: 'Month Number' }), col(3, 'Month Number', { hidden: true }), col(4, 'RowNumber-1', { kind: 'rowNumber', hidden: true })],
} as never

const MONTH: MenuColumn = { name: 'Month', id: 2, kind: 'data', dataType: 'string', hidden: false }

const ctx = (over: Partial<HeaderMenuContext> = {}): HeaderMenuContext => ({
  table: DATE,
  sort: null,
  filter: '',
  loaded: true,
  canEdit: true,
  canRefresh: true,
  refreshing: false,
  newColumnBlocker: null,
  newMeasureBlocker: null,
  ...over,
})

const item = (entries: HeaderMenuEntry[], action: string) => {
  const found = entries.find((e) => !e.separator && e.action === action)
  assert.ok(found && !found.separator, `no ${action} item`)
  return found
}

test("the header menu follows Desktop's order, then DashCraft's extras", () => {
  const labels = headerMenu(MONTH, ctx()).map((e) => (e.separator ? '—' : e.label))
  assert.deepEqual(labels, [
    'Orden ascendente',
    'Orden descendente',
    'Quitar orden',
    '—',
    'Quitar filtro',
    'Quitar todos los filtros',
    '—',
    'Copiar',
    'Copiar tabla',
    '—',
    'Nueva medida',
    'Nueva columna',
    'Actualizar datos',
    '—',
    'Cambiar nombre',
    'Eliminar',
    'Ocultar en la vista de informe',
    'Mostrar todas',
    'Ordenar por columna',
    '—',
    'Estadísticas de columna',
    'Filtrar por esta columna…',
    'Analizar campo de personas…',
  ])
})

test('sort and filter items follow the grid state', () => {
  const plain = headerMenu(MONTH, ctx())
  assert.equal(item(plain, 'clearSort').enabled, false)
  assert.equal(item(plain, 'clearFilter').enabled, false)
  assert.equal(item(plain, 'clearAllFilters').enabled, false)
  const sorted = headerMenu(MONTH, ctx({ sort: { column: 'Month', ascending: false }, filter: `"Month" = 'May'` }))
  assert.equal(item(sorted, 'clearSort').enabled, true)
  assert.equal(item(sorted, 'sortDesc').checked, true)
  assert.equal(item(sorted, 'sortAsc').checked, false)
  assert.equal(item(sorted, 'clearFilter').enabled, true)
  assert.equal(item(sorted, 'clearAllFilters').enabled, true)
  const other = headerMenu(MONTH, ctx({ filter: `"Date" > '2025-01-01'` }))
  assert.equal(item(other, 'clearFilter').enabled, false)
  assert.equal(item(other, 'clearAllFilters').enabled, true)
})

test('the filter names a column quoted or as a plain word', () => {
  assert.ok(filterMentions(`"Month" = 'May'`, 'Month'))
  assert.ok(filterMentions(`lower(month) = 'may'`, 'Month'))
  assert.ok(filterMentions(`"Unit ""Price""" > 1`, 'Unit "Price"'))
  assert.ok(!filterMentions(`"Month Number" = 5`, 'Month'))
  assert.ok(!filterMentions(`Months = 5`, 'Month'))
})

test('edits are disabled with the reason on a read-only model and for derived columns', () => {
  const readOnly = headerMenu(MONTH, ctx({ canEdit: false }))
  for (const action of ['rename', 'delete', 'hide', 'unhideAll', 'sortBy']) {
    const it = item(readOnly, action)
    assert.equal(it.enabled, false, action)
    assert.match(it.title ?? '', /no se puede editar/)
  }
  const derived = headerMenu({ name: 'Owner (parsed)', id: null, kind: 'derived', dataType: 'string', hidden: false }, ctx())
  assert.equal(item(derived, 'rename').enabled, false)
  assert.match(item(derived, 'rename').title ?? '', /sesión/)
  assert.equal(item(derived, 'unhideAll').enabled, true)
  assert.ok(derived.some((e) => !e.separator && e.action === 'removeDerived'))
  assert.ok(!derived.some((e) => !e.separator && e.action === 'parsePeople'))
})

test('Copy needs loaded rows; Refresh data and New column/measure carry their blockers', () => {
  const entries = headerMenu(MONTH, ctx({ loaded: false, refreshing: true, newColumnBlocker: 'Remote table', newMeasureBlocker: null }))
  assert.equal(item(entries, 'copy').enabled, false)
  assert.equal(item(entries, 'copyTable').enabled, false)
  assert.equal(item(entries, 'refresh').enabled, false)
  assert.equal(item(entries, 'refresh').title, 'Hay una actualización en curso')
  assert.equal(item(entries, 'newColumn').enabled, false)
  assert.equal(item(entries, 'newColumn').title, 'Remote table')
  assert.equal(item(entries, 'newMeasure').enabled, true)
})

test('a hidden column offers Unhide; Unhide all unhides every hidden column but the row number', () => {
  const hidden = headerMenu({ ...MONTH, name: 'Month Number', id: 3, hidden: true }, ctx())
  assert.equal(item(hidden, 'hide').label, 'Mostrar')
  assert.deepEqual(unhideAllEdits(DATE), [{ type: 'updateColumn', columnId: 3, isHidden: false }])
  const none = { ...(DATE as object), columns: [col(1, 'Date')] } as never
  assert.equal(item(headerMenu(MONTH, ctx({ table: none })), 'unhideAll').enabled, false)
})

test('sort by column lists the other columns with the current one checked', () => {
  const choices = sortByChoices(DATE, { id: 2 })
  assert.deepEqual(
    choices.map((c) => [c.value, c.checked]),
    [
      ['', false],
      ['Date', false],
      ['Month Number', true],
    ],
  )
  assert.equal(item(headerMenu(MONTH, ctx()), 'sortBy').title, 'Ordenada por Month Number')
})

test('Column tools fields become one updateColumn edit with an undo label', () => {
  const month = { id: 2, name: 'Month' }
  assert.deepEqual(columnToolsEdit(month, 'formatString', '0.00'), {
    edit: { type: 'updateColumn', columnId: 2, formatString: '0.00' },
    label: "Cambiar la cadena de formato de la columna 'Month'",
  })
  assert.deepEqual(columnToolsEdit(month, 'formatString', '').edit, { type: 'updateColumn', columnId: 2, formatString: null })
  assert.deepEqual(columnToolsEdit(month, 'sortByColumn', 'Month Number'), {
    edit: { type: 'updateColumn', columnId: 2, sortByColumn: 'Month Number' },
    label: "Cambiar la columna de orden de la columna 'Month'",
  })
  assert.equal(columnToolsEdit(month, 'dataType', 'int64').label, "Cambiar el tipo de datos de la columna 'Month'")
})

test('data and calculated columns can change type; calculated-table columns cannot', () => {
  assert.equal(dataTypeBlocker({ kind: 'data' }), null)
  assert.equal(dataTypeBlocker({ kind: 'calculated' }), null)
  assert.match(dataTypeBlocker({ kind: 'calculatedTableColumn' }) ?? '', /expresión de la tabla calculada/)
  assert.ok(dataTypeBlocker({ kind: 'rowNumber' }))
  assert.ok(dataTypeBlocker({ kind: 'derived' }))
})

test('the status bar shows the filtered rows out of the table rows', () => {
  assert.equal(tableStatusText({ table: 'Orders', rows: 5000, tableRows: 5000, filtered: false, column: null, distinct: null }), `Tabla: Orders (${(5000).toLocaleString('es')} filas)`)
  assert.equal(
    tableStatusText({ table: 'Orders', rows: 1234, tableRows: 5000, filtered: true, column: 'Region', distinct: 3 }),
    `Tabla: Orders (${(1234).toLocaleString('es')} de ${(5000).toLocaleString('es')} filas)   Columna: Region (3 valores distintos)`,
  )
  assert.equal(tableStatusText({ table: 'Orders', rows: 1, tableRows: null, filtered: true, column: 'Region', distinct: 1 }), 'Tabla: Orders (1 fila coincidente)   Columna: Region (1 valor distinto)')
  assert.equal(tableStatusText({ table: 'Orders', rows: 1, tableRows: 1, filtered: false, column: 'Region', distinct: null }), 'Tabla: Orders (1 fila)   Columna: Region')
})

test('Copy text is tab-separated with Excel quoting', () => {
  assert.equal(toTsv(['Name', 'Note'], [['A', 'x\ty'], ['B "b"', 'line\nbreak']]), 'Name\tNote\nA\t"x\ty"\n"B ""b"""\t"line\nbreak"')
  assert.equal(toTsv(['Only'], []), 'Only')
})
