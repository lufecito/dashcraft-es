import type { MPreviewCellErrorOut, MPreviewOut } from './ops.gen.ts'
import { t, tCount } from './i18n.ts'

/** Converts an `m.preview` cell JSON value to a display string. */
export function formatPreviewCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return JSON.stringify(value)
}

function cellErrorKey(row: number, column: string): string {
  return `${row}\0${column}`
}

/** Indexes per-cell evaluation errors by `(row, column)` for O(1) lookup while rendering rows. */
export function buildCellErrorLookup(errors?: readonly MPreviewCellErrorOut[]): Map<string, MPreviewCellErrorOut> {
  const map = new Map<string, MPreviewCellErrorOut>()
  if (!errors) return map
  for (const err of errors) {
    map.set(cellErrorKey(err.row, err.column), err)
  }
  return map
}

/** Returns the recorded evaluation error at `(row, column)`, if any. */
export function cellErrorAt(lookup: Map<string, MPreviewCellErrorOut>, row: number, column: string): MPreviewCellErrorOut | undefined {
  return lookup.get(cellErrorKey(row, column))
}

/** Whether `m.preview` should automatically evaluate this query text. */
export function shouldAutoPreview(language: string, code: string): boolean {
  return language === 'm' && code.trim().length > 0
}

/** Builds a compact footer/header summary for an evaluated M preview step. */
export function previewStatusText(preview: MPreviewOut): string {
  const errCount = preview.cellErrors?.length ?? 0
  const errSuffix = errCount > 0 ? tCount('queries.preview.cellErrorOne', 'queries.preview.cellErrorOther', errCount) : ''

  switch (preview.resultKind) {
    case 'table': {
      const shown = preview.rows?.length ?? 0
      const cols = preview.columns?.length ?? 0
      const rowPart =
        preview.truncated && preview.totalRows != null
          ? t('queries.preview.showing', {
              shown: shown.toLocaleString('es'),
              total: preview.totalRows.toLocaleString('es'),
              cols: cols.toLocaleString('es'),
            })
          : `${tCount('queries.preview.rowOne', 'queries.preview.rowOther', shown)} × ${tCount('queries.preview.colOne', 'queries.preview.colOther', cols)}`
      return `${rowPart}${errSuffix}`
    }
    case 'list': {
      const count = preview.items?.length ?? 0
      return `${tCount('queries.preview.itemOne', 'queries.preview.itemOther', count)}${preview.truncated ? t('queries.preview.truncated') : ''}`
    }
    case 'record': {
      const count = preview.fields?.length ?? 0
      return tCount('queries.preview.fieldOne', 'queries.preview.fieldOther', count)
    }
    case 'scalar':
      return t('queries.preview.scalarValue')
    case 'function':
      return t('queries.preview.function')
    case 'binary':
      return t('queries.preview.binary')
    default:
      return t('queries.preview.value')
  }
}
