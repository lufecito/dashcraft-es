// Tests of the auto date/time helpers (src/lib/autoDate.ts): when the Options dialog's option can be
// changed, the status line after `model.autoDateTime.set` and the Data pane's date hierarchy tooltip.
// Run by `npm run check`.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { autoDateBlocker, autoDateMessage, variationTooltip } from '../src/lib/autoDate.ts'

test('the option needs an editable document', () => {
  assert.equal(autoDateBlocker(false, false), 'Abre un archivo para establecer su opción de fecha y hora automáticas.')
  assert.equal(autoDateBlocker(true, false), 'Este documento no se puede editar: no tiene un modelo local.')
  assert.equal(autoDateBlocker(true, true), null)
})

test('the status line counts the date hierarchies created or removed', () => {
  const column = (column: string) => ({ table: 'Orders', column })
  assert.equal(autoDateMessage({ changed: false, enabled: true }), 'La fecha y hora automáticas ya están activadas.')
  assert.equal(autoDateMessage({ changed: false, enabled: false }), 'La fecha y hora automáticas ya están desactivadas.')
  assert.equal(autoDateMessage({ changed: true, enabled: true, columns: [column('OrderDate')] }), 'Fecha y hora automáticas activadas: se creó una jerarquía de fechas para 1 columna de fecha.')
  assert.equal(autoDateMessage({ changed: true, enabled: true, columns: [column('OrderDate'), column('ShipDate')] }), 'Fecha y hora automáticas activadas: se creó una jerarquía de fechas para 2 columnas de fecha.')
  assert.equal(autoDateMessage({ changed: true, enabled: true, columns: [] }), 'Fecha y hora automáticas activadas: ninguna columna de fecha necesita una jerarquía de fechas.')
  const removed = ['DateTableTemplate_1', 'LocalDateTable_2', 'LocalDateTable_3']
  assert.equal(autoDateMessage({ changed: true, enabled: false, removedTables: removed }), 'Fecha y hora automáticas desactivadas: se quitaron 2 jerarquías de fechas.')
  assert.equal(autoDateMessage({ changed: true, enabled: false, removedTables: removed.slice(0, 2) }), 'Fecha y hora automáticas desactivadas: se quitaron 1 jerarquía de fechas.')
})

test('a date column with a variation shows its hierarchy and levels', () => {
  const levels = ['Year', 'Quarter', 'Month', 'Day'].map((name, i) => ({ id: 10 + i, name, column: name }))
  const variation = { name: 'Variation', table: 'LocalDateTable_1', hierarchy: { id: 9, name: 'Date Hierarchy', hidden: false, description: null, displayFolder: null, levels } }
  assert.equal(variationTooltip({ name: 'OrderDate', variation }), 'Date Hierarchy de OrderDate (fecha y hora automáticas): Year › Quarter › Month › Day')
  assert.equal(variationTooltip({ name: 'Amount', variation: null }), null)
})
