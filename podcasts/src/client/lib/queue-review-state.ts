import type { EpisodeSummary } from '../../shared/podcast'

export function pendingReviewCount(items: readonly EpisodeSummary[]): number {
  return items.filter(
    (episode) =>
      (episode.status === 'queued' || episode.status === 'generating') &&
      episode.creation?.research?.state === 'waiting',
  ).length
}
