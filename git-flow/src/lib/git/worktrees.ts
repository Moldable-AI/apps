import {
  type WorktreeInfo,
  type WorktreesResult,
  worktreeDeleteBlocker,
} from '../../shared/worktrees'
import { execFile } from 'node:child_process'
import { realpath, stat } from 'node:fs/promises'
import { promisify } from 'node:util'

const exec = promisify(execFile)
export const STALE_DAYS = 14

// Inspection never refreshes the index, recovers locks, fetches or prunes.
async function git(cwd: string, args: string[]) {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' }
  for (const key of [
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'GIT_COMMON_DIR',
  ]) {
    delete (env as NodeJS.ProcessEnv)[key]
  }
  const { stdout } = await exec('git', ['--no-optional-locks', ...args], {
    cwd,
    env,
    timeout: 15_000,
    maxBuffer: 8 * 1024 * 1024,
  })
  return stdout
}

export function parseWorktrees(output: string): WorktreeInfo[] {
  return output
    .split('\0\0')
    .filter(Boolean)
    .map((record, index): WorktreeInfo => {
      const fields = new Map(
        record
          .split('\0')
          .filter(Boolean)
          .map((field) => {
            const space = field.indexOf(' ')
            return space < 0
              ? [field, '']
              : [field.slice(0, space), field.slice(space + 1)]
          }),
      )
      return {
        path: fields.get('worktree') ?? '',
        branch: fields.get('branch')?.replace(/^refs\/heads\//, '') ?? null,
        head: fields.get('HEAD') ?? null,
        main: index === 0,
        current: false,
        detached: fields.has('detached'),
        bare: fields.has('bare'),
        locked: fields.has('locked') ? fields.get('locked') || 'Locked' : null,
        prunable: fields.has('prunable')
          ? fields.get('prunable') || 'Prunable registration'
          : null,
        state: 'unavailable',
        changedCount: null,
        staged: 0,
        unstaged: 0,
        untracked: 0,
        conflicts: 0,
        upstream: null,
        ahead: null,
        behind: null,
        aheadOfMain: null,
        commitsPreserved: null,
        lastActivityAt: null,
        lastCommitAt: null,
        lastCommitSubject: null,
        error: null,
      }
    })
    .filter((worktree) => worktree.path)
}

export function parseWorktreeStatus(output: string) {
  const result = {
    changedCount: 0,
    staged: 0,
    unstaged: 0,
    untracked: 0,
    conflicts: 0,
    upstream: null as string | null,
    ahead: null as number | null,
    behind: null as number | null,
  }
  const records = output.split('\0')
  for (let i = 0; i < records.length; i++) {
    const record = records[i]
    if (record.startsWith('# branch.upstream '))
      result.upstream = record.slice(18)
    else if (record.startsWith('# branch.ab ')) {
      const match = record.match(/^# branch.ab \+(\d+) -(\d+)$/)
      if (match) {
        result.ahead = Number(match[1])
        result.behind = Number(match[2])
      }
    } else if (record.startsWith('? ')) {
      result.untracked++
      result.changedCount++
    } else if (/^[12u] /.test(record)) {
      result.changedCount++
      const xy = record.split(' ', 3)[1]
      if (record.startsWith('u ')) result.conflicts++
      else {
        if (xy[0] !== '.') result.staged++
        if (xy[1] !== '.') result.unstaged++
      }
      if (record.startsWith('2 ')) i++ // Original rename path is its own NUL record.
    }
  }
  return result
}

export function classifyWorktree(
  tree: WorktreeInfo,
  now: number,
): WorktreeInfo['state'] {
  if (tree.bare) return 'bare'
  if (tree.changedCount === null) return 'unavailable'
  if (tree.changedCount > 0) return 'changes'
  if ((tree.ahead ?? 0) > 0) return 'unpushed'
  // A clue for review, never a deletion recommendation. No age inference from
  // commit dates: a fresh checkout of an old commit can be actively in use.
  if (
    !tree.main &&
    !tree.current &&
    !tree.locked &&
    tree.aheadOfMain === 0 &&
    tree.lastActivityAt &&
    now - Date.parse(tree.lastActivityAt) >= STALE_DAYS * 86400_000
  ) {
    return 'possibly-stale'
  }
  return 'clean'
}

export async function inspectWorktrees(
  repoPath: string,
): Promise<WorktreesResult> {
  const [output, currentRoot, commonDir] = await Promise.all([
    git(repoPath, ['worktree', 'list', '--porcelain', '-z']),
    git(repoPath, ['rev-parse', '--show-toplevel'])
      .then((value) => realpath(value.trim()))
      .catch(() => realpath(repoPath)),
    git(repoPath, [
      'rev-parse',
      '--path-format=absolute',
      '--git-common-dir',
    ]).then((value) => realpath(value.trim())),
  ])
  const worktrees = parseWorktrees(output)
  const mainHead = worktrees[0]?.head
  let next = 0
  const inspect = async (tree: WorktreeInfo) => {
    if (tree.bare) {
      tree.state = 'bare'
      return
    }
    // A checkout can be merged into any local branch, or still have its own
    // unpushed branch. Removing its folder must keep a branch ref to its HEAD.
    if (tree.head && !/^0+$/.test(tree.head)) {
      tree.commitsPreserved = await git(repoPath, [
        'for-each-ref',
        `--contains=${tree.head}`,
        '--format=%(refname)',
        'refs/heads',
      ])
        .then((refs) => refs.trim().length > 0)
        .catch(() => null)
    } else {
      tree.commitsPreserved = true // An unborn checkout has no commits to lose.
    }
    try {
      await stat(tree.path)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      tree.state = code === 'ENOENT' ? 'missing' : 'unavailable'
      tree.error =
        code === 'ENOENT'
          ? 'Checkout directory is missing. Git still has its registration.'
          : 'Cannot access checkout directory.'
      if (
        tree.state === 'missing' &&
        tree.head &&
        mainHead &&
        !/^0+$/.test(mainHead)
      ) {
        const comparison = await git(repoPath, [
          'rev-list',
          '--count',
          tree.head,
          '--not',
          mainHead,
        ]).catch(() => '')
        tree.aheadOfMain = /^\d+$/.test(comparison.trim())
          ? Number(comparison.trim())
          : null
      }
      return
    }
    try {
      const checkoutCommon = await git(tree.path, [
        'rev-parse',
        '--path-format=absolute',
        '--git-common-dir',
      ])
      if ((await realpath(checkoutCommon.trim())) !== commonDir)
        throw new Error('Checkout no longer belongs to this repository.')
      tree.current = (await realpath(tree.path)) === currentRoot
      // Status failure must not turn into a clean badge; optional metadata may
      // be unavailable for unborn branches or repositories without reflogs.
      const [status, reflog, commit, comparison] = await Promise.all([
        git(tree.path, [
          'status',
          '--porcelain=v2',
          '-z',
          '--branch',
          '--untracked-files=all',
        ]),
        git(tree.path, [
          'reflog',
          'show',
          '-1',
          '--format=%gD',
          '--date=unix',
          'HEAD',
        ]).catch(() => ''),
        git(tree.path, ['log', '-1', '--format=%cI%x00%s', 'HEAD']).catch(
          () => '',
        ),
        mainHead && !/^0+$/.test(mainHead)
          ? git(tree.path, [
              'rev-list',
              '--count',
              `HEAD`,
              '--not',
              mainHead,
            ]).catch(() => '')
          : Promise.resolve(''),
      ])
      Object.assign(tree, parseWorktreeStatus(status))
      const timestamp = reflog.match(/@\{(\d+)\}/)?.[1]
      tree.lastActivityAt = timestamp
        ? new Date(Number(timestamp) * 1000).toISOString()
        : null
      const [date, subject] = commit.trimEnd().split('\0')
      tree.lastCommitAt =
        date && Number.isFinite(Date.parse(date)) ? date : null
      tree.lastCommitSubject = subject ?? null
      tree.aheadOfMain = /^\d+$/.test(comparison.trim())
        ? Number(comparison.trim())
        : null
      tree.state = classifyWorktree(tree, Date.now())
    } catch {
      tree.state = 'unavailable'
      tree.error =
        'Could not read this checkout. It may be inaccessible, busy, or no longer belong to this repository.'
    }
  }
  // Avoid launching a subprocess storm for repositories with many agent checkouts.
  await Promise.all(
    Array.from({ length: Math.min(4, worktrees.length) }, async () => {
      while (next < worktrees.length) await inspect(worktrees[next++])
    }),
  )
  return {
    worktrees,
    checkedAt: new Date().toISOString(),
    staleDays: STALE_DAYS,
  }
}

export async function removeRegisteredWorktree(
  repoPath: string,
  worktreePath: string,
  expectedHead: string | null,
  discardChanges = false,
) {
  // Reinspect at confirmation time; never trust the client's stale status.
  const snapshot = await inspectWorktrees(repoPath)
  const tree = snapshot.worktrees.find((entry) => entry.path === worktreePath)
  if (!tree)
    throw new Error('This worktree is no longer registered. Refresh the list.')
  const blocker = worktreeDeleteBlocker(tree, discardChanges)
  if (blocker) throw new Error(blocker)
  if (tree.head !== expectedHead)
    throw new Error(
      'This worktree changed since confirmation. Refresh the list.',
    )
  try {
    // Force applies only to a checkout whose file discard was explicitly
    // confirmed. Never double-force a lock, delete branches, or prune globally.
    await git(repoPath, [
      'worktree',
      'remove',
      ...(discardChanges ? ['--force'] : []),
      '--',
      tree.path,
    ])
  } catch {
    throw new Error(
      'Git could not delete this worktree. It may have changed or become locked. Refresh and try again.',
    )
  }
  return { removedPath: tree.path }
}
