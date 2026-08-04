# Slides NativeUI PRD

## Product intent

Slides on iPhone is a presentation-reading and publish-request app backed by the same deck records as the desktop studio. It optimizes for scanning an outline, reading one slide and its notes, making small metadata edits, and requesting a publish handoff to the Mac.

## Audited authority

- Desktop: deck library, template/style selection, slide authoring and ordering, assets, speaker notes, full-screen presentation, history, publish, and confirmed deletion.
- API: `slides.native.read` owns bounded library/deck/slide projections; deck and slide RPC methods own mutations.
- Storage: workspace `decks/{id}.json`, plus `assets/`, `versions/`, `publish/`, `runtime-state/`, `ui-intent.json`, and `presentation-state.json`.

## Native routes and visual model

- `library`: one clean divided deck list with slide count/subtitle, publish-state metadata, disclosure, and direct navigation.
- `deck`: Edit and Add Slide header actions, a conditional publish/unpublish toolbar, pending-request status badge, and divided numbered outline.
- `slide`: Edit header action, clean text summary, expandable speaker notes, one compact previous/next row, and destructive delete in toolbar overflow.
- NativeUI intentionally does not render authored HTML/CSS playback.

## Actions

- Implemented: create decks, edit deck metadata and slide title/notes, add/delete slides, delete decks, unpublish, and request publish through existing authoritative methods. Required-title checks protect create/edit forms.
- Publish is intentionally honest: the iPhone action marks `publishPending`; completion happens only when that deck is open in Slides on the Mac. A pending status badge prevents the request from masquerading as a completed publish.
- Deferred: server-owned publishing, generated/static thumbnails, visual HTML/CSS authoring, reorder, template application, image generation, desktop presentation control, and version history/revert.

## Safe simulator QA

- Open library, outline, first/middle/last slides with fixture data.
- Verify slide counts/status are not duplicated and outline rows remain compact.
- Verify notes empty state and previous/next controls at route boundaries.
- Verify conditional Publish/Unpublish presence and the publish-request badge without invoking either in read-only QA.

## Honest limitations and shared needs

- Publish completion depends on the desktop Slides client observing the request while the deck is open on the Mac. Moving staging/upload/result ownership server-side is an owner follow-up, not part of this pass.
- A true mobile presenter needs an explicit presentation-target contract rather than assuming the Mac.
- Deck and slide deletion use the shared destructive-action sheet; revert still needs a bounded version-history route.
- Shared need: a native rich-slide/structured editor before exposing arbitrary HTML edits.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                      | iPhone NativeUI                                                                                     | Status / dependency                                                                   |
| ------------------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Information architecture | Deck library → editor → presenter                  | Deck library → outline → slide/create/edit                                                          | Core parity; presenter remains desktop-only                                           |
| Primary objects          | Decks and ordered slides                           | Same decks and slides                                                                               | Parity                                                                                |
| Detail views             | Rendered slide, notes, assets, history             | Semantic slide summary, notes and position                                                          | Partial; authored HTML/CSS is not executed                                            |
| Search/filter/sort       | Template search/category and recent decks          | Bounded recent deck library                                                                         | Template catalog projection is missing                                                |
| Create                   | Blank/template deck and slides                     | Blank deck and blank slides                                                                         | Template creation deferred on catalog/preview dependency                              |
| Edit                     | Visual content/style/assets plus metadata/notes    | Deck metadata and slide title/notes                                                                 | Rich slide schema/editor required                                                     |
| State/archive/delete     | Publish, delete, move, revert                      | Publish request, unpublish, and specifically confirmed slide/deck delete                            | Publish completion depends on the open Mac client; reorder and revert remain deferred |
| Menus/toolbars           | Add/move/delete, history, assets, present, publish | Edit/Add header actions, publish-state deck toolbar, compact slide navigation, destructive overflow | Unsupported desktop tools are omitted                                                 |
| Media                    | Rendered slides and generated imagery              | Semantic text/notes                                                                                 | Thumbnail generation is explicitly an owner follow-up and was not attempted this pass |
| Async/error/empty        | Loading, generation, publish, empty deck           | Structural skeleton, empty/truncation, action feedback, publish-pending badge                       | Publish completion remains Mac-dependent                                              |
| Accessibility            | Keyboard editor/presenter semantics                | Native labels, headings, buttons and Dynamic Type                                                   | Native baseline; slide visuals need authored accessibility metadata                   |

## Native implementation checklist

- [x] The entry route loads bounded deck and slide projections.
- [x] Deck library/detail/edit and slide detail/edit navigation is declared.
- [x] Deck/slide create and metadata edit plus publish-request/unpublish actions are implemented with title checks and honest Mac-dependent completion text.
- [x] Slide and deck deletion are destructive and package-confirmed.
- [x] Native icons and semantic slide placeholders avoid unverified previews/assets; thumbnail generation is deliberately deferred this pass.
- [x] Empty deck, loading-frame, truncation, publish, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, slide descriptions, and touch-target verification.
- [ ] Live simulator QA of navigation and disposable deck/slide CRUD has not been exercised in this audit.
- [ ] Server-owned publish completion, rich slide authoring, templates, reorder, presenter mode, thumbnails/previews/assets, and history/revert remain deferred on authoritative services, structured APIs, and controls.
