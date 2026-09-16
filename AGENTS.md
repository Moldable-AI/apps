# Moldable Apps Development Guidelines

## Git Workflow

- Work directly on `main` and push only to `main` in every `~/moldable-*`
  repository unless the user explicitly requests otherwise.
- Do not create, switch to, or use feature branches or branch-backed worktrees
  by default. Task isolation, reviews, and concurrent work do not imply permission
  to use a branch.
- If a checkout is on another branch, inspect its status and preserve all
  uncommitted work and branch history before returning to `main`. Never reset,
  discard, or overwrite work to enforce this rule.
- Only when the user explicitly requests a feature branch, use their requested
  name or the `rob/` prefix when they do not specify one.

## App work and releases

This is the released app collection. Make app source changes in
`~/.moldable/shared/apps/` and copy them here as part of the release workflow.
Moldable owns app lifecycle; do not start app servers manually. Use the shared
theme and workspace providers, semantic colors, and the required health route.
Today contributions replace retired widget views and stay quiet by default.

For app structure, manifest fields, UI integration, or a requested release,
read [app development and releases](docs/agent-app-development.md). Release
content must be committed before generating a manifest against its commit;
use the existing release script. Publish only when requested.
