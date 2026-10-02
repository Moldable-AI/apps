import {
  classifyWorktree,
  inspectWorktrees,
  parseWorktreeStatus,
  parseWorktrees,
  removeRegisteredWorktree,
} from './worktrees'
import { execFile } from 'node:child_process'
import {
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterEach, describe, expect, it } from 'vitest'

const exec = promisify(execFile)
const roots: string[] = []
async function git(cwd: string, ...args: string[]) {
  return (await exec('git', args, { cwd })).stdout
}
async function fixture() {
  const root = await realpath(
    await mkdtemp(path.join(tmpdir(), 'git-worktrees-test-')),
  )
  roots.push(root)
  const main = path.join(root, 'main')
  await git(root, 'init', '--template=', '-b', 'main', main)
  await git(main, 'config', 'user.email', 'test@example.com')
  await git(main, 'config', 'user.name', 'Test')
  await git(main, 'config', 'commit.gpgsign', 'false')
  await writeFile(path.join(main, 'tracked.txt'), 'initial\n')
  await git(main, 'add', '.')
  await git(main, 'commit', '-m', 'Initial')
  const add = async (name: string, ...args: string[]) => {
    const checkout = path.join(root, name)
    await git(main, 'worktree', 'add', ...args, checkout)
    return checkout
  }
  return { root, main, add }
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  )
})

describe('worktree inspection', () => {
  it('reads all checkouts from a linked checkout, counts staged/unstaged/untracked files and preserves index', async () => {
    const { main, add } = await fixture()
    const linked = await add('agent work\nwith newline', '-b', 'agent')
    await writeFile(path.join(linked, 'tracked.txt'), 'changed\n')
    await writeFile(path.join(linked, 'staged.txt'), 'staged\n')
    await git(linked, 'add', 'staged.txt')
    await writeFile(path.join(linked, 'untracked.txt'), 'new\n')
    const index = (
      await git(
        linked,
        'rev-parse',
        '--path-format=absolute',
        '--git-path',
        'index',
      )
    ).trim()
    const before = await readFile(index)
    const result = await inspectWorktrees(linked)
    expect(result.worktrees).toHaveLength(2)
    expect(result.worktrees.find((tree) => tree.main)).toMatchObject({
      branch: 'main',
      current: false,
      state: 'clean',
      changedCount: 0,
    })
    expect(
      result.worktrees.find((tree) => tree.branch === 'agent'),
    ).toMatchObject({
      current: true,
      state: 'changes',
      changedCount: 3,
      staged: 1,
      unstaged: 1,
      untracked: 1,
      ahead: null,
      upstream: null,
      aheadOfMain: 0,
    })
    expect(
      result.worktrees.find((tree) => tree.branch === 'agent')?.lastActivityAt,
    ).not.toBeNull()
    expect(await readFile(index)).toEqual(before)
    expect((await inspectWorktrees(main)).worktrees[0].current).toBe(true)
  })

  it('shows detached, locked and missing checkouts without pruning or hiding them', async () => {
    const { main, add } = await fixture()
    const detached = await add('detached', '--detach')
    const missing = await add('missing', '-b', 'gone')
    await git(main, 'worktree', 'lock', '--reason', 'Agent owns this', detached)
    await rename(missing, `${missing}-moved`)
    const result = await inspectWorktrees(main)
    expect(result.worktrees.find((tree) => tree.detached)).toMatchObject({
      locked: 'Agent owns this',
      state: 'clean',
      branch: null,
    })
    expect(
      result.worktrees.find((tree) => tree.branch === 'gone'),
    ).toMatchObject({ state: 'missing', changedCount: null })
    expect(
      (await git(main, 'worktree', 'list', '--porcelain')).includes(missing),
    ).toBe(true)
  })

  it('does not call an inaccessible/replaced checkout clean', async () => {
    const { main, add } = await fixture()
    const linked = await add('replaced', '-b', 'replaced')
    await rename(path.join(linked, '.git'), path.join(linked, '.old-git'))
    expect(
      (await inspectWorktrees(main)).worktrees.find(
        (tree) => tree.branch === 'replaced',
      ),
    ).toMatchObject({ state: 'unavailable', changedCount: null })
  })

  it('distinguishes unpushed commits and preserves no-upstream uncertainty', async () => {
    const { main, add } = await fixture()
    const linked = await add('agent', '-b', 'agent')
    await git(linked, 'branch', '--set-upstream-to=main', 'agent')
    await writeFile(path.join(linked, 'committed.txt'), 'committed\n')
    await git(linked, 'add', '.')
    await git(linked, 'commit', '-m', 'Agent work')
    expect(
      (await inspectWorktrees(main)).worktrees.find(
        (tree) => tree.branch === 'agent',
      ),
    ).toMatchObject({
      state: 'unpushed',
      ahead: 1,
      behind: 0,
      aheadOfMain: 1,
      upstream: 'main',
      lastCommitSubject: 'Agent work',
    })
    await git(linked, 'branch', '--unset-upstream')
    expect(
      (await inspectWorktrees(main)).worktrees.find(
        (tree) => tree.branch === 'agent',
      ),
    ).toMatchObject({
      state: 'clean',
      ahead: null,
      upstream: null,
      aheadOfMain: 1,
    })
  })

  it('supports an unborn repository and bare repository with linked checkouts', async () => {
    const { root, main } = await fixture()
    const unborn = path.join(root, 'unborn')
    await git(root, 'init', '--template=', unborn)
    expect((await inspectWorktrees(unborn)).worktrees[0]).toMatchObject({
      state: 'clean',
      lastCommitAt: null,
    })
    const bare = path.join(root, 'bare.git')
    await git(root, 'clone', '--bare', main, bare)
    await git(bare, 'worktree', 'add', path.join(root, 'bare-linked'))
    const result = await inspectWorktrees(bare)
    expect(result.worktrees[0].state).toBe('bare')
    expect(result.worktrees[1].state).toBe('clean')
  })
})

