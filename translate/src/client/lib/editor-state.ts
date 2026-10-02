import type { Language } from '@/lib/languages'
import {
  DEFAULT_PREFERENCES,
  type TranslationPreferences,
  alternateTarget,
  selectLanguages,
} from '@/lib/preferences'
import type { SourceSelection, TranslationRecord } from '@/lib/types'

export interface TranslateError {
  message: string
  missingCredential: boolean
}

export interface TranslateState {
  source: SourceSelection
  target: Language
  preferences: TranslationPreferences
  input: string
  output: string
  detected: Language | null
  error: TranslateError | null
  copied: boolean
  historyOpen: boolean
}

export type TranslateAction =
  | { type: 'set-source'; source: SourceSelection }
  | { type: 'set-target'; target: Language }
  | { type: 'set-input'; input: string }
  | { type: 'clear-input' }
  | {
      type: 'set-output'
      output: string
      detected: Language | null
      target: Language
    }
  | { type: 'set-error'; error: TranslateError | null }
  | { type: 'set-copied'; copied: boolean }
  | { type: 'set-history-open'; open: boolean }
  | { type: 'swap' }
  | { type: 'restore-record'; record: TranslationRecord }

export const initialTranslateState: TranslateState = {
  source: 'auto',
  target: 'es',
  preferences: DEFAULT_PREFERENCES,
  input: '',
  output: '',
  detected: null,
  error: null,
  copied: false,
  historyOpen: false,
}

export function translateReducer(
  state: TranslateState,
  action: TranslateAction,
): TranslateState {
  switch (action.type) {
    case 'set-source':
      return {
        ...state,
        source: action.source,
        output: '',
        detected: null,
        error: null,
        preferences: selectLanguages(
          state.preferences,
          action.source,
          state.target,
        ),
      }
    case 'set-target':
      return {
        ...state,
        target: action.target,
        output: '',
        error: null,
        preferences: selectLanguages(
          state.preferences,
          state.source,
          action.target,
          state.detected,
        ),
      }
    case 'set-input':
      return {
        ...state,
        input: action.input,
        output: '',
        detected: null,
        error: null,
        copied: false,
      }
    case 'clear-input':
      return { ...state, input: '', output: '', detected: null, error: null }
    case 'set-output':
      return {
        ...state,
        output: action.output,
        target: action.target,
        preferences: selectLanguages(
          state.preferences,
          state.source,
          action.target,
          action.detected,
        ),
        detected: action.detected,
        error: null,
      }
    case 'set-error':
      return { ...state, error: action.error }
    case 'set-copied':
      return { ...state, copied: action.copied }
    case 'set-history-open':
      return { ...state, historyOpen: action.open }
    case 'swap': {
      const nextSource: Language =
        state.source === 'auto'
          ? (state.detected ?? alternateTarget(state.preferences, state.target))
          : state.source
      return {
        ...state,
        source: state.target,
        target: nextSource,
        preferences: selectLanguages(
          state.preferences,
          state.target,
          nextSource,
        ),
        input: state.output || state.input,
        output: '',
        detected: null,
        error: null,
      }
    }
    case 'restore-record':
      return {
        ...state,
        source: action.record.requestedSource,
        target: action.record.targetLanguage,
        preferences: selectLanguages(
          state.preferences,
          action.record.requestedSource,
          action.record.targetLanguage,
          action.record.sourceLanguage,
        ),
        input: action.record.sourceText,
        output: action.record.translatedText,
        detected:
          action.record.requestedSource === 'auto'
            ? action.record.sourceLanguage
            : null,
        error: null,
        historyOpen: false,
      }
  }
}
