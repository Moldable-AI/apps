import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { isWithinDeepLTextRequestLimit } from '@/lib/deepl-limits'
import type { Language } from '@/lib/languages'
import type { SourceSelection } from '@/lib/types'
import type { TranslateError } from './editor-state'

export interface TranslationInput {
  text: string
  from: SourceSelection
  to: Language
}
interface TranslationResult {
  translatedText: string
  detectedSourceLanguage: Language
}
interface Options extends TranslationInput {
  fallback: Language
  hasResult: boolean
  isComposing: boolean
  fetcher: (input: string, init?: RequestInit) => Promise<Response>
  onStart: () => void
  onSuccess: (result: TranslationResult, input: TranslationInput) => void
  onError: (error: TranslateError) => void
}

export const TRANSLATION_DEBOUNCE_MS = 1000

export function useAutoTranslation(options: Options) {
  const { text, from, to, fallback, hasResult, isComposing, fetcher } = options
  const callbacks = useRef(options)
  useLayoutEffect(() => {
    callbacks.current = options
  })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const active = useRef<AbortController | null>(null)
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const key = JSON.stringify([text, from, to])
  const enabled =
    !!text.trim() &&
    !isComposing &&
    isWithinDeepLTextRequestLimit(text, from, to)

  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    active.current?.abort()
    active.current = null
  }, [])

  const translateNow = useCallback(() => {
    if (!enabled) return
    // Enter/button flushes the pending debounce instead of starting a duplicate.
    if (active.current) return
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    const controller = new AbortController()
    active.current = controller
    setPendingKey(key)
    callbacks.current.onStart()
    const request = async (
      input: TranslationInput,
    ): Promise<TranslationResult> => {
      const response = await fetcher('/api/translate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
        signal: controller.signal,
      })
      const data = await response.json()
      if (!response.ok)
        throw {
          message:
            typeof data?.error === 'string' ? data.error : 'Translation failed',
          missingCredential: response.status === 502,
        } satisfies TranslateError
      return data as TranslationResult
    }
    void (async () => {
      try {
        let input = { text, from, to }
        let result = await request(input)
        if (controller.signal.aborted) return
        // Detection is returned with translation. Retry once, in the other
        // direction, without showing or saving the same-language intermediate.
        if (
          from === 'auto' &&
          result.detectedSourceLanguage === to &&
          fallback !== to
        ) {
          input = { text, from, to: fallback }
          result = await request(input)
        }
        if (controller.signal.aborted) return
        callbacks.current.onSuccess(result, input)
      } catch (error) {
        if (controller.signal.aborted) return
        const failure = error as Partial<TranslateError> | null
        callbacks.current.onError({
          message: failure?.message || 'Translation failed',
          missingCredential: failure?.missingCredential === true,
        })
      } finally {
        if (active.current === controller) {
          active.current = null
          setPendingKey(null)
        }
      }
    })()
  }, [enabled, key, text, from, to, fallback, fetcher])

  // Layout cleanup invalidates work as soon as the editor changes, including
  // A → B → A edits, history restoration, workspace changes, and IME composition.
  useLayoutEffect(
    () => cancel,
    [cancel, key, fallback, hasResult, isComposing, fetcher],
  )
  useEffect(() => {
    setPendingKey(null)
    if (enabled && !hasResult)
      timer.current = setTimeout(translateNow, TRANSLATION_DEBOUNCE_MS)
    return cancel
  }, [enabled, hasResult, translateNow, cancel])

  return { translateNow, isPending: enabled && pendingKey === key }
}
