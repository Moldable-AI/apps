import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'

const AIVAULT_ENV_KEYS = [
  'AIVAULT_DIR',
  'AIVAULTD_SOCKET',
  'AIVAULTD_SHARED_SOCKET',
  'HOME',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'LOGNAME',
  'PATH',
  'SHELL',
  'TMP',
  'TMPDIR',
  'USER',
] as const

export type SpawnAivault = (
  command: string,
  args: readonly string[],
  options: {
    env: NodeJS.ProcessEnv
    stdio: ['ignore', 'pipe', 'pipe']
  },
) => ChildProcessWithoutNullStreams

function getAivaultEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const key of AIVAULT_ENV_KEYS) {
    const value = process.env[key]
    if (value) env[key] = value
  }
  return env
}

function contextArgs(workspaceId: string) {
  const id = workspaceId.trim()
  const groupId =
    process.env.MOLDABLE_GROUP_ID?.trim() ||
    process.env.AIVAULT_GROUP_ID?.trim() ||
    id
  return ['--workspace-id', id, '--group-id', groupId]
}

export function firecrawlArgs(workspaceId: string, url: string): string[] {
  return [
    'json',
    'firecrawl/scrape',
    ...contextArgs(workspaceId),
    '--method',
    'POST',
    '--path',
    '/v2/scrape',
    '--header',
    'Content-Type=application/json',
    '--body',
    JSON.stringify({ url, formats: ['markdown'] }),
  ]
}

export function runAivault(
  args: string[],
  spawnImpl: SpawnAivault = spawn as SpawnAivault,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const binary = process.env.AIVAULT_BIN?.trim() || 'aivault'
    const child = spawnImpl(binary, args, {
      env: getAivaultEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const stdout: Buffer[] = []
    const stderr: Buffer[] = []
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) {
        resolve(Buffer.concat(stdout))
        return
      }
      const message = Buffer.concat(stderr).toString('utf8').trim()
      reject(
        new Error(
          message ||
            `aivault ${args.slice(0, 2).join(' ')} exited with code ${code}`,
        ),
      )
    })
  })
}

export async function invokeFirecrawl(
  workspaceId: string,
  url: string,
  spawnImpl?: SpawnAivault,
): Promise<unknown> {
  const output = await runAivault(firecrawlArgs(workspaceId, url), spawnImpl)
  const parsed = JSON.parse(output.toString('utf8')) as {
    response?: { json?: unknown; status?: number }
  }
  if (parsed.response?.status && parsed.response.status >= 400) {
    throw new Error(`Firecrawl returned HTTP ${parsed.response.status}.`)
  }
  return parsed.response?.json ?? parsed
}
