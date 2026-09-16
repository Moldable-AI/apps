import type { ChessGameRecord } from '../shared/types'
import { getStockfishAnalysis } from './stockfish'
import { ChessStateError, getGame, getGames } from './workspace-state'
import { z } from 'zod'

export const gameHistoryParamsSchema = z
  .object({
    limit: z.number().int().min(1).max(20).default(5),
    offset: z.number().int().min(0).max(100).default(0),
  })
  .strict()
const gameSelectorSchema = z
  .object({
    gameId: z.string().min(1).max(120),
    expectedRevision: z.number().int().positive().optional(),
  })
  .strict()
export const gameDetailsParamsSchema = gameSelectorSchema
  .extend({
    offset: z.number().int().min(0).max(600).default(0),
    limit: z.number().int().min(1).max(80).default(40),
  })
  .strict()
export const gameAnalysisParamsSchema = gameSelectorSchema
  .extend({
    ply: z.number().int().min(0).max(600),
  })
  .strict()

function summary(game: ChessGameRecord) {
  return {
    gameId: game.id,
    revision: game.revision,
    title: game.title,
    updatedAt: game.updatedAt,
    completedAt: game.completedAt ?? null,
    mode: game.mode,
    engine: game.engine,
    playerColor: game.playerColor,
    result: game.result,
    resultLabel: game.resultLabel,
    moveCount: game.moves.length,
    reference: `app://chess/games/${encodeURIComponent(game.id)}`,
  }
}

async function selectedGame(
  dataDir: string,
  input: z.infer<typeof gameSelectorSchema>,
) {
  const game = await getGame(dataDir, input.gameId)
  if (!game)
    throw new ChessStateError(
      'game_not_found',
      'This game is not available in this workspace.',
      404,
    )
  if (
    input.expectedRevision !== undefined &&
    input.expectedRevision !== game.revision
  )
    throw new ChessStateError(
      'revision_conflict',
      'This game changed. Read its latest revision before continuing.',
      409,
    )
  return game
}

/** Read the same authoritative history used by desktop and mobile, without selecting a game. */
export async function listResearchGames(dataDir: string, params: unknown) {
  const { limit, offset } = gameHistoryParamsSchema.parse(params)
  const games = (await getGames(dataDir)).filter(
    (game) => game.moves.length > 0,
  )
  return {
    games: games.slice(offset, offset + limit).map(summary),
    nextOffset: offset + limit < games.length ? offset + limit : null,
  }
}

export async function readResearchGame(dataDir: string, params: unknown) {
  const input = gameDetailsParamsSchema.parse(params)
  const game = await selectedGame(dataDir, input)
  return {
    ...summary(game),
    startFen: game.startFen,
    currentFen: game.currentFen,
    moves: game.moves
      .slice(input.offset, input.offset + input.limit)
      .map((move, index) => ({
        ply: input.offset + index + 1,
        san: move.san,
        uci: move.uci,
        playedBy: move.playedBy,
        fenBefore:
          move.fenBefore ??
          (input.offset + index === 0
            ? game.startFen
            : game.moves[input.offset + index - 1]!.fenAfter),
        fenAfter: move.fenAfter,
      })),
    nextOffset:
      input.offset + input.limit < game.moves.length
        ? input.offset + input.limit
        : null,
  }
}

export async function analyzeResearchPosition(
  dataDir: string,
  params: unknown,
) {
  const input = gameAnalysisParamsSchema.parse(params)
  const game = await selectedGame(dataDir, input)
  if (input.ply > game.moves.length)
    throw new ChessStateError(
      'invalid_position',
      'That move is not present in this game.',
      400,
    )
  const fen =
    input.ply === 0 ? game.startFen : game.moves[input.ply - 1]!.fenAfter
  const analysis = await getStockfishAnalysis(dataDir, fen)
  return {
    gameId: game.id,
    revision: game.revision,
    ply: input.ply,
    fen,
    reference: `${summary(game).reference}?ply=${input.ply}`,
    available: Boolean(analysis?.lines.length),
    scorePerspective: fen.split(' ')[1] === 'w' ? 'white' : 'black',
    scoreExplanation:
      'Positive scores favor the side to move. Compare positions using a consistent color perspective. Mate scores are moves to mate, not centipawns.',
    ...(analysis?.lines.length
      ? {}
      : {
          reason:
            'Position analysis is unavailable. Do not claim engine-verified mistakes or evaluations.',
        }),
    lines: (analysis?.lines ?? [])
      .slice(0, 3)
      .map((line) => ({ ...line, pv: line.pv.slice(0, 16) })),
  }
}
