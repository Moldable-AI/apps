import { startMailBackgroundServices } from './mail-background'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { syncStarts, tokenStarts } = vi.hoisted(() => ({
  syncStarts: [] as string[],
  tokenStarts: [] as string[],
}))

vi.mock('./gmail-service', async () => {
  const { getMailAccountContext } = await import('./mail-account-context')
  return {
    startGmailTokenKeepalive: () => {
      tokenStarts.push(getMailAccountContext()?.accountId ?? 'missing')
    },
    startMailBackgroundSync: () => {
      syncStarts.push(getMailAccountContext()?.accountId ?? 'missing')
    },
  }
})

vi.mock('./mail-accounts', () => ({
  getMailAccountsState: async (workspaceId: string) => ({
    activeAccountId: 'account-a',
    accounts: [
      {
        workspaceId,
        accountId: 'account-a',
        vaultGroupId: 'gmail-account-a',
        emailAddress: 'a@example.com',
        connectedAt: '2026-08-22T00:00:00.000Z',
        lastUsedAt: '2026-08-22T00:00:00.000Z',
      },
      {
        workspaceId,
        accountId: 'account-b',
        vaultGroupId: 'gmail-account-b',
        emailAddress: 'b@example.com',
        connectedAt: '2026-08-22T00:00:00.000Z',
        lastUsedAt: '2026-08-22T00:00:00.000Z',
      },
    ],
  }),
}))

describe('Mail background startup', () => {
  beforeEach(() => {
    syncStarts.length = 0
    tokenStarts.length = 0
  })

  it('starts refresh and token maintenance for every connected account', async () => {
    await expect(startMailBackgroundServices('work')).resolves.toBe(2)
    expect(syncStarts).toEqual(['account-a', 'account-b'])
    expect(tokenStarts).toEqual(['account-a', 'account-b'])
  })
})
