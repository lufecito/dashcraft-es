// Pure helpers of the numeric range parameter dialog (M11.3): Modeling → New parameter → Numeric
// range, as `model.whatIf.create` parameters. No backend calls, so they are unit-tested with
// `node --test`. The checks mirror `pbi_core::what_if::validate`.

import type { CreateWhatIfParams, WhatIfDataTypeArg } from './ops.gen.ts'
import { DEFAULT_NAME } from './fieldParameters.ts'
import { t } from './i18n.ts'

/** Above this many values Power BI Desktop's slicer samples the values evenly. */
export const DESKTOP_VALUE_LIMIT = 1_000
/** DashCraft refuses parameters with more values. */
export const MAX_VALUES = 100_000
const MAX_MAGNITUDE = 1e15

export const DATA_TYPES: { value: WhatIfDataTypeArg; label: string }[] = [
  { value: 'whole', label: t('advanced.whatIf.type.whole') },
  { value: 'decimal', label: t('advanced.whatIf.type.decimal') },
  { value: 'fixed', label: t('advanced.whatIf.type.fixed') },
]

/** The dialog's fields, as typed. */
export interface WhatIfDraft {
  name: string
  dataType: WhatIfDataTypeArg
  minimum: string
  maximum: string
  increment: string
  default: string
  addSlicer: boolean
}

/** Why Modeling → New parameter → Numeric range cannot run, or `null` when it can. */
export function whatIfBlocker(editable: boolean): string | null {
  return editable ? null : t('advanced.whatIf.blocker')
}

/** The first of `Parameter`, `Parameter 2`, … that no table has and whose `<name> Value` no measure has (as the backend numbers it). */
export function nextWhatIfName(tables: readonly string[], measures: readonly string[] = []): string {
  const t = new Set(tables.map((s) => s.toLowerCase()))
  const m = new Set(measures.map((s) => s.toLowerCase()))
  for (let n = 1; ; n++) {
    const name = n === 1 ? DEFAULT_NAME : `${DEFAULT_NAME} ${n}`
    if (!t.has(name.toLowerCase()) && !m.has(`${name} value`.toLowerCase())) return name
  }
}

/** The dialog's starting state: Desktop's defaults (whole numbers 0 to 20 by 1, a slicer). */
export function newDraft(tables: readonly string[], measures: readonly string[] = []): WhatIfDraft {
  return { name: nextWhatIfName(tables, measures), dataType: 'whole', minimum: '0', maximum: '20', increment: '1', default: '', addSlicer: true }
}

/** A typed number (`1,000.5`, ` 2 `); `null` when it is not one, `undefined` when blank. */
export function parseNumber(text: string): number | null | undefined {
  const t = text.trim().replace(/[,\s]/g, '')
  if (t === '') return undefined
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** How many values `minimum` to `maximum` by `increment` makes (the last kept when reached exactly). */
export function valueCount(minimum: number, maximum: number, increment: number): number {
  return Math.floor((maximum - minimum) / increment + 1e-9) + 1
}

const decimals = (v: number) => {
  const s = String(v)
  if (/e/i.test(s)) return Infinity
  const dot = s.indexOf('.')
  return dot < 0 ? 0 : s.length - dot - 1
}

/** The checked numbers of `draft`, or why OK is refused. */
export function checkDraft(
  draft: WhatIfDraft,
  tables: readonly string[],
  measures: readonly string[] = [],
): { problem: string } | { params: Omit<CreateWhatIfParams, 'docId'>; count: number } {
  const name = draft.name.trim()
  if (name === '' || /[\r\n]/.test(name)) return { problem: t('advanced.whatIf.enterName') }
  const lower = name.toLowerCase()
  if (tables.some((t) => t.toLowerCase() === lower)) return { problem: t('advanced.whatIf.tableExists', { name }) }
  if (measures.some((m) => m.toLowerCase() === `${lower} value`)) return { problem: t('advanced.whatIf.measureExists', { name }) }
  const fields = [
    [t('advanced.whatIf.minimum'), draft.minimum],
    [t('advanced.whatIf.maximum'), draft.maximum],
    [t('advanced.whatIf.increment'), draft.increment],
  ] as const
  const numbers: number[] = []
  for (const [label, text] of fields) {
    const n = parseNumber(text)
    if (n == null) return { problem: t('advanced.whatIf.enterNumber', { field: label }) }
    numbers.push(n)
  }
  const [minimum, maximum, increment] = numbers as [number, number, number]
  const def = parseNumber(draft.default)
  if (def === null) return { problem: t('advanced.whatIf.defaultNumber') }
  const all = def === undefined ? numbers : [...numbers, def]
  if (all.some((v) => Math.abs(v) > MAX_MAGNITUDE)) return { problem: t('advanced.whatIf.magnitude') }
  if (draft.dataType === 'whole' && all.some((v) => !Number.isInteger(v))) return { problem: t('advanced.whatIf.wholeOnly') }
  if (draft.dataType === 'fixed' && all.some((v) => decimals(v) > 4)) return { problem: t('advanced.whatIf.fixedDecimals') }
  if (minimum > maximum) return { problem: t('advanced.whatIf.minAboveMax') }
  if (!(increment > 0)) return { problem: t('advanced.whatIf.incrementPositive') }
  if (def !== undefined && (def < minimum || def > maximum)) return { problem: t('advanced.whatIf.defaultOutside') }
  const count = valueCount(minimum, maximum, increment)
  if (count > MAX_VALUES) return { problem: t('advanced.whatIf.tooMany', { count: count.toLocaleString('es'), max: MAX_VALUES.toLocaleString('es') }) }
  return {
    params: { name, dataType: draft.dataType, minimum, maximum, increment, default: def ?? null, addSlicer: draft.addSlicer },
    count,
  }
}

/** A note on the number of values: more than Desktop's slicer shows, or `null`. */
export function countNote(count: number): string | null {
  return count > DESKTOP_VALUE_LIMIT
    ? t('advanced.whatIf.countNote', { count: count.toLocaleString('es'), max: DESKTOP_VALUE_LIMIT.toLocaleString('es') })
    : null
}
