import { app } from './app'
import { getStockfishAnalysis } from './stockfish'
import { getUiSession, startNewGame, submitMove } from './workspace-state'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('./stockfish', async (original) => ({
  ...(await original<typeof import('./stockfish')>()),
  getStockfishAnalysis: vi.fn(),
}))
let home = ''
let dataDir = ''
beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'chess-research-'))
  vi.stubEnv('MOLDABLE_HOME', home)
  vi.stubEnv('MOLDABLE_APP_ID', 'chess')
  vi.stubEnv('MOLDABLE_APP_DATA_DIR', '')
  vi.stubEnv('MOLDABLE_WORKSPACE_ID', '')
  dataDir = join(home, 'workspaces', 'research', 'apps', 'chess', 'data')
})
afterEach(async () => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  await rm(home, { recursive: true, force: true })
})
async function rpc(
  method: string,
  params: Record<string, unknown>,
  workspace = 'research',
) {
  return app.request('/api/moldable/rpc', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-moldable-workspace': workspace,
      'x-moldable-workspace-id': workspace,
      'x-moldable-rpc': '1',
    },
    body: JSON.stringify({ method, params }),
  })
}
async function playedGame() {
  const session = await startNewGame(dataDir, {
    mode: 'local',
    playerColor: 'white',
  })
  const first = await submitMove(dataDir, {
    gameId: session.game.id,
    expectedRevision: session.game.revision,
    move: 'e2e4',
    actor: 'local',
  })
  await submitMove(dataDir, {
    gameId: first.gameId,
    expectedRevision: first.revision,
    move: 'e7e5',
    actor: 'local',
  })
  return session.game.id
}
it('reads the same saved history in bounded pages without changing the active game', async () => {
  const id = await playedGame()
  await startNewGame(dataDir, { mode: 'local', playerColor: 'white' })
  const before = await getUiSession(dataDir)
  const history = await (await rpc('chess.games.list', {})).json()
  expect(history.result.games).toHaveLength(1)
  expect(history.result.games[0].gameId).toBe(id)
  const selector = {
    gameId: id,
    expectedRevision: history.result.games[0].revision,
  }
  const details = await (
    await rpc('chess.games.get', { ...selector, limit: 1 })
  ).json()
  expect(details.result.moves).toMatchObject([
    { ply: 1, uci: 'e2e4', san: 'e4' },
  ])
  expect(details.result.nextOffset).toBe(1)
  expect(details.result.moves[0]).not.toHaveProperty('operationId')
  const second = await (
    await rpc('chess.games.get', { ...selector, offset: 1, limit: 1 })
  ).json()
  expect(second.result.moves[0].fenBefore).toBe(
    details.result.moves[0].fenAfter,
  )
  const http = await (
    await app.request(`/api/games/${id}`, {
      headers: { 'x-moldable-workspace': 'research' },
    })
  ).json()
  expect(http.moves[1].san).toBe(second.result.moves[0].san)
  expect(await getUiSession(dataDir)).toEqual(before)
  expect((await rpc('chess.games.get', selector, 'other')).status).toBe(404)
  expect(
    (await rpc('chess.games.get', { ...selector, expectedRevision: 999 }))
      .status,
  ).toBe(409)
  expect(
    (await rpc('chess.games.get', { ...selector, limit: 81 })).status,
  ).toBe(400)
})
it('grounds engine analysis in a recorded position and identifies the score perspective', async () => {
  const id = await playedGame()
  const before = await getUiSession(dataDir)
  vi.mocked(getStockfishAnalysis).mockResolvedValue({
    lines: [
      {
        move: 'e7e5',
        depth: 16,
        centipawns: -15,
        pv: Array(30).fill('e7e5') as string[],
      },
    ],
  })
  const response = await (
    await rpc('chess.games.analyzePosition', { gameId: id, ply: 1 })
  ).json()
  expect(response.result).toMatchObject({
    available: true,
    gameId: id,
    ply: 1,
    scorePerspective: 'black',
  })
  expect(response.result.lines[0].pv).toHaveLength(16)
  expect(getStockfishAnalysis).toHaveBeenCalledWith(
    dataDir,
    before!.game.moves[0]!.fenAfter,
  )
  expect(await getUiSession(dataDir)).toEqual(before)
  vi.mocked(getStockfishAnalysis).mockResolvedValue(null)
  expect(
    (
      await (
        await rpc('chess.games.analyzePosition', { gameId: id, ply: 0 })
      ).json()
    ).result.available,
  ).toBe(false)
  expect(
    (await rpc('chess.games.analyzePosition', { gameId: id, ply: 3 })).status,
  ).toBe(400)
  expect(
    (await rpc('chess.games.analyzePosition', { gameId: id, ply: 0 }, 'other'))
      .status,
  ).toBe(404)
})
