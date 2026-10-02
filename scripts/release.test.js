import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const sourceScripts = dirname(fileURLToPath(import.meta.url))
const fixtures = []

afterEach(() => {
  for (const fixture of fixtures.splice(0)) {
    rmSync(fixture, { recursive: true, force: true })
  }
})

function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

function writeApp(root, appId, version, source = 'export {}\n') {
  const appDir = join(root, appId)
  mkdirSync(join(appDir, 'src'), { recursive: true })
  writeJson(join(appDir, 'moldable.json'), {
    name: appId,
    version,
    runtime: 'vite_hono',
    visibility: 'public',
    category: 'productivity',
  })
  writeJson(join(appDir, 'package.json'), {
    name: appId,
    scripts: { dev: 'vite' },
  })
  writeFileSync(join(appDir, 'src', 'app.ts'), source)
}

test('release commits app content before its manifest and backfills the local baseline', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'release-test-'))
  fixtures.push(fixture)
  const repo = join(fixture, 'repo')
  const localApps = join(fixture, 'local-apps')
  const scripts = join(repo, 'scripts')
  const bin = join(fixture, 'bin')
  mkdirSync(scripts, { recursive: true })
  mkdirSync(localApps)
  mkdirSync(bin)

  for (const name of [
    'generate-manifest.js',
    'release.js',
    'release-metadata.js',
  ]) {
    copyFileSync(join(sourceScripts, name), join(scripts, name))
  }
  writeJson(join(repo, 'package.json'), { type: 'module' })
  const fakePnpm = join(bin, 'pnpm')
  writeFileSync(
    fakePnpm,
    `#!/bin/sh
if [ "$1" = "generate-manifest" ]; then
  if [ -n "$MOLDABLE_RELEASE_TEST_FAIL_ONCE" ] && [ ! -e "$MOLDABLE_RELEASE_TEST_FAIL_ONCE" ]; then
    touch "$MOLDABLE_RELEASE_TEST_FAIL_ONCE"
    exit 1
  fi
  exec node scripts/generate-manifest.js
fi
exit 0
`,
  )
  chmodSync(fakePnpm, 0o755)

  writeApp(repo, 'notes', '1.0.0')
  writeApp(repo, 'tasks', '2.0.0')
  writeApp(localApps, 'notes', '0.9.0', 'export const local = true\n')
  writeApp(localApps, 'tasks', '1.0.0')
  execFileSync('git', ['init'], { cwd: repo, stdio: 'ignore' })
  execFileSync('git', ['config', 'user.email', 'test@example.com'], {
    cwd: repo,
  })
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: repo })
  execFileSync('git', ['add', '.'], { cwd: repo })
  execFileSync('git', ['commit', '-m', 'initial'], {
    cwd: repo,
    stdio: 'ignore',
  })

  writeApp(repo, 'notes', '1.0.1', 'export const released = true\n')
  const failOnce = join(fixture, 'fail-once')
  const releaseOptions = {
    cwd: repo,
    env: {
      ...process.env,
      MOLDABLE_RELEASE_TEST_FAIL_ONCE: failOnce,
      MOLDABLE_APPS_SOURCE_DIR: localApps,
      PATH: `${bin}:${process.env.PATH}`,
    },
    stdio: 'ignore',
  }
  assert.throws(() =>
    execFileSync(
      'node',
      [join(scripts, 'release.js'), '--skip-copy', '--stamp-all-local'],
      releaseOptions,
    ),
  )
  execFileSync(
    'node',
    [join(scripts, 'release.js'), '--resume', '--stamp-all-local'],
    releaseOptions,
  )

  const commits = execFileSync('git', ['log', '--format=%H', '-3'], {
    cwd: repo,
    encoding: 'utf-8',
  })
    .trim()
    .split('\n')
  assert.equal(commits.length, 3)
  const appContentCommit = commits[1]
  const registry = JSON.parse(
    readFileSync(join(repo, 'manifest.json'), 'utf-8'),
  )
  assert.equal(registry.apps[0].commit, appContentCommit)

  const localManifest = JSON.parse(
    readFileSync(join(localApps, 'notes', 'moldable.json'), 'utf-8'),
  )
  assert.equal(localManifest.version, '1.0.1')
  assert.equal(localManifest.modified, false)
  assert.equal(localManifest.upstream.installedVersion, '1.0.1')
  assert.equal(localManifest.upstream.installedCommit, appContentCommit)
  assert.equal(
    typeof localManifest.upstream.fileHashes['moldable.json'],
    'string',
  )

  const unchangedLocalManifest = JSON.parse(
    readFileSync(join(localApps, 'tasks', 'moldable.json'), 'utf-8'),
  )
  assert.equal(unchangedLocalManifest.version, '2.0.0')
  assert.equal(unchangedLocalManifest.upstream.installedVersion, '2.0.0')
  assert.equal(
    unchangedLocalManifest.upstream.installedCommit,
    appContentCommit,
  )
})

