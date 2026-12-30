// Pure helpers of the model settings (M11.10): the CURRENT FILE → Regional settings and Model pages of
// the Options dialog (`model.settings.get` / `model.settings.update`). No backend calls, so they are
// unit-tested with `node --test`.

import type { ModelSettingsOut } from './ops.gen.ts'
import { t } from './i18n.ts'

/** Why the settings cannot be changed now, or `null` when they can. */
export function modelSettingsBlocker(hasDocument: boolean, editable: boolean): string | null {
  if (!hasDocument) return t('advanced.modelSettings.noDocument')
  if (!editable) return t('app.error.readOnly')
  return null
}

/** The cultures a picker offers: the supported ones sorted, plus the current one when it is not supported. */
export function cultureOptions(supported: readonly string[], current: string | null | undefined): string[] {
  const sorted = [...supported].sort((a, b) => a.localeCompare(b, 'en'))
  if (current && !sorted.some((c) => c.toLowerCase() === current.toLowerCase())) sorted.unshift(current)
  return sorted
}

/** Why "Discourage implicit measures" cannot be turned off, or `null` when it can. */
export function discourageBlocker(settings: Pick<ModelSettingsOut, 'discourageImplicitMeasures' | 'hasCalculationGroups'>): string | null {
  if (settings.discourageImplicitMeasures && settings.hasCalculationGroups) return t('advanced.modelSettings.calcGroupNeeds')
  return null
}

/** The line under the compatibility level: what the model's features need. */
export function compatibilityNote(settings: Pick<ModelSettingsOut, 'requiredCompatibilityLevel' | 'compatibilityFeatures' | 'raisableCompatibilityLevels'>): string {
  const features = settings.compatibilityFeatures.map(
    (f) => `${f.description} (${f.minLevel}${f.verified ? '' : t('advanced.modelSettings.unverified')})`,
  )
  const needs =
    settings.requiredCompatibilityLevel == null
      ? t('advanced.modelSettings.compatNone')
      : t('advanced.modelSettings.compatNeeds', { level: settings.requiredCompatibilityLevel, features: features.join('; ') })
  const raise = settings.raisableCompatibilityLevels.length === 0 ? t('advanced.modelSettings.cannotRaise') : t('advanced.modelSettings.canRaise')
  return needs + raise
}

/** The status line after `model.settings.update`. */
export function settingsMessage(changed: boolean, what: string): string {
  return changed ? t('advanced.modelSettings.updated', { what }) : t('advanced.modelSettings.already', { what })
}
