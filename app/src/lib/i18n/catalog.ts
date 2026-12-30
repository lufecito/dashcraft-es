// Merged interface catalog. Each surface lives in its own file under `i18n/` and exports a
// `<surface>English` record plus a `<surface>Spanish` partial record keyed by the English keys.
// Add new surface records to both spreads below; English is the source and fallback text.

import { openingEnglish, openingSpanish } from './opening.ts'
import { shellEnglish, shellSpanish } from './shell.ts'
import { ribbonEnglish, ribbonSpanish } from './ribbon.ts'
import { statusEnglish, statusSpanish } from './status.ts'
import { reportEnglish, reportSpanish } from './report.ts'
import { panesEnglish, panesSpanish } from './panes.ts'
import { tablesEnglish, tablesSpanish } from './tables.ts'
import { modelEnglish, modelSpanish } from './model.ts'
import { queriesEnglish, queriesSpanish } from './queries.ts'
import { dialogsEnglish, dialogsSpanish } from './dialogs.ts'
import { editorsEnglish, editorsSpanish } from './editors.ts'
import { functionsEnglish, functionsSpanish } from './functions.ts'
import { advancedEnglish, advancedSpanish } from './advanced.ts'
import { systemEnglish, systemSpanish } from './system.ts'
import { aiEnglish, aiSpanish } from './ai.ts'

export const en = {
  ...openingEnglish,
  ...shellEnglish,
  ...ribbonEnglish,
  ...statusEnglish,
  ...reportEnglish,
  ...panesEnglish,
  ...tablesEnglish,
  ...modelEnglish,
  ...queriesEnglish,
  ...dialogsEnglish,
  ...editorsEnglish,
  ...functionsEnglish,
  ...advancedEnglish,
  ...systemEnglish,
  ...aiEnglish,
} as const

export const es: Partial<Record<keyof typeof en, string>> = {
  ...openingSpanish,
  ...shellSpanish,
  ...ribbonSpanish,
  ...statusSpanish,
  ...reportSpanish,
  ...panesSpanish,
  ...tablesSpanish,
  ...modelSpanish,
  ...queriesSpanish,
  ...dialogsSpanish,
  ...editorsSpanish,
  ...functionsSpanish,
  ...advancedSpanish,
  ...systemSpanish,
  ...aiSpanish,
}
