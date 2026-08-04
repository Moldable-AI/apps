# Remotion NativeUI PRD

## Product intent

Remotion on iPhone is a project inventory and composition-readiness app. It can create projects and safely edit lightweight metadata while leaving code authoring, preview, rendering, and export to the desktop runtime.

## Audited authority

- Desktop: project creation/settings, source editor, composition preview, duration/canvas controls, render/export, and name-confirmed deletion.
- API: `remotion.native.read` projects bounded project metadata; `remotion.projects.update` owns metadata and code changes.
- Storage: workspace project index and `projects/{id}/` metadata/source/public files through app storage.

## Native routes and visual model

- `library`: compact project rows with duration/frame/canvas summary.
- `project`: readiness, metrics, exported components, and native name/description fields.
- No video or frame is shown unless it becomes a verified app asset.

## Actions

- Implemented: create a standard 16:9 project and save project name/description through authoritative project methods.
- Text fields are local drafts until the explicit Save tap, which is confirmation.
- Implemented: project deletion requires an exact typed project name, server-side name verification, and a second host-native destructive confirmation.
- Deferred: composition code editing, advanced duration/canvas changes, render/export, and preview.

## Safe simulator QA

- Render empty library and ready/missing-composition fixtures.
- Verify metric grid, exported-component empty state, long metadata layout, and keyboard avoidance.
- Edit fields only in a disposable fixture; read-only screenshot QA should not tap Save.
- Verify no unverified preview URL or source code is embedded in the native route.

## Honest limitations and shared needs

- Shared need: durable form dirty-state and post-action success feedback.
- Shared need: verified video/thumbnail assets and a native video component before preview.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                    | iPhone NativeUI                                                          | Status / dependency                                                   |
| ------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Information architecture | Project library → player/editor/settings/export  | Project library → create/detail/edit metadata                            | Project management parity; production remains desktop-only            |
| Primary objects          | Projects, composition and exports                | Projects and composition metadata                                        | Render jobs/exports are not projected                                 |
| Detail views             | Live player, settings, source errors and exports | Readiness, dimensions, duration, exports detected                        | Partial; no runtime execution                                         |
| Search/filter/sort       | Recent project list                              | Bounded recent project list                                              | Search needs query/cursor support                                     |
| Create                   | Named project with format/fps settings           | Standard 1920×1080, 30 fps project                                       | Custom preset form is feasible after numeric/catalog input support    |
| Edit                     | Source, metadata and render settings             | Name and description                                                     | Source editing requires safe code editor/write contract               |
| State/archive/delete     | Render/cancel and typed-name delete              | Exact-name field, server verification, and destructive host confirmation | Delete parity complete; render requires desktop runtime job API       |
| Menus/toolbars           | Player, settings, export and Finder tools        | Create/save/navigation                                                   | Platform-only tools omitted                                           |
| Media                    | Live video player and rendered files             | No unverified preview                                                    | Verified thumbnail/video aliases plus native video component required |
| Async/error/empty        | Render progress/cancel/success/composition error | Empty project/export and action feedback                                 | Render lifecycle unavailable until job API exists                     |
| Accessibility            | Player/editor keyboard semantics                 | Native labels, metrics and Dynamic Type                                  | Media accessibility awaits native player contract                     |

## Native implementation checklist

- [x] The entry route loads bounded project and export-state projections.
- [x] Project list, detail, create, and metadata-edit navigation is declared.
- [x] Standard project creation and name/description editing are implemented.
- [x] Destructive confirmation is not applicable because project deletion is not exposed.
- [x] Native icons and the no-unverified-preview policy are explicit.
- [x] Empty project/export, loading-frame, truncation, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, player semantics, and touch-target verification.
- [ ] Live simulator QA of navigation and disposable create/edit flows has not been exercised in this audit.
- [ ] Rendering/cancel, source editing, custom presets, video previews, and typed-name deletion remain deferred on runtime jobs and richer native contracts.
