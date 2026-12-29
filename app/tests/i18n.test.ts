// Tests of the Spanish interface catalog and lookup helpers (src/lib/i18n.ts): static Spanish
// default, English source fallback, placeholder parity and interpolation, count selection, and
// the document language. Synthetic strings only. Run with `node --test tests/i18n.test.ts`.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { en, es } from '../src/lib/i18n/catalog.ts'
import { formatMessage, t, tCount, translateMessage } from '../src/lib/i18n.ts'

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
