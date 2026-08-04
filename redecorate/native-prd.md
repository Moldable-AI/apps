# Redecorate NativeUI product contract

## Purpose and desktop truth

Redecorate on iPhone is a mobile collection, review, and prompt-generation surface paired with the Mac app. Desktop still owns photo/reference import, detailed style controls, iteration management, and bulk organization. NativeUI observes authoritative job/design state and supports prompt-only generation, existing-design remix, and low-risk curation.

The active workspace app-data directory owns the design store, `folders.json`, custom styles/style assets, and asset-addressed source/generated images under `assets/<design-id>/`. NativeUI uses `redecorate.native.read` and `redecorate.native.mutate`; generation state remains owned by the app/server on the paired Mac.

## Routes and visual model

| Route              | Mobile purpose                                                          | Primary presentation                                                                            |
| ------------------ | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `home`             | Enter the same All/Favorites/folder directory used by desktop           | one short divided collections list with Generate and New Space header actions                   |
| `collection`       | Browse favorites, recent work, or one folder                            | bounded `MediaTile` grid with stable placeholders                                               |
| `design`           | Review current result, status, prompt, failure/progress, and iterations | intentional hero, state tags, one state-bound toolbar, prompt card, view-only iteration gallery |
| `create` / `remix` | Start relay-safe prompt work                                            | focused validated text forms; no file path crosses the contract                                 |

The route renders immediately from metadata. Verified image bytes hydrate independently; a pending or missing image never turns the whole surface into a failure.

## Interaction contract

- Implemented: prompt-only generation, existing-design remix, favorite with inline receipt, create/rename/delete spaces, move/archive/delete designs, retry a failed render, and cancel a pending render with confirmation where destructive.
- Photo/reference import, design-title editing, cover/iteration selection, compare, and per-iteration deletion remain desktop-only for the concrete dependencies below. Versions are view-only this pass.

## Desktop → iPhone parity matrix

| Area                        | Desktop truth                                                              | iPhone implementation / disposition                                                                                                                                                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                          | Spaces/folders, all/favorites collections, design workspace, style library | Home mirrors the desktop collection directory as one native divided list; focused create/remix/move routes keep secondary jobs off entry. The PM-requested recent grid is intentionally not shipped because the owner directive makes the actual desktop structure authoritative. |
| Primary objects and details | Design threads, versions, folders, prompts, styles                         | Design/folder/thread status and bounded version gallery implemented; version editing/selection deferred.                                                                                                                                                                          |
| Search / filter / sort      | All/favorites/folder filters, style search/filter, ordered folders         | All/favorites/folder filters implemented; style search belongs to deferred generation, and mobile reorder is deferred.                                                                                                                                                            |
| Create                      | Import photo, create space, generate/remix                                 | Space and prompt-only design creation implemented; verified photo/reference import remains desktop-only.                                                                                                                                                                          |
| Edit / state                | Rename, favorite, move, archive, retry/cancel, aspect/style edits          | Favorite, move, archive, retry, cancel, folder rename, and prompt remix implemented; title/style/aspect controls deferred.                                                                                                                                                        |
| Archive / delete            | Archive design; delete design/folder/version                               | Archive plus host-confirmed design/folder delete implemented; per-version deletion deferred until explicit version selection exists.                                                                                                                                              |
| Menus / toolbars            | Workspace generation/edit/background/compare menus                         | One state-valid design toolbar exposes retry/cancel/favorite/remix plus Move, Archive, and named destructive Delete overflow. Collection tiles expose favorite/move/archive menus.                                                                                                |
| Media                       | Photo import, current render, originals/versions, compare                  | Existing verified assets and placeholders implemented; import/compare require verified upload and multi-image interaction contracts.                                                                                                                                              |
| Async / error / empty       | Generation progress, retry/cancel, failures, empty galleries               | Rendering/failure/empty states plus retry/cancel implemented; durable reconnectable start-job semantics still needed for new generation/remix.                                                                                                                                    |
| Accessibility               | Desktop image grid, menus, keyboard/pointer                                | Native labels/actions, Dynamic Type/reflow expectation, textual job state, image descriptions, and no color-only meaning.                                                                                                                                                         |

## Asset policy

Only verified app-relative image references are projected. `MediaTile` is used for galleries and iterations, while the selected result is a deliberate hero. Source paths, provider payloads, and base64 never enter the semantic stream. Generating/failed states show structural content and notices even when no finished asset exists.

## Safe QA

Manual simulator QA is read-only: launch, browse home and collections, inspect ready/generating/failed/missing-image detail states, open iterations, verify placeholders, back navigation, dynamic type, and bounded grids. Do not favorite personal designs during smoke QA. Mutation tests use temporary `MOLDABLE_APP_DATA_DIR`, create fixture metadata/assets, toggle favorite, verify the bounded receipt and refreshed projection, then delete the temporary directory.

## Deferred/shared needs

- Verified photo/reference picker and upload contract.
- Explicit version/cover selection, compare, and bounded per-version destructive controls.
- Design-title and style/aspect editing contracts that do not implicitly start ambiguous work.
- Bindable, catalog-validated icon token for API-driven state icons.

## Native implementation checklist

- [x] The entry route loads bounded design, folder, iteration, and job-state projections.
- [x] Home, collections, design detail, prompt generation, remix, move, and folder navigation is declared.
- [x] Prompt generation/remix, favorite with receipt, folder create/rename, move, archive, retry, and cancel actions are implemented.
- [x] Folder and design deletion are destructive and package-confirmed.
- [x] Design media uses verified asset aliases with stable generating/failed/missing placeholders.
- [x] Empty, generating, failed, missing-image, loading-frame, truncation, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, media descriptions, and touch-target verification.
- [ ] Live simulator QA of navigation, hydration, reconnect, and disposable mutation flows has not been exercised in this audit.
- [ ] Photo/reference import, version selection (versions remain view-only), compare, title/style edits, and API-driven icons remain deferred on explicit contracts.
