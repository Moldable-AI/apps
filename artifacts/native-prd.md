# Artifacts NativeUI product brief

## Product intent

Artifacts on iPhone is a semantic review and publishing app for workspace pages and decks. It never executes arbitrary artifact HTML, CSS, JavaScript, games, or 3D scenes.

## Routes and visual model

| Route      | Native treatment                                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `library`  | Direct divided recent-artifact rows with type and publish state                                                              |
| `artifact` | Metadata, one Edit/Publish/Unpublish/Delete ActionToolbar, divided Versions destination, bounded readable sections and notes |
| `versions` | Up to 20 server-projected TimelineItems with named Revert actions                                                            |
| `create`   | Blank page/deck form                                                                                                         |
| `edit`     | `/data/draft` title/subtitle form with required-title check                                                                  |

## Desktop → iPhone parity matrix

| Capability                                                                          | iPhone decision                                                                         |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Library and semantic page/deck review                                               | Ships                                                                                   |
| Create and metadata edit                                                            | Ships                                                                                   |
| Publish/unpublish                                                                   | Ships as server-projected visible toolbar pair with display labels                      |
| Version history/revert                                                              | Bounded history and important named Revert ship; revert has no destructive confirmation |
| Delete                                                                              | Permanent delete ships in destructive overflow with title-interpolated confirmation     |
| Visual canvas, rich content/style/template edits, assets, slide order, presentation | Desktop-only                                                                            |

## Actions

All actions declare matching risk, success feedback, and authoritative refresh. Revert uses the existing `artifacts.revert` method and remains undoable because the server snapshots the current artifact first.

## Safe QA

Use disposable artifacts for create/edit/publish/unpublish/revert/delete. Cover no versions, 20-plus versions, page/deck excerpts, long content, speaker notes, and publish-pending visibility.

## Native implementation checklist

- [x] Library rows are direct and divided.
- [x] Detail commands use one ActionToolbar with visible publish-state pairs.
- [x] Edit binds only the projected draft.
- [x] Bounded version TimelineItems and named Revert ship.
- [x] Rich visual/runtime authoring limitations remain explicit.
- [ ] Live VoiceOver, Dynamic Type, action, and reconnect QA remains.
