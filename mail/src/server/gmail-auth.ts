import {
  ensureDir,
  getAppDataDir,
  readJson,
  safePath,
  writeJson,
} from '@moldable-ai/storage'
import { upsertWorkspaceSecret } from './aivault'
import { getMailAccountContext } from './mail-account-context'
import {
  GMAIL_VAULT_SECRET_NAME,
  isMailAccountAuthenticated,
  registerMailAccount,
  removeMailAccount,
} from './mail-accounts'
import crypto from 'node:crypto'

interface GoogleTokens {
  access_token?: string
  refresh_token?: string
  expiry_date?: number
  token_type?: string
  scope?: string
  expires_in?: number
}

interface BrokerTokenResponse {
  ok?: boolean
  tokens?: GoogleTokens
  error?: {
    code?: string
    message?: string
  }
}

interface PKCEState {
  candidate_account_id: string
  code_verifier: string
  created_at: number
  state: string
  workspace_id?: string
}

const DEFAULT_CLIENT_ID =
  '41613180648-695hpsmivjfsi02vkge9k713j3un09i4.apps.googleusercontent.com'
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/contacts.readonly',
]

function getRedirectUri(): string {
  const port = process.env.MOLDABLE_PORT || process.env.PORT || '3007'
  return `http://localhost:${port}/api/auth/callback`
}

function getClientCredentials() {
  return {
    clientId:
      process.env.GMAIL_GOOGLE_CLIENT_ID ??
      process.env.GOOGLE_CLIENT_ID ??
      DEFAULT_CLIENT_ID,
  }
}

function getBrokerUrl() {
  return (
    process.env.GOOGLE_OAUTH_BROKER_URL ??
    process.env.MOLDABLE_AUTH_URL ??
    'https://auth.moldable.sh'
  ).replace(/\/+$/, '')
}

function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url')
}

function generateCodeChallenge(verifier: string): string {
  return crypto.createHash('sha256').update(verifier).digest('base64url')
}

function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('base64url')
}

function tokenPath(workspaceId?: string) {
  return safePath(getAppDataDir(workspaceId), 'gmail-tokens.json')
}

function pkcePath(state: string) {
  return safePath(getAppDataDir(), 'oauth', `gmail-${state}.json`)
}

function toVaultOAuthPayload(tokens: GoogleTokens) {
  const { clientId } = getClientCredentials()
  const accessTokenExpiresAtMs =
    tokens.expiry_date ??
    (tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : undefined)

  return JSON.stringify({
    clientId,
    refreshToken: tokens.refresh_token ?? '',
    accessToken: tokens.access_token ?? null,
    accessTokenExpiresAtMs: accessTokenExpiresAtMs ?? 0,
  })
}

export async function getAuthUrl(workspaceId?: string) {
  const { clientId } = getClientCredentials()
  const codeVerifier = generateCodeVerifier()
  const codeChallenge = generateCodeChallenge(codeVerifier)
  const state = generateOAuthState()
  const candidateAccountId = crypto.randomUUID()
  const dataDir = safePath(getAppDataDir(), 'oauth')

  await ensureDir(dataDir)
  await writeJson(pkcePath(state), {
    candidate_account_id: candidateAccountId,
    code_verifier: codeVerifier,
    created_at: Date.now(),
    state,
    workspace_id: workspaceId,
  } satisfies PKCEState)

  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', getRedirectUri())
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', SCOPES.join(' '))
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent select_account')
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('code_challenge', codeChallenge)
  return url.toString()
}

export async function saveTokens(code: string, state: string | undefined) {
  if (!state || !/^[a-zA-Z0-9_-]{20,100}$/.test(state)) {
    throw new Error('OAuth state mismatch - please try authenticating again')
  }
  const statePath = pkcePath(state)
  const pkceState = await readJson<PKCEState | null>(statePath, null)

  if (!pkceState) {
    throw new Error('PKCE state not found - auth flow may have expired')
  }

  if (Date.now() - pkceState.created_at > 10 * 60 * 1000) {
    throw new Error('PKCE state expired - please try authenticating again')
  }

  if (state !== pkceState.state) {
    throw new Error('OAuth state mismatch - please try authenticating again')
  }

  const { clientId } = getClientCredentials()
  const response = await fetch(`${getBrokerUrl()}/api/google/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId,
      code,
      codeVerifier: pkceState.code_verifier,
      redirectUri: getRedirectUri(),
    }),
  })
  const brokerResponse = (await response.json()) as BrokerTokenResponse
  const tokens = brokerResponse.tokens

  if (!response.ok || !tokens) {
    throw new Error(
      brokerResponse.error?.message ??
        brokerResponse.error?.code ??
        'Google token exchange failed',
    )
  }

  if (!tokens.refresh_token) {
    throw new Error(
      'Google did not return a refresh token. Please reconnect Gmail.',
    )
  }

  const workspaceId = pkceState.workspace_id ?? 'personal'

  const account = await registerMailAccount({
    workspaceId,
    candidateAccountId: pkceState.candidate_account_id,
    vaultPayload: toVaultOAuthPayload(tokens),
  })
  await writeJson(statePath, null)

  return { tokens, account }
}

export async function isAuthenticated(
  workspaceId?: string,
  accountId?: string | null,
): Promise<boolean> {
  const id = workspaceId ?? 'personal'
  await migrateLegacyTokensToVault(id)
  return isMailAccountAuthenticated(
    id,
    accountId ?? getMailAccountContext(id)?.accountId,
  )
}

export async function clearTokens(
  workspaceId?: string,
  accountId?: string | null,
): Promise<{ activeAccountId: string | null }> {
  const id = workspaceId ?? 'personal'
  const result = await removeMailAccount(id, accountId ?? '')
  const dataDir = getAppDataDir(workspaceId)
  await ensureDir(dataDir)
  await writeJson(tokenPath(workspaceId), null)
  return result
}

async function migrateLegacyTokensToVault(workspaceId: string) {
  const legacyTokens = await readJson<GoogleTokens | null>(
    tokenPath(workspaceId),
    null,
  )
  if (!legacyTokens?.refresh_token) return

  await upsertWorkspaceSecret(
    workspaceId,
    GMAIL_VAULT_SECRET_NAME,
    toVaultOAuthPayload(legacyTokens),
  )
  await writeJson(tokenPath(workspaceId), null)
}
