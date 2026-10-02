import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useWorkspace } from '@moldable-ai/ui'
import type { WorktreeDeleteTarget } from '../components/worktree-delete-dialog'
import type { WorktreesResult } from '../../shared/worktrees'

interface CleanupInput {
  targets: WorktreeDeleteTarget[]
  discardChanges: boolean
}
interface CleanupFailure {
  target: WorktreeDeleteTarget
  message: string
}

export function useWorktreeCleanup() {
  const { workspaceId, fetchWithWorkspace } = useWorkspace()
  const queryClient = useQueryClient()
  const mutationKey = ['git-worktree-cleanup', workspaceId]
  const failureKey = ['git-worktree-cleanup-failures', workspaceId]
  const failures = useQuery<CleanupFailure[]>({
    queryKey: failureKey,
    initialData: [],
    enabled: false,
    gcTime: Infinity,
  })
  const pending = useMutationState({
    filters: { mutationKey, exact: true, status: 'pending' },
    select: (mutation) => (mutation.state.variables as CleanupInput).targets,
  }).flat()
  const recordFailures = (next: CleanupFailure[]) => {
    queryClient.setQueryData<CleanupFailure[]>(failureKey, (previous = []) => [
      ...previous.filter(
        (failure) =>
          !next.some(
            (entry) =>
              entry.target.worktreePath === failure.target.worktreePath,
          ),
      ),
      ...next,
    ])
  }
  const mutation = useMutation({
    mutationKey,
    // Serialize batches to avoid competing Git locks. Mutation callbacks live
    // in the query client and continue after the overview/dialog unmounts.
    scope: { id: 'git-worktree-cleanup' },
    retry: false,
    onMutate: async ({ targets }: CleanupInput) => {
      queryClient.setQueryData<CleanupFailure[]>(failureKey, (previous = []) =>
        previous.filter(
          (failure) =>
            !targets.some(
              (target) => target.worktreePath === failure.target.worktreePath,
            ),
        ),
      )
      await queryClient.cancelQueries({
        queryKey: ['git-worktrees-overview', workspaceId],
      })
    },
    mutationFn: async ({ targets, discardChanges }: CleanupInput) => {
      const removed: string[] = []
      const failed: CleanupFailure[] = []
      for (const target of targets) {
        try {
          const response = await fetchWithWorkspace('/api/worktrees/remove', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              repoPath: target.repoPath,
              worktreePath: target.worktreePath,
              expectedHead: target.expectedHead,
              discardChanges: target.changedCount > 0 && discardChanges,
            }),
          })
          const result = (await response.json()) as { error?: string }
          if (!response.ok)
            throw new Error(result.error ?? 'Could not delete worktree.')
          removed.push(target.worktreePath)
        } catch (error) {
          failed.push({
            target,
            message:
              error instanceof Error
                ? error.message
                : 'Could not delete worktree.',
          })
        }
      }
      return { removed, failed }
    },
    onSuccess: async ({ removed, failed }) => {
      // A refresh started during removal must not resurrect deleted rows.
      await queryClient.cancelQueries({
        queryKey: ['git-worktrees-overview', workspaceId],
      })
      queryClient.setQueriesData<{ result: WorktreesResult | null }[]>(
        { queryKey: ['git-worktrees-overview', workspaceId] },
        (snapshots) =>
          snapshots?.map((snapshot) => ({
            ...snapshot,
            result: snapshot.result
              ? {
                  ...snapshot.result,
                  worktrees: snapshot.result.worktrees.filter(
                    (tree) => !removed.includes(tree.path),
                  ),
                }
              : null,
          })),
      )
      recordFailures(failed)
    },
    onError: (error, { targets }) => {
      recordFailures(
        targets.map((target) => ({ target, message: error.message })),
      )
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['git-worktrees-overview', workspaceId],
      })
      void queryClient.invalidateQueries({
        queryKey: ['git-worktrees', workspaceId],
      })
    },
  })
  return {
    pendingPaths: new Set(pending.map((target) => target.worktreePath)),
    failures: failures.data,
    dismissFailures: () => queryClient.setQueryData(failureKey, []),
    remove: (targets: WorktreeDeleteTarget[], discardChanges: boolean) =>
      mutation.mutate({ targets, discardChanges }),
  }
}
