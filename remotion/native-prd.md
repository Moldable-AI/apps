# Remotion NativeUI PRD

## Product intent

Remotion on iPhone is a bounded production companion. It leads with active and recent render outcomes, surfaces failures without implying playback, and keeps project creation, readiness, metadata, validated render settings, and deletion available away from the Mac.

## Audited authority

- Desktop: recent projects lead to a player/editor workspace with composition readiness, canvas/duration settings, rendering, export, and typed-name deletion.
- API: `remotion.native.read` projects bounded projects and persisted render-job state; `remotion.projects.create`, `.update`, and `.delete` remain authoritative writes.
- Verified update contract: width, height, fps, and duration are accepted and persisted with server-side ranges, so the focused Edit route exposes them.
- Verified render contract: the desktop render endpoint persists active/completed/failed jobs, but no durable cancellation RPC exists. NativeUI therefore does not invent Cancel.

## Native routes and visual model

- `library`: Active & Recent Renders first, with progress/status/failure outcomes, followed by the bounded divided project list. New Project is the sole header action.
- `project`: composition readiness and latest render state, an Edit-prominent/Delete-overflow toolbar, render contract, bounded recent render timeline, and exported components.
- `edit`: focused name, description, width, height, fps, and frame-duration draft with required-name validation.
- `create`: draft-first standard-format project creation.
- `delete-project`: exact-name entry before the host-native destructive confirmation.
- No video or thumbnail is shown without a verified asset alias and supported native playback component.

## Actions

- `create-project`: important, creates a standard project, reports success, and refreshes the library.
- `save-project-metadata`: important, validates/persists metadata and render settings, reports success, and refreshes project detail.
- `delete-project`: destructive, verifies the exact typed name server-side, names the project in the interpolated confirmation, reports success, and refreshes the library.
- Render start/cancel, source editing, playback, and Finder reveal stay on Mac.

## Safe simulator QA

- Exercise empty, active, completed, and failed render projections; confirm failed jobs are announced with error tone and bounded detail.
- Verify long project/render names, Dynamic Type, toolbar overflow, timelines, dividers, and keyboard avoidance.
- Create/edit/delete only disposable fixtures; confirm invalid ranges are rejected server-side.
- Verify no unverified preview URL, local file path, or composition source is embedded.

## Honest limitations and shared needs

- A durable render-control API is required before iPhone can start or cancel jobs.
- Verified video/thumbnail aliases and native playback support are required before preview.
- Live VoiceOver, Dynamic Type, and touch-target verification remain simulator/device QA.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                   | iPhone NativeUI                                              | Status / dependency                           |
| ------------------------ | ----------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------- |
| Information architecture | Recent projects → player/editor/settings/export | Render activity → project detail → focused edit              | Production-companion adaptation               |
| Primary objects          | Projects, composition, renders, exports         | Projects, readiness, persisted render outcomes               | Bounded parity                                |
| Detail views             | Player, source, settings, render/export         | Readiness, render state/timeline, settings, exports detected | Playback/source remain desktop-only           |
| Search/filter/sort       | Recent project list                             | Bounded recently updated project list                        | No phone search contract                      |
| Create                   | Named project and defaults                      | Draft-first name/description, standard format                | Shipped                                       |
| Edit                     | Source, metadata, canvas/fps/duration           | Metadata plus validated width/height/fps/duration            | Source remains desktop-only                   |
| State/archive/delete     | Render/cancel and typed-name delete             | Persisted render status and typed-name delete                | Cancel deferred: no durable RPC               |
| Menus/toolbars           | Player/settings/export/Finder controls          | Edit prominent; named Delete in overflow                     | Native toolbar parity                         |
| Media                    | Live player and rendered files                  | No unverified preview                                        | Verified asset aliases/player required        |
| Async/error/empty        | Render progress/cancel/success/failure          | Active progress, recent completion/failure, empty states     | Read-only render lifecycle visibility shipped |
| Accessibility            | Player/editor keyboard semantics                | Native labels, status tones, timelines, metrics              | Live device verification pending              |

## Native implementation checklist

- [x] Entry leads with bounded active/recent renders and visibly surfaces failures.
- [x] Project detail includes readiness, render state, bounded recent renders, and an Edit/Delete ActionToolbar.
- [x] Edit is focused and draft-based, with TextArea plus validated render settings.
- [x] Create, update, and destructive delete have risk, success, refresh, display labels, and specific confirmation semantics.
- [x] Repeated project/component/render records are bounded and templated; navigable rows have dividers and disclosure.
- [x] Titles are normalized to New Project, Project, Edit, and Delete.
- [x] Render cancellation is explicitly deferred because the server exposes no durable cancellation RPC.
- [ ] Live simulator/device accessibility and destructive-flow QA remain to be exercised.
