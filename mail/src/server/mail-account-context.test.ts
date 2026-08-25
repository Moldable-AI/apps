import {
  getMailAccountDataDir,
  mailAccountScopeKey,
  runWithMailAccountContext,
} from './mail-account-context'
import { describe, expect, it } from 'vitest'

describe('mail account isolation', () => {
  it('uses separate data and scheduler keys for each Gmail account', () => {
    const accountA = runWithMailAccountContext(
      { workspaceId: 'work', accountId: 'account-a' },
      () => ({
        dataDir: getMailAccountDataDir('work'),
        scopeKey: mailAccountScopeKey('work'),
      }),
    )
    const accountB = runWithMailAccountContext(
      { workspaceId: 'work', accountId: 'account-b' },
      () => ({
        dataDir: getMailAccountDataDir('work'),
        scopeKey: mailAccountScopeKey('work'),
      }),
    )

    expect(accountA.dataDir).not.toBe(accountB.dataDir)
    expect(accountA.dataDir).toContain('/accounts/account-a')
    expect(accountB.dataDir).toContain('/accounts/account-b')
    expect(accountA.scopeKey).toBe('work:account-a')
    expect(accountB.scopeKey).toBe('work:account-b')
  })

  it('keeps an existing single-account install on its legacy cache path', () => {
    const legacy = runWithMailAccountContext(
      {
        workspaceId: 'personal',
        accountId: 'legacy-account',
        useLegacyStorage: true,
      },
      () => getMailAccountDataDir('personal'),
    )

    expect(legacy).not.toContain('/accounts/legacy-account')
  })
})