test('default release copies only updates, preserves unchanged registry commits, and reruns as a no-op', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'release-default-test-'))
  fixtures.push(fixture)
  const repo = join(fixture, 'repo')
  const localApps = join(fixture, 'local-apps')
  const scripts = join(repo, 'scripts')
  const bin = join(fixture, 'bin')
  mkdirSync(scripts, { recursive: true })
  mkdirSync(localApps)
  mkdirSync(bin)
  for (const name of [
    'generate-manifest.js',
    'release.js',
    'release-metadata.js',
    'copy-apps.js',
  ]) {
    copyFileSync(join(sourceScripts, name), join(scripts, name))
  }
  writeJson(join(repo, 'package.json'), { type: 'module' })
  const commandLog = join(fixture, 'commands')
  writeFileSync(
    join(bin, 'pnpm'),
    `#!/bin/sh
printf '%s\n' "$*" >> "${commandLog}"
if [ "$1" = "generate-manifest" ]; then exec node scripts/generate-manifest.js; fi
exit 0
`,
  )
  chmodSync(join(bin, 'pnpm'), 0o755)
  for (const root of [repo, localApps]) {
    writeApp(root, 'notes', '1.0.0')
    writeApp(root, 'tasks', '1.0.0')
  }
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: repo,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  git('init')
  git('config', 'user.email', 'test@example.com')
  git('config', 'user.name', 'Test')
  git('add', '.')
  git('commit', '-m', 'initial')
  execFileSync('node', [join(scripts, 'generate-manifest.js')], {
    cwd: repo,
    stdio: 'ignore',
  })
  git('add', 'manifest.json')
  git('commit', '-m', 'registry')
  const oldTasks = JSON.parse(
    readFileSync(join(repo, 'manifest.json')),
  ).apps.find((app) => app.id === 'tasks')
  writeFileSync(
    join(localApps, 'notes', 'src', 'app.ts'),
    'export const updated = true\n',
  )
  const options = {
    cwd: repo,
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      MOLDABLE_APPS_SOURCE_DIR: localApps,
      MOLDABLE_APPS_TARGET_DIR: repo,
      MOLDABLE_APPS_SKIP_FORMAT: '1',
    },
    stdio: 'pipe',
  }
  execFileSync('node', [join(scripts, 'release.js')], options)
  const manifest = JSON.parse(readFileSync(join(repo, 'manifest.json')))
  assert.equal(manifest.apps.find((app) => app.id === 'notes').version, '1.0.1')
  assert.deepEqual(
    manifest.apps.find((app) => app.id === 'tasks'),
    oldTasks,
  )
  assert.match(
    readFileSync(commandLog, 'utf8'),
    /check-types --public-only notes/,
  )
  assert.doesNotMatch(
    readFileSync(commandLog, 'utf8'),
    /check-types[^\n]*tasks/,
  )
  const installCommands = readFileSync(commandLog, 'utf8')
  assert.match(
    installCommands,
    /--dir .*notes install --no-frozen-lockfile --config.enable-global-virtual-store=false --ignore-workspace/,
  )
  assert.doesNotMatch(installCommands, /--dir .*tasks install/)
  assert.ok(
    installCommands.indexOf(' install ') <
      installCommands.indexOf('check-types'),
  )
  const head = git('rev-parse', 'HEAD')
  const commands = readFileSync(commandLog, 'utf8')
  execFileSync('node', [join(scripts, 'release.js')], options)
  assert.equal(git('rev-parse', 'HEAD'), head)
  assert.equal(readFileSync(commandLog, 'utf8'), commands)
})
