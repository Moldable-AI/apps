export type WorktreeState =
  | 'changes'
  | 'unpushed'
  | 'clean'
  | 'possibly-stale'
  | 'missing'
  | 'unavailable'
  | 'bare'

export interface WorktreeInfo {
  path: string
  branch: string | null
  head: string | null
  main: boolean
  current: boolean
  detached: boolean
  bare: boolean
  locked: string | null
  prunable: string | null
  state: WorktreeState
  changedCount: number | null
  staged: number
  unstaged: number
  untracked: number
  conflicts: number
  upstream: string | null
  ahead: number | null
  behind: number | null
  aheadOfMain: number | null
  commitsPreserved: boolean | null
  lastActivityAt: string | null
  lastCommitAt: string | null
  lastCommitSubject: string | null
  error: string | null
}

export interface WorktreesResult {
  worktrees: WorktreeInfo[]
  checkedAt: string
  staleDays: number
}

export function worktreeDeleteBlocker(
  tree: WorktreeInfo,
  discardChanges = false,
): string | null {
  if (tree.main || tree.bare) return 'The main checkout cannot be deleted.'
  if (tree.current) return 'The selected checkout cannot be deleted.'
  if (tree.locked) return 'Unlock this worktree in Git before deleting it.'
  if (
    tree.state !== 'missing' &&
    (tree.changedCount === null || tree.state === 'unavailable')
  )
    return 'Worktree status is unavailable.'
  if (tree.commitsPreserved === null || tree.commitsPreserved === undefined)
    return "Could not verify that this checkout's commits are preserved on a branch."
  if (!tree.commitsPreserved)
    return 'This detached checkout has commits that are not preserved on a branch.'
  if ((tree.changedCount ?? 0) > 0 && !discardChanges)
    return 'Confirm discarding uncommitted changes and untracked files before deleting this worktree.'
  return null
}
