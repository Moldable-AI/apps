import {
  BROWSER_WINDOW_SHORTCUTS,
  browserShortcutFromEvent,
} from './browser-shortcuts'
import { describe, expect, it } from 'vitest'

function shortcut(key: string, options: Partial<KeyboardEvent> = {}) {
  return browserShortcutFromEvent({
    altKey: false,
    ctrlKey: false,
    key,
    metaKey: true,
    shiftKey: false,
    ...options,
  })
}

describe('browserShortcutFromEvent', () => {
  it('registers native tab commands under the same command IDs as the handlers', () => {
    expect(
      BROWSER_WINDOW_SHORTCUTS.find(
        ({ accelerator }) => accelerator === 'CmdOrCtrl+T',
      )?.id,
    ).toBe('new-tab')
    expect(
      BROWSER_WINDOW_SHORTCUTS.find(
        ({ accelerator }) => accelerator === 'CmdOrCtrl+W',
      )?.id,
    ).toBe('close-tab')
  })

  it('maps standard browser commands', () => {
    expect(shortcut('t')).toEqual({ type: 'new-tab' })
    expect(shortcut('l')).toEqual({ type: 'focus-location' })
    expect(shortcut('w')).toEqual({ type: 'close-tab' })
    expect(shortcut('r')).toEqual({ type: 'reload' })
    expect(shortcut('[')).toEqual({ type: 'go-back' })
    expect(shortcut(']')).toEqual({ type: 'go-forward' })
  })

  it('supports reopening tabs and direct tab selection', () => {
    expect(shortcut('t', { shiftKey: true })).toEqual({
      type: 'reopen-closed-tab',
    })
    expect(shortcut('4')).toEqual({ type: 'select-tab', index: 3 })
    expect(shortcut('9')).toEqual({ type: 'select-tab', index: 8 })
  })

  it('accepts Control as the platform modifier and ignores plain keys', () => {
    expect(shortcut('l', { ctrlKey: true, metaKey: false })).toEqual({
      type: 'focus-location',
    })
    expect(shortcut('l', { metaKey: false })).toBeNull()
    expect(shortcut('l', { altKey: true })).toBeNull()
  })
})