describe('worktree parsers and stale hints', () => {
  it('parses NUL paths and lock/prune reasons without C-quoting assumptions', () => {
    expect(
      parseWorktrees(
        'worktree /repo\0HEAD abc\0branch refs/heads/main\0\0worktree /agent\nname\0HEAD def\0detached\0locked reason with spaces\0prunable missing\0\0',
      )[1],
    ).toMatchObject({
      path: '/agent\nname',
      main: false,
      detached: true,
      locked: 'reason with spaces',
      prunable: 'missing',
    })
  })
  it('does not count rename source paths as files and includes conflicts', () => {
    expect(
      parseWorktreeStatus(
        '2 R. other fields new\0? old filename\0u UU conflict fields\0? new\0',
      ),
    ).toMatchObject({
      changedCount: 3,
      staged: 1,
      unstaged: 0,
      untracked: 1,
      conflicts: 1,
    })
  })
  const now = Date.parse('2026-09-23T12:00:00Z')
  const base = {
    ...parseWorktrees(
      'worktree /agent\0HEAD abc\0branch refs/heads/agent\0\0',
    )[0],
    main: false,
    changedCount: 0,
    aheadOfMain: 0,
    lastActivityAt: '2026-09-01T12:00:00Z',
  }
  it('only hints stale for old clean merged checkouts', () => {
    expect(classifyWorktree(base, now)).toBe('possibly-stale')
  })
  it.each([
    { changedCount: 1 },
    { current: true },
    { main: true },
    { locked: 'Agent owns it' },
    { ahead: 1 },
    { aheadOfMain: 1 },
    { aheadOfMain: null },
    { lastActivityAt: null },
    { changedCount: null },
    { lastActivityAt: '2026-09-23T10:00:00Z' },
  ])(
    'does not mark unsafe/unknown/active-looking worktrees stale: %j',
    (overrides) => {
      expect(classifyWorktree({ ...base, ...overrides }, now)).not.toBe(
        'possibly-stale',
      )
    },
  )
})

