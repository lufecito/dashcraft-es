// Merged interface catalog. Each surface lives in its own file under `i18n/` and exports a
// `<surface>English` record plus a `<surface>Spanish` partial record keyed by the English keys.
// Add new surface records to both spreads below; English is the source and fallback text.

import { openingEnglish, openingSpanish } from './opening.ts'
import { shellEnglish, shellSpanish } from './shell.ts'
import { ribbonEnglish, ribbonSpanish } from './ribbon.ts'
import { statusEnglish, statusSpanish } from './status.ts'
import { reportEnglish, reportSpanish } from './report.ts'
import { panesEnglish, panesSpanish } from './panes.ts'

export const en = {
  ...openingEnglish,
  ...shellEnglish,
  ...ribbonEnglish,
  ...statusEnglish,
  ...reportEnglish,
  ...panesEnglish,
} as const

export const es: Partial<Record<keyof typeof en, string>> = {
  ...openingSpanish,
  ...shellSpanish,
  ...ribbonSpanish,
  ...statusSpanish,
  ...reportSpanish,
  ...panesSpanish,
}
