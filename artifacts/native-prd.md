# Artifacts NativeUI PRD

## Product intent

Artifacts on iPhone is a compact review and publishing app for the same workspace-owned pages and decks shown by the desktop React editor. It must never execute artifact HTML, CSS, JavaScript, games, or 3D scenes in NativeUI.

## Audited authority

- Desktop: library grid, page/deck editors, presentation mode, templates, assets, version history, publish/unpublish, and confirmed deletion.
- API: `artifacts.native.read` is the bounded native projection; the existing artifact methods remain the only mutation authority.
- Storage: workspace data lives under `artifacts/{id}.json`, with `assets/`, `versions/`, `publish/`, and `runtime-state/` beside it through `@moldable-ai/storage`.

## Native routes and visual model

- `library`: compact recent-work list with type and publish status.
- `artifact`: title, semantic metadata, bounded readable sections, speaker notes, truncation disclosure, and conditional publishing controls.
- Use native typography and lists. Do not reproduce the desktop canvas or imply visual fidelity for semantic excerpts.

## Actions

- Implemented: create a blank page/deck, edit title/subtitle, publish/unpublish, and confirmed delete through the existing authoritative artifact methods.
- The explicit publish/unpublish tap is the current NativeUI confirmation for an important action. Pending UI must disable duplicate taps.
- Deferred: rich canvas/content edits, template/style changes, asset generation, version history/revert, slide reordering, and presentation control.

## Safe simulator QA

- Open library and one page/deck fixture; verify no duplicate shell title, clipped row metadata, or local path.
- Verify long content is truncated with the disclosure note and speaker notes remain readable.
- Verify exactly one of Publish or Unpublish is present from fixture state, but do not tap it in read-only screenshot automation.
- Verify slow or absent imagery cannot block structural first paint.

## Honest limitations and shared needs

- NativeUI has no sandboxed artifact runtime or verified visual preview projection.
- Confirmed deletion uses the shared destructive-action sheet; version revert still needs a bounded history route before exposure.
- Shared need: action success/error feedback beyond replacing the route snapshot would make publish state clearer.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                     | iPhone NativeUI                                              | Status / dependency                                                     |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Information architecture | Library → page/deck editor → preview/present      | Library → semantic detail/create/edit                        | Partial; sandboxed visual runtime remains desktop-only                  |
| Primary objects          | Pages and decks                                   | Same authoritative pages and decks                           | Parity                                                                  |
| Detail views             | Visual canvas, outline, notes, metadata           | Bounded semantic sections, notes, metadata                   | Partial by design; no arbitrary HTML execution                          |
| Search/filter/sort       | Recent library and template filtering             | Recent bounded library                                       | Template search needs a bounded template catalog with verified previews |
| Create                   | Blank or template page/deck                       | Blank page or deck                                           | Template creation deferred on that catalog dependency                   |
| Edit                     | Content, style, assets, metadata                  | Title and subtitle                                           | Rich authoring needs structured artifact APIs and native controls       |
| State/archive/delete     | Publish, unpublish, delete, revert                | Publish, unpublish, confirmed delete                         | Version revert needs a bounded history projection                       |
| Menus/toolbars           | Preview, device, history, asset and publish tools | Task-specific buttons                                        | Desktop-only tools omitted when their workflow is unavailable           |
| Media                    | Executed visual preview and asset library         | Stable semantic placeholders                                 | Verified artifact preview/asset aliases required                        |
| Async/error/empty        | Loading, generation, publish and empty states     | Structural first frame, empty/truncation and action feedback | Covered for available routes/actions                                    |
| Accessibility            | Browser semantics and keyboard controls           | Native labeled controls, headings and Dynamic Type           | Native baseline; visual canvas equivalence is not claimed               |

## Native implementation checklist

- [x] The library entry route uses bounded authoritative artifact projections.
- [x] Library, artifact detail, create, and edit navigation is declared.
- [x] Blank creation, metadata editing, publish, and unpublish actions are implemented.
- [x] Artifact deletion is destructive and package-confirmed before dispatch.
- [x] Native icons and semantic placeholders avoid executing or embedding unverified artifact media.
- [x] Empty, truncation, loading-frame, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, contrast, and focus-order verification.
- [ ] Live simulator QA of create/edit/publish/delete and reconnect has not been exercised in this audit.
- [ ] Rich canvas authoring, templates, assets, history/revert, and presentation remain deferred on structured APIs and native controls.
