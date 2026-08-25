import { getAppDataDir, safePath } from '@moldable-ai/storage'
import { AsyncLocalStorage } from 'node:async_hooks'

export interface MailAccountContext {
  workspaceId: string
  accountId: string
  vaultGroupId?: string
  useLegacyStorage?: boolean
}

const mailAccountStorage = new AsyncLocalStorage<MailAccountContext>()

export function runWithMailAccountContext<T>(
  context: MailAccountContext,
  task: () => T,
): T {
  return mailAccountStorage.run(context, task)
}

export function enterMailAccountContext(context: MailAccountContext) {
  mailAccountStorage.enterWith(context)
}

export function getMailAccountContext(workspaceId?: string) {
  const context = mailAccountStorage.getStore()
  if (!context) return null
  if (workspaceId && context.workspaceId !== workspaceId) return null
  return context
}

export function getMailAccountDataDir(workspaceId?: string) {
  const base = getAppDataDir(workspaceId)
  const context = getMailAccountContext(workspaceId)
  if (!context || context.useLegacyStorage) return base
  return safePath(base, 'accounts', safeAccountSegment(context.accountId))
}

export function mailAccountScopeKey(workspaceId: string) {
  const context = getMailAccountContext(workspaceId)
  return `${workspaceId}:${context?.accountId ?? 'legacy'}`
}

function safeAccountSegment(accountId: string) {
  return accountId.replace(/[^a-zA-Z0-9_-]/g, '_') || 'account'
}
