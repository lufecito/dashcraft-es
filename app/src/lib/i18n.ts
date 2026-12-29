// Spanish desktop interface lookup. The interface defaults to Spanish (`t`); a message missing
// from the Spanish catalog falls back to the English source. Plain typed records only: no
// dependencies, no DOM and no runtime locale switching. Tests: `tests/i18n.test.ts`.

import { en, es } from './i18n/catalog.ts'

export type MessageKey = keyof typeof en
export type MessageParams = Record<string, string | number>

/** Replaces `{name}` placeholders with the supplied values; unknown placeholders stay as written. */
export function formatMessage(template: string, params: MessageParams = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  })
}

/** Expands one message from a pair of catalogs: Spanish when present, the English source otherwise. */
export function translateMessage(
  english: Readonly<Record<string, string>>,
  spanish: Readonly<Record<string, string | undefined>>,
  key: string,
  params: MessageParams = {},
): string {
  const localized = spanish[key]
  const source = localized !== undefined && localized.trim() !== '' ? localized : english[key]
  return source === undefined ? key : formatMessage(source, params)
}

/** Static Spanish default, falling back to the English source when a key is not translated yet. */
export function t(key: MessageKey, params: MessageParams = {}): string {
  return translateMessage(en, es, key, params)
}

/** Singular or plural Spanish message for `count`, with the number formatted for Spanish. */
export function tCount(one: MessageKey, other: MessageKey, count: number, params: MessageParams = {}): string {
  return t(count === 1 ? one : other, { count: count.toLocaleString('es'), ...params })
}
