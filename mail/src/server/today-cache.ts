import { ensureDir, readJson, safePath, writeJson } from '@moldable-ai/storage'
import { getMailAccountDataDir } from './mail-account-context'

const TODAY_CACHE_FILENAME = 'today.json'

export interface CachedTodayPayload {
  generatedAt: string
  items: unknown[]
  resume: unknown
}

function todayCachePath(workspaceId?: string) {
  return safePath(getMailAccountDataDir(workspaceId), TODAY_CACHE_FILENAME)
}

export async function readCachedToday(workspaceId?: string) {
  return readJson<CachedTodayPayload | null>(todayCachePath(workspaceId), null)
}

export async function writeCachedToday(
  workspaceId: string | undefined,
  payload: CachedTodayPayload,
) {
  await ensureDir(getMailAccountDataDir(workspaceId))
  await writeJson(todayCachePath(workspaceId), payload)
}