describe('confirmed worktree cleanup', () => {
  it('removes only the requested clean or missing checkout and keeps its branch', async () => {
    const { main, add } = await fixture()
    const clean = await add('clean', '-b', 'clean')
    const missing = await add('missing', '-b', 'missing')
    const untouched = await add('untouched', '-b', 'untouched')
    await rename(missing, `${missing}-moved`)
    const snapshot = await inspectWorktrees(main)
    for (const target of [clean, missing]) {
      const head = snapshot.worktrees.find((tree) => tree.path === target)!.head
      await removeRegisteredWorktree(main, target, head)
    }
    const remaining = (await inspectWorktrees(main)).worktrees.map(
      (tree) => tree.path,
    )
    expect(remaining).toEqual([main, untouched])
    expect(
      await readFile(path.join(`${missing}-moved`, 'tracked.txt'), 'utf8'),
    ).toBe('initial\n')
    expect(
      (await git(main, 'branch', '--list', 'clean', 'missing')).trim(),
    ).toContain('clean')
    expect((await git(main, 'branch', '--list', 'missing')).trim()).toBe(
      'missing',
    )
  })

  it('rechecks dirtiness, locks and new commits after the list was shown', async () => {
    const { main, add } = await fixture()
    const linked = await add('protected', '-b', 'protected')
    const oldHead = (await inspectWorktrees(main)).worktrees.find(
      (tree) => tree.path === linked,
    )!.head
    await writeFile(path.join(linked, 'untracked.txt'), 'keep me\n')
    await expect(
      removeRegisteredWorktree(main, linked, oldHead),
    ).rejects.toThrow('uncommitted changes')
    expect(await readFile(path.join(linked, 'untracked.txt'), 'utf8')).toBe(
      'keep me\n',
    )
    await git(linked, 'add', '.')
    await git(linked, 'commit', '-m', 'Unique work')
    await expect(
      removeRegisteredWorktree(main, linked, oldHead),
    ).rejects.toThrow('changed since confirmation')
    const newHead = (await inspectWorktrees(main)).worktrees.find(
      (tree) => tree.path === linked,
    )!.head
    await git(main, 'worktree', 'lock', '--reason', 'In use', linked)
    await expect(
      removeRegisteredWorktree(main, linked, newHead, true),
    ).rejects.toThrow('Unlock')
    expect(
      (await inspectWorktrees(main)).worktrees.some(
        (tree) => tree.path === linked,
      ),
    ).toBe(true)
  })

  it('refuses main, current, unregistered and unavailable checkout targets', async () => {
    const { root, main, add } = await fixture()
    const linked = await add('current', '-b', 'current')
    const head = (await inspectWorktrees(main)).worktrees[0].head
    await expect(
      removeRegisteredWorktree(main, main, head, true),
    ).rejects.toThrow('main checkout')
    await expect(
      removeRegisteredWorktree(linked, linked, head, true),
    ).rejects.toThrow('selected checkout')
    await expect(removeRegisteredWorktree(main, root, head)).rejects.toThrow(
      'no longer registered',
    )
    await rename(path.join(linked, '.git'), path.join(linked, '.old-git'))
    await expect(
      removeRegisteredWorktree(main, linked, head, true),
    ).rejects.toThrow('unavailable')
    expect(await readFile(path.join(linked, 'tracked.txt'), 'utf8')).toBe(
      'initial\n',
    )
  })

  it('protects missing detached commits until preserved by another local branch', async () => {
    const { main, add } = await fixture()
    const linked = await add('detached-unique', '--detach')
    await writeFile(path.join(linked, 'unique.txt'), 'keep commit\n')
    await git(linked, 'add', '.')
    await git(linked, 'commit', '-m', 'Detached unique commit')
    const head = (await git(linked, 'rev-parse', 'HEAD')).trim()
    await rename(linked, `${linked}-moved`)
    await expect(
      removeRegisteredWorktree(main, linked, head, true),
    ).rejects.toThrow('not preserved on a branch')
    expect(
      (await inspectWorktrees(main)).worktrees.find(
        (tree) => tree.path === linked,
      ),
    ).toMatchObject({ state: 'missing', aheadOfMain: 1, head })
    await git(main, 'branch', 'preserved-work', head)
    await removeRegisteredWorktree(main, linked, head)
    expect((await git(main, 'rev-parse', 'preserved-work')).trim()).toBe(head)
    expect(
      (await inspectWorktrees(main)).worktrees.some(
        (tree) => tree.path === linked,
      ),
    ).toBe(false)
  })

  it('discards staged, unstaged, untracked and ignored files only when confirmed, while keeping unpushed branch commits', async () => {
    const { main, add } = await fixture()
    const linked = await add('dirty-unpushed', '-b', 'dirty-unpushed')
    await writeFile(path.join(linked, 'saved.txt'), 'committed work\n')
    await writeFile(path.join(linked, '.gitignore'), 'cache.tmp\n')
    await git(linked, 'add', '.')
    await git(linked, 'commit', '-m', 'Unpushed work')
    await git(linked, 'branch', '--set-upstream-to=main', 'dirty-unpushed')
    await writeFile(path.join(linked, 'tracked.txt'), 'staged changes\n')
    await git(linked, 'add', 'tracked.txt')
    await writeFile(path.join(linked, 'tracked.txt'), 'unstaged changes\n')
    await writeFile(path.join(linked, 'untracked.txt'), 'untracked changes\n')
    await writeFile(path.join(linked, 'cache.tmp'), 'ignored changes\n')
    const tree = (await inspectWorktrees(main)).worktrees.find(
      (entry) => entry.path === linked,
    )!
    expect(tree).toMatchObject({
      commitsPreserved: true,
      ahead: 1,
      aheadOfMain: 1,
      staged: 1,
      unstaged: 1,
      untracked: 1,
    })
    await expect(
      removeRegisteredWorktree(main, linked, tree.head),
    ).rejects.toThrow('Confirm discarding')
    expect(await readFile(path.join(linked, 'tracked.txt'), 'utf8')).toBe(
      'unstaged changes\n',
    )
    await removeRegisteredWorktree(main, linked, tree.head, true)
    await expect(
      readFile(path.join(linked, 'tracked.txt')),
    ).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(
      readFile(path.join(linked, 'untracked.txt')),
    ).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(
      readFile(path.join(linked, 'cache.tmp')),
    ).rejects.toMatchObject({ code: 'ENOENT' })
    expect((await git(main, 'rev-parse', 'dirty-unpushed')).trim()).toBe(
      tree.head,
    )
    expect(await git(main, 'show', 'dirty-unpushed:saved.txt')).toBe(
      'committed work\n',
    )
  })
})
