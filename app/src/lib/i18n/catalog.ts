// Merged interface catalog. Each surface lives in its own file under `i18n/` and exports a
// `<surface>English` record plus a `<surface>Spanish` partial record keyed by the English keys.
// Add new surface records to both spreads below; English is the source and fallback text.

import { openingEnglish, openingSpanish } from './opening.ts'

export const en = {
  ...openingEnglish,
} as const

export const es: Partial<Record<keyof typeof en, string>> = {
  ...openingSpanish,
}
