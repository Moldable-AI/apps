import {
  startGmailTokenKeepalive,
  startMailBackgroundSync,
} from './gmail-service'
import { runWithMailAccountContext } from './mail-account-context'
import { type MailAccount, getMailAccountsState } from './mail-accounts'

export function startMailAccountBackgroundServices(account: MailAccount) {
  runWithMailAccountContext(account, () => {
    startGmailTokenKeepalive(account.workspaceId)
    startMailBackgroundSync(account.workspaceId)
  })
}

export async function startMailBackgroundServices(workspaceId: string) {
  const state = await getMailAccountsState(workspaceId)
  for (const account of state.accounts) {
    startMailAccountBackgroundServices(account)
  }
  return state.accounts.length
}
