# Microscope NativeUI PRD

## Product intent

Microscope on iPhone is a science-world browser and generated-exploration monitor. It preserves the educational text and verified 2D layer while leaving interactive 3D controls to the desktop scene.

## Audited authority

- Desktop: category/search library, generation prompt/settings, 2D/3D scene, camera/lighting/model providers, regenerate/retry/cancel, and detailed science panels.
- API: route-specific `microscope.ui.read` projections and bounded `microscope.list`; queue methods own generation transitions.
- Storage: `microscope-explorations.json`, `microscope-settings.json`, `assets/{explorationId}/`, and `ui-intent.json` per workspace.

## Native routes and visual model

- `worlds`: one clean divided list of science worlds, with Generate and Search in the header.
- `category`: bounded entries plus prompt ideas.
- `entry`: verified 2D hero when available, semantic description/facts/observations/details, and one state-bound action toolbar.
- `jobs`: at most 12 generated items and verified assets.

## Actions

- Implemented: search, start a prompt with quality/provider settings, cancel active work, regenerate an entry, retry background removal, retry a failed 3D model, move a generated entry, and confirmed deletion.
- Important retries require explicit taps; pending source controls prevent duplicate jobs.
- Deferred: materialize built-in entries directly and manipulate 3D view state. Curated library entries remain immutable by design.

## Safe simulator QA

- Render worlds, empty/populated category, built-in entry, generated ready/working/failed entry, and jobs fixtures.
- Verify real workspace route payloads stay far below 128 KB and at most 12 assets.
- Verify only state-valid controls appear; do not invoke generation in read-only automation.
- Verify missing images use stable placeholders and do not block text.

## Honest limitations and shared needs

- NativeUI has no 3D model viewer, camera, lighting, or provider-comparison control.
- Shared need: durable async operation progress/replay beyond route polling.
- Prompt and settings are validated by the NativeUI form and authoritative generation API; richer cost disclosure remains a product follow-up.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                              | iPhone NativeUI                                                                                      | Status / dependency                                                           |
| ------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Information architecture | Worlds/search/recent → specimen → generation/settings      | Worlds/search/jobs → entry/generate                                                                  | Core parity                                                                   |
| Primary objects          | Categories, curated specimens, generated explorations/jobs | Same authoritative objects                                                                           | Parity                                                                        |
| Detail views             | 2D/3D specimen, observations/details and controls          | Verified 2D image, observations/details and generation controls                                      | 3D remains unavailable                                                        |
| Search/filter/sort       | Search, recent and category browse                         | Search, jobs and category browse                                                                     | Core parity; recent-specific route not required because jobs are newest-first |
| Create                   | Prompt suggestions/settings/materialize                    | Prompt plus quality/provider                                                                         | Built-in one-tap materialize not yet projected                                |
| Edit                     | Camera, lighting and model selection                       | Generation settings before create                                                                    | 3D controls require native renderer/catalog components                        |
| State/archive/delete     | Regen/retry/cancel, move category, delete                  | Same for generated entries; curated entries remain immutable                                         | Complete through workspace-scoped move and destructive delete scopes          |
| Menus/toolbars           | Generation, view and world menus                           | Header Generate/Search plus one state-bound entry toolbar with retry, organize, and confirmed delete | 3D-only tools omitted                                                         |
| Media                    | Generated 2D plus interactive 3D                           | Verified 2D MediaTile and stable placeholders                                                        | Native 3D viewer/security contract required                                   |
| Async/error/empty        | Multi-stage image/background/model progress                | Jobs, state-valid cancel/retry, empty/truncation                                                     | Core generation lifecycle covered through refresh/replay                      |
| Accessibility            | Canvas plus textual specimen content                       | Native semantic text, labels, status and Dynamic Type                                                | Interactive 3D accessibility is an unresolved platform dependency             |

## Native implementation checklist

- [x] The entry route loads bounded exploration, job, search, and category projections.
- [x] Browse, exploration detail, generation, job, and category navigation is declared.
- [x] Generate, cancel, retry, and regeneration actions are implemented with state-valid controls.
- [x] Move and target-named destructive delete actions are exposed for generated explorations.
- [x] Generated 2D media remains verified and asset-addressed with stable placeholders.
- [x] Empty, multi-stage generation, failed, truncation, loading-frame, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, generated-media descriptions, and touch-target verification.
- [ ] Live simulator QA of generation lifecycle, hydration, and reconnect has not been exercised in this audit.
- [ ] One-tap materialization and interactive 3D remain deferred on scoped APIs and native 3D/security contracts.
