import { addRepo, removeRepo } from '../lib/git/server'
import { app } from './app'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { expect, it } from 'vitest'

const exec = promisify(execFile)

it('validates cleanup requests and restricts deletion to known repositories in the requesting workspace', async () => {
  const root = await realpath(
    await mkdtemp(path.join(tmpdir(), 'git-flow-cleanup-api-')),
  )
  const previousHome = process.env.MOLDABLE_HOME
  const previousId = process.env.MOLDABLE_APP_ID
  process.env.MOLDABLE_HOME = path.join(root, 'home')
  process.env.MOLDABLE_APP_ID = 'git-flow'
  const repo = path.join(root, 'repo')
  const linked = path.join(root, 'linked')
  const git = async (cwd: string, ...args: string[]) =>
    (await exec('git', args, { cwd })).stdout
  const post = (workspace: string, body: unknown) =>
    app.request('/api/worktrees/remove', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-moldable-workspace': workspace,
      },
      body: JSON.stringify(body),
    })
  try {
    await git(root, 'init', '--template=', '-b', 'main', repo)
    await writeFile(path.join(repo, 'tracked.txt'), 'initial\n')
    await git(repo, 'add', '.')
    await git(
      repo,
      '-c',
      'user.name=QA',
      '-c',
      'user.email=qa@example.com',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-m',
      'Initial',
    )
    await git(repo, 'worktree', 'add', '-b', 'linked', linked)
    const expectedHead = (await git(repo, 'rev-parse', 'HEAD')).trim()
    const body = { repoPath: repo, worktreePath: linked, expectedHead }
    expect((await post('cleanup-qa', {})).status).toBe(400)
    expect((await post('cleanup-qa', body)).status).toBe(409)
    await addRepo(repo, 'cleanup-qa')
    expect((await post('other-workspace', body)).status).toBe(409)
    expect(await readFile(path.join(linked, 'tracked.txt'), 'utf8')).toBe(
      'initial\n',
    )
    await addRepo(linked, 'cleanup-qa')
    const protectedResponse = await post('cleanup-qa', body)
    expect(protectedResponse.status).toBe(409)
    expect(await protectedResponse.json()).toMatchObject({
      error: expect.stringContaining('tracked as a repository'),
    })
    await removeRepo(linked, 'cleanup-qa')
    await writeFile(
      path.join(linked, 'untracked.txt'),
      'discard only with confirmation\n',
    )
    const unconfirmed = await post('cleanup-qa', body)
    expect(unconfirmed.status).toBe(409)
    expect(await unconfirmed.json()).toMatchObject({
      error: expect.stringContaining('Confirm discarding'),
    })
    expect(
      (await post('cleanup-qa', { ...body, discardChanges: 'true' })).status,
    ).toBe(400)
    const response = await post('cleanup-qa', {
      ...body,
      discardChanges: true,
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ removedPath: linked })
    expect(
      (await git(repo, 'worktree', 'list', '--porcelain')).includes(linked),
    ).toBe(false)
    expect((await git(repo, 'branch', '--list', 'linked')).trim()).toBe(
      'linked',
    )
  } finally {
    if (previousHome === undefined) delete process.env.MOLDABLE_HOME
    else process.env.MOLDABLE_HOME = previousHome
    if (previousId === undefined) delete process.env.MOLDABLE_APP_ID
    else process.env.MOLDABLE_APP_ID = previousId
    await rm(root, { recursive: true, force: true })
  }
})
