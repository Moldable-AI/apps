export type BrowserShortcut =
  | { type: 'close-tab' }
  | { type: 'focus-location' }
  | { type: 'go-back' }
  | { type: 'go-forward' }
  | { type: 'new-tab' }
  | { type: 'next-tab' }
  | { type: 'previous-tab' }
  | { type: 'reload' }
  | { type: 'reopen-closed-tab' }
  | { type: 'select-tab'; index: number }
  | { type: 'toggle-sidebar' }

export const BROWSER_WINDOW_SHORTCUTS = [
  {
    id: 'new-tab',
    label: 'New Tab',
    accelerator: 'CmdOrCtrl+T',
  },
  {
    id: 'reopen-closed-tab',
    label: 'Reopen Closed Tab',
    accelerator: 'CmdOrCtrl+Shift+T',
  },
  {
    id: 'focus-location',
    label: 'Open Location',
    accelerator: 'CmdOrCtrl+L',
  },
  { id: 'close-tab', label: 'Close Tab', accelerator: 'CmdOrCtrl+W' },
  { id: 'reload', label: 'Reload', accelerator: 'CmdOrCtrl+R' },
  { id: 'go-back', label: 'Back', accelerator: 'CmdOrCtrl+[' },
  { id: 'go-forward', label: 'Forward', accelerator: 'CmdOrCtrl+]' },
  {
    id: 'toggle-sidebar',
    label: 'Toggle Sidebar',
    accelerator: 'CmdOrCtrl+S',
  },
  { id: 'next-tab', label: 'Next Tab', accelerator: 'Ctrl+Tab' },
  {
    id: 'previous-tab',
    label: 'Previous Tab',
    accelerator: 'Ctrl+Shift+Tab',
  },
  ...Array.from({ length: 9 }, (_, index) => ({
    id: `select-tab-${index + 1}`,
    label: index === 8 ? 'Select Last Tab' : `Select Tab ${index + 1}`,
    accelerator: `CmdOrCtrl+${index + 1}`,
  })),
] as const

export function browserShortcutFromEvent(
  event: Pick<
    KeyboardEvent,
    'altKey' | 'ctrlKey' | 'key' | 'metaKey' | 'shiftKey'
  >,
): BrowserShortcut | null {
  if ((!event.metaKey && !event.ctrlKey) || event.altKey) return null

  const key = event.key.toLowerCase()
  if (key === 't') {
    return event.shiftKey ? { type: 'reopen-closed-tab' } : { type: 'new-tab' }
  }
  if (key === 'tab') {
    return event.shiftKey ? { type: 'previous-tab' } : { type: 'next-tab' }
  }
  if (event.shiftKey) return null

  if (key === 'l') return { type: 'focus-location' }
  if (key === 'w') return { type: 'close-tab' }
  if (key === 'r') return { type: 'reload' }
  if (key === '[') return { type: 'go-back' }
  if (key === ']') return { type: 'go-forward' }
  if (key === 's') return { type: 'toggle-sidebar' }
  if (/^[1-9]$/.test(key)) {
    return { type: 'select-tab', index: Number(key) - 1 }
  }
  return null
}
