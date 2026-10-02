import { type Language, isLanguage } from './languages'
import type { SourceSelection, TranslationRecord } from './types'
import { z } from 'zod'

const language = z.custom<Language>(
  (value) => typeof value === 'string' && isLanguage(value),
  'Unsupported language code',
)
export const preferencesSchema = z
  .object({
    source: z.union([z.literal('auto'), language]),
    target: language,
    pair: z
      .tuple([language, language])
      .refine(([a, b]) => a !== b, 'Choose two different languages'),
  })
  .strict()
export type TranslationPreferences = z.infer<typeof preferencesSchema>

export const DEFAULT_PREFERENCES: TranslationPreferences = {
  source: 'auto',
  target: 'es',
  pair: ['en', 'es'],
}

export function preferencesFromHistory(
  history: TranslationRecord[],
): TranslationPreferences {
  const latest = history[0]
  if (!latest) return DEFAULT_PREFERENCES
  const pair = history.find(
    (record) => record.sourceLanguage !== record.targetLanguage,
  )
  return {
    source: latest.requestedSource,
    target: latest.targetLanguage,
    pair: pair
      ? [pair.sourceLanguage, pair.targetLanguage]
      : DEFAULT_PREFERENCES.pair,
  }
}

export function alternateTarget(
  preferences: TranslationPreferences,
  target: Language,
): Language {
  return (
    preferences.pair.find((language) => language !== target) ??
    (target === 'en' ? 'es' : 'en')
  )
}

export function selectLanguages(
  preferences: TranslationPreferences,
  source: SourceSelection,
  target: Language,
  detected: Language | null = null,
): TranslationPreferences {
  const origin =
    source === 'auto'
      ? (detected ?? alternateTarget(preferences, preferences.target))
      : source
  return {
    source,
    target,
    pair: origin !== target ? [origin, target] : preferences.pair,
  }
}
