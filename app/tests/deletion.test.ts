// Tests of the shared delete confirmation (src/lib/deletion.ts) and the Problems tab helpers
// (src/lib/problems.ts): dependents grouped by kind, the question and headings per object kind,
// the cascade's removed list, lint findings ordered by severity and the debounce. Run by
// `npm run check`.

import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { columnDeleteBlocker, deleteKind, deleteQuestion, deletionLines, dependentsHeading, groupDependents, propertyLabel, relationshipName, removedHeading, type DeletionCheck } from '../src/lib/deletion.ts'
import { debounce, problemsLabel, problemsSummary, toProblems } from '../src/lib/problems.ts'

const dep = (kind: string, location: string, property = 'expression') => ({ kind, location, property })

test('dependents are grouped by kind in a fixed order, unknown kinds last', () => {
  const groups = groupDependents([
    dep('visual', "visual 'v1' (card) on page 'Overview' of report 'Sales'", 'fields'),
    dep('measure', "measure 'Orders'[Margin]"),
    dep('mystery', 'somewhere', 'x'),
    dep('measure', "measure 'Orders'[Cost]"),
    dep('sortBy', "calculated column 'Date'[Month]", 'sortByColumn'),
  ])
  assert.deepEqual(
    groups.map((g) => [g.label, g.items.map((i) => i.location)]),
    [
      ['Medidas', ["measure 'Orders'[Margin]", "measure 'Orders'[Cost]"]],
      ['Ordenar por columna', ["calculated column 'Date'[Month]"]],
      ['Objetos visuales', ["visual 'v1' (card) on page 'Overview' of report 'Sales'"]],
      ['Otros', ['somewhere']],
    ],
  )
  assert.deepEqual(groupDependents([]), [])
})

test('the question names the object and its table', () => {
  assert.equal(deleteQuestion({ kind: 'column', name: 'Line Cost', table: 'Orders' }), "¿Eliminar columna 'Line Cost' de 'Orders'? Puedes deshacerlo.")
  assert.equal(deleteQuestion({ kind: 'table', name: 'Stores', table: 'Stores' }), "¿Eliminar tabla 'Stores'? Puedes deshacerlo.")
  const name = relationshipName({ table: 'Orders', column: 'Product ID' }, { table: 'Products', column: 'Product ID' })
  assert.equal(deleteQuestion({ kind: 'relationship', name, table: null }), "¿Eliminar la relación 'Orders'[Product ID] → 'Products'[Product ID]? Puedes deshacerlo.")
})

test('the headings say what breaks and what goes with it', () => {
  assert.equal(dependentsHeading({ kind: 'measure', dependents: [] }), 'Nada en el modelo ni en los informes hace referencia a ello.')
  assert.equal(dependentsHeading({ kind: 'measure', dependents: [dep('measure', 'm')] }), 'Esto hace referencia a ello y dejará de funcionar:')
  assert.equal(dependentsHeading({ kind: 'relationship', dependents: [dep('visual', 'a', 'filterPath'), dep('visual', 'b', 'filterPath')] }), 'Estos 2 objetos visuales usan la ruta de filtro que crea la relación:')
  assert.equal(dependentsHeading({ kind: 'relationship', dependents: [dep('measure', 'm'), dep('visual', 'b', 'filterPath')] }), 'Estos 2 hacen referencia a ello y dejarán de funcionar:')
  assert.equal(removedHeading({ kind: 'column', removed: [] }), null)
  assert.equal(removedHeading({ kind: 'column', removed: ['x'] }), 'Al eliminarlo también se quita lo que lo usa en el modelo:')
  assert.equal(removedHeading({ kind: 'table', removed: ['x'] }), 'Al eliminarlo también se quita:')
  assert.equal(propertyLabel('filterPath'), 'pierde su ruta de filtro')
  assert.equal(propertyLabel('somethingNew'), 'somethingNew')
})

test('the dialog text lists removed items and caps each group', () => {
  const check: DeletionCheck = {
    kind: 'column',
    id: 7,
    name: 'Month Index',
    table: 'Date',
    dependents: [dep('measure', 'm0'), dep('measure', 'm1'), dep('measure', 'm2'), dep('visual', 'v', 'fields')],
    removed: ["level 'Date'[Fiscal].[Period]", "sort by column of 'Date'[Month]"],
    warnings: ['Ambiguous name'],
    cascade: true,
  }
  assert.deepEqual(deletionLines(check, 2), [
    "¿Eliminar columna 'Month Index' de 'Date'? Puedes deshacerlo.",
    'Al eliminarlo también se quita lo que lo usa en el modelo:',
    "• level 'Date'[Fiscal].[Period]",
    "• sort by column of 'Date'[Month]",
    'Estos 4 hacen referencia a ello y dejarán de funcionar:',
    'Medidas (3)',
    '• m0 (expresión)',
    '• m1 (expresión)',
    '… y 1 más',
    'Objetos visuales (1)',
    '• v (campos)',
    'Nota: Ambiguous name',
  ])
})

test('only model objects with a delete command can be deleted', () => {
  assert.equal(deleteKind('measure'), 'measure')
  assert.equal(deleteKind('relationship'), 'relationship')
  assert.equal(deleteKind('level'), null)
  assert.equal(deleteKind('visual'), null)
  assert.equal(columnDeleteBlocker({ kind: 'calculated' }), null)
  assert.match(columnDeleteBlocker({ kind: 'data' }) ?? '', /solo se pueden eliminar columnas calculadas/)
  assert.match(columnDeleteBlocker({ kind: 'calculatedTableColumn' }) ?? '', /expresión/)
  assert.ok(columnDeleteBlocker({ kind: 'rowNumber' }))
})

test('lint findings become problems, errors first', () => {
  const problems = toProblems([
    { rule: 'LINT023', severity: 'info', message: 'hidden', object: 3 },
    { rule: 'LINT007', severity: 'error', message: 'broken', origin: { path: 'tables/Orders.tmdl', line: 12 }, suggestion: 'fix it' },
    { rule: 'LINT010', severity: 'warning', message: 'types' },
    { rule: 'LINT021', severity: 'error', message: 'ambiguous' },
  ])
  assert.deepEqual(
    problems.map((p) => [p.rule, p.severity, p.origin, p.objectId, p.suggestion]),
    [
      ['LINT007', 'error', 'tables/Orders.tmdl:12', null, 'fix it'],
      ['LINT021', 'error', null, null, null],
      ['LINT010', 'warning', null, null, null],
      ['LINT023', 'info', null, 3, null],
    ],
  )
  assert.equal(problemsLabel(problems), 'Problemas (4)')
  assert.equal(problemsLabel([]), 'Problemas')
  assert.equal(problemsSummary(problems), '2 errores graves, 1 advertencia, 1 nota')
  assert.equal(problemsSummary([]), 'Sin problemas')
})

test('a burst of edits lints once, after the delay', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let runs = 0
    const lint = debounce(() => (runs += 1), 400)
    lint.schedule()
    mock.timers.tick(300)
    lint.schedule()
    mock.timers.tick(300)
    assert.equal(runs, 0)
    mock.timers.tick(100)
    assert.equal(runs, 1)
    lint.schedule()
    lint.cancel()
    mock.timers.tick(1000)
    assert.equal(runs, 1)
  } finally {
    mock.timers.reset()
  }
})
