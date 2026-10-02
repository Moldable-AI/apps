import {
  alternateTarget,
  preferencesFromHistory,
  preferencesSchema,
} from '@/lib/preferences'
import type { TranslationRecord } from '@/lib/types'
import { initialTranslateState, translateReducer } from './editor-state'
import { describe, expect, it } from 'vitest'

const record: TranslationRecord = {
  id: 'one',
  createdAt: '2026-09-28T12:00:00Z',
  requestedSource: 'auto',
  sourceLanguage: 'de',
  targetLanguage: 'fr',
  sourceText: 'Hallo',
  translatedText: 'Bonjour',
}

describe('language preferences and editor state', () => {
  it('seeds existing users from their latest history rather than resetting to Spanish', () => {
    expect(preferencesFromHistory([record])).toEqual({
      source: 'auto',
      target: 'fr',
      pair: ['de', 'fr'],
    })
  })
  it('preserves a useful pair when the most recent translation had identical languages', () => {
    expect(
      preferencesFromHistory([{ ...record, sourceLanguage: 'fr' }, record])
        .pair,
    ).toEqual(['de', 'fr'])
  })
  it('validates saved settings and rejects invalid or same-language pairs', () => {
    expect(
      preferencesSchema.safeParse({
        source: 'auto',
        target: 'fr',
        pair: ['fr', 'fr'],
      }).success,
    ).toBe(false)
    expect(
      preferencesSchema.safeParse({
        source: 'auto',
        target: 'constructor',
        pair: ['de', 'fr'],
      }).success,
    ).toBe(false)
  })
  it('remembers an explicit target even with no text and retains the normal source', () => {
    const state = translateReducer(initialTranslateState, {
      type: 'set-target',
      target: 'fr',
    })
    expect(state.preferences).toEqual({
      source: 'auto',
      target: 'fr',
      pair: ['en', 'fr'],
    })
  })
  it('learns a non-English pair from detection and supports both directions', () => {
    const state = translateReducer(initialTranslateState, {
      type: 'set-output',
      output: 'Bonjour',
      detected: 'de',
      target: 'fr',
    })
    expect(state.preferences).toEqual({
      source: 'auto',
      target: 'fr',
      pair: ['de', 'fr'],
    })
    expect(alternateTarget(state.preferences, 'fr')).toBe('de')
    const reversed = translateReducer(state, {
      type: 'set-output',
      output: 'Hallo',
      detected: 'fr',
      target: 'de',
    })
    expect(alternateTarget(reversed.preferences, 'de')).toBe('fr')
  })
  it('persists swaps using the learned counterpart rather than hardcoded English', () => {
    const restored = translateReducer(initialTranslateState, {
      type: 'restore-record',
      record,
    })
    const cleared = translateReducer(restored, { type: 'clear-input' })
    const swapped = translateReducer(cleared, { type: 'swap' })
    expect(swapped.preferences).toEqual({
      source: 'fr',
      target: 'de',
      pair: ['fr', 'de'],
    })
  })
  it('invalidates output, errors, and detection on edits while retaining the pair', () => {
    const restored = translateReducer(initialTranslateState, {
      type: 'restore-record',
      record,
    })
    const edited = translateReducer(restored, {
      type: 'set-input',
      input: 'New text',
    })
    expect(edited.output).toBe('')
    expect(edited.detected).toBeNull()
    expect(edited.preferences.pair).toEqual(['de', 'fr'])
  })
  it('preserves restored output and stores its language choices', () => {
    const restored = translateReducer(initialTranslateState, {
      type: 'restore-record',
      record,
    })
    expect(restored.output).toBe('Bonjour')
    expect(restored.preferences).toEqual({
      source: 'auto',
      target: 'fr',
      pair: ['de', 'fr'],
    })
  })
})
