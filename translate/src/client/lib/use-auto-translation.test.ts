import { StrictMode, act, createElement } from 'react'
import { type Root, createRoot } from 'react-dom/client'
import { useAutoTranslation } from './use-auto-translation'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Options = Parameters<typeof useAutoTranslation>[0]
let root: Root
let node: HTMLDivElement
let options: Options
let result: ReturnType<typeof useAutoTranslation>
const response = (translatedText = 'Bonjour', detectedSourceLanguage = 'en') =>
  new Response(JSON.stringify({ translatedText, detectedSourceLanguage }))
function Harness() {
  result = useAutoTranslation(options)
  return null
}
async function render(patch: Partial<Options> = {}) {
  options = { ...options, ...patch }
  await act(async () => {
    root.render(createElement(StrictMode, null, createElement(Harness)))
  })
}
async function advance(ms = 1000) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  node = document.createElement('div')
  document.body.append(node)
  root = createRoot(node)
  options = {
    text: 'Hello',
    from: 'auto',
    to: 'fr',
    fallback: 'en',
    hasResult: false,
    isComposing: false,
    fetcher: vi.fn().mockResolvedValue(response()),
    onStart: vi.fn(),
    onSuccess: vi.fn(),
    onError: vi.fn(),
  }
})
afterEach(async () => {
  await act(async () => root.unmount())
  node.remove()
  vi.useRealTimers()
})

describe('automatic translation', () => {
  it('waits one second after the latest edit and does not duplicate under StrictMode', async () => {
    await render()
    await advance(700)
    await render({ text: 'Hello there' })
    await advance(999)
    expect(options.fetcher).not.toHaveBeenCalled()
    await advance(1)
    expect(options.fetcher).toHaveBeenCalledTimes(1)
    expect(options.onSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ translatedText: 'Bonjour' }),
      { text: 'Hello there', from: 'auto', to: 'fr' },
    )
    await advance(4000)
    expect(options.fetcher).toHaveBeenCalledTimes(1)
  })

  it('flushes the timer for manual translation without duplicate requests', async () => {
    await render()
    await advance(200)
    await act(async () => result.translateNow())
    await advance(2000)
    expect(options.fetcher).toHaveBeenCalledTimes(1)
  })

  it('reverses an auto-detected matching target once and only publishes the final result', async () => {
    options.fetcher = vi
      .fn()
      .mockResolvedValueOnce(response('Bonjour', 'fr'))
      .mockResolvedValueOnce(response('Hello', 'fr'))
    await render({ text: 'Bonjour' })
    await advance()
    expect(options.fetcher).toHaveBeenCalledTimes(2)
    const second = vi.mocked(options.fetcher).mock.calls[1][1]!
    expect(JSON.parse(second.body as string)).toEqual({
      text: 'Bonjour',
      from: 'auto',
      to: 'en',
    })
    expect(options.onSuccess).toHaveBeenCalledTimes(1)
    expect(options.onSuccess).toHaveBeenCalledWith(
      { translatedText: 'Hello', detectedSourceLanguage: 'fr' },
      { text: 'Bonjour', from: 'auto', to: 'en' },
    )
    await render({
      text: 'Bonjour',
      to: 'en',
      fallback: 'fr',
      hasResult: true,
    })
    await advance(2000)
    expect(options.fetcher).toHaveBeenCalledTimes(2)
  })

  it('honors an explicit source even when it matches the target', async () => {
    options.fetcher = vi.fn().mockResolvedValue(response('Bonjour', 'fr'))
    await render({ from: 'fr' })
    await advance()
    expect(options.fetcher).toHaveBeenCalledTimes(1)
  })

  it('cancels pending debounce on clear, ignores blank text and oversized requests', async () => {
    await render()
    await advance(900)
    await render({ text: '' })
    await advance(2000)
    await render({ text: '   ' })
    await advance(2000)
    await render({ text: 'x'.repeat(140000) })
    await advance(2000)
    expect(options.fetcher).not.toHaveBeenCalled()
    expect(result.isPending).toBe(false)
  })

  it('waits for IME composition to finish', async () => {
    await render({ isComposing: true })
    await advance(2000)
    expect(options.fetcher).not.toHaveBeenCalled()
    await render({ isComposing: false, text: 'こんにちは' })
    await advance()
    expect(options.fetcher).toHaveBeenCalledTimes(1)
  })

  it.each(['resolve', 'reject'] as const)(
    'ignores an obsolete request that later %ss even after A → B → A',
    async (mode) => {
      let resolve!: (value: Response) => void
      let reject!: (reason: Error) => void
      const old = new Promise<Response>((yes, no) => {
        resolve = yes
        reject = no
      })
      options.fetcher = vi
        .fn()
        .mockReturnValueOnce(old)
        .mockResolvedValue(response('New translation'))
      await render()
      await advance()
      expect(result.isPending).toBe(true)
      const signal = vi.mocked(options.fetcher).mock.calls[0][1]!.signal!
      await render({ text: 'Goodbye' })
      expect(signal.aborted).toBe(true)
      expect(result.isPending).toBe(false)
      await render({ text: 'Hello' })
      await advance()
      await act(async () => {
        if (mode === 'resolve') resolve(response('OLD'))
        else reject(new Error('OLD'))
      })
      expect(options.onSuccess).toHaveBeenCalledTimes(1)
      expect(options.onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ translatedText: 'New translation' }),
        expect.anything(),
      )
      expect(options.onError).not.toHaveBeenCalled()
    },
  )

  it('invalidates in-flight work when the target changes', async () => {
    let finish!: (response: Response) => void
    options.fetcher = vi
      .fn()
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
      )
      .mockResolvedValue(response('Hola'))
    await render()
    await advance()
    await render({ to: 'es' })
    await act(async () => finish(response('OLD')))
    expect(options.onSuccess).not.toHaveBeenCalled()
    await advance()
    expect(options.onSuccess).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ to: 'es' }),
    )
  })

  it('does not translate restored history or loop on provider errors', async () => {
    await render({ hasResult: true })
    await advance(2000)
    expect(options.fetcher).not.toHaveBeenCalled()
    options.fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: 'Missing key' }), { status: 502 }),
      )
    await render({ hasResult: false })
    await advance(4000)
    expect(options.fetcher).toHaveBeenCalledTimes(1)
    expect(options.onError).toHaveBeenCalledWith({
      message: 'Missing key',
      missingCredential: true,
    })
    expect(result.isPending).toBe(false)
  })

  it('aborts when unmounted without publishing a late result', async () => {
    let finish!: (response: Response) => void
    options.fetcher = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        finish = resolve
      }),
    )
    await render()
    await advance()
    const signal = vi.mocked(options.fetcher).mock.calls[0][1]!.signal!
    await act(async () => root.unmount())
    root = createRoot(node)
    expect(signal.aborted).toBe(true)
    await act(async () => finish(response()))
    expect(options.onSuccess).not.toHaveBeenCalled()
  })
})
