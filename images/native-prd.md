# Images NativeUI PRD

## Product intent

Images on iPhone is an image-thread gallery and generation app. It presents verified workspace assets and lets a person create, recover, remix, or stop work without duplicating the desktop editor.

## Audited authority

- Desktop: gallery, thread/version editor, prompt-based generation and edits, references, aspect ratio, background removal, imports, cancellation, retry, and confirmed deletion.
- API: `images.native.read` returns bounded route data; existing generation methods mutate `image-threads.json` and assets.
- Storage: `image-threads.json`, `assets/{threadId}/`, and `ui-intent.json` in workspace app data.

## Native routes and visual model

- `gallery`: at most eight recent thread tiles with verified asset aliases and stable placeholders.
- `thread`: status, notices, conditional recovery controls, collapsed prompt, and at most eight newest versions.
- `iteration`: one image hero plus a single native action toolbar for remix, aspect-ratio generation, background removal, reference branching, and confirmed deletion.
- Assets stay binary and asset-addressed; no local URL, base64, or filesystem path enters the UI contract.

## Actions

- Implemented: create a generation, inspect an iteration, cancel/retry, change aspect ratio, remix, remove a background, branch from an existing reference, and confirmed thread/iteration deletion.
- Both are `important`; the explicit button tap is confirmation and the renderer supplies pending/duplicate suppression.
- Deferred: new-file reference upload/import, download/share, and prompt clipboard conveniences.

## Safe simulator QA

- Open gallery and thread fixtures for ready/generating/failed states.
- Verify images hydrate after structural first paint and placeholders remain stable while pending.
- Verify no more than eight assets are declared per route.
- Verify Cancel appears only for generating and Retry only for failed; do not invoke them in read-only automation.

## Honest limitations and shared needs

- Full-resolution source images may hydrate asynchronously over relay; the app does not create hidden thumbnail data during reads.
- Shared need: iOS image picker/reference upload with verified asset submission.
- Thread and iteration deletion use the shared destructive-action sheet.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                 | iPhone NativeUI                                                         | Status / dependency                                                    |
| ------------------------ | --------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Information architecture | Gallery → thread → iteration/version tools    | Gallery → thread/create → iteration                                     | Core parity                                                            |
| Primary objects          | Threads, iterations and branches              | Threads and iterations                                                  | Branch ancestry is not yet projected                                   |
| Detail views             | Full image, prompt, version rail and controls | Verified image tile, prompt, metadata and controls                      | Partial; bounded and relay-safe                                        |
| Search/filter/sort       | Recent album ordering                         | Bounded recent gallery                                                  | Search/filter needs cursor/query support in native read API            |
| Create                   | Prompt, aspect, quality, references/import    | Prompt, aspect and quality                                              | Reference/import needs iOS picker plus verified upload contract        |
| Edit                     | Remix, background/key, branching              | Remix, aspect regeneration, background removal, and reference branching | New reference files still need verified picker/upload support          |
| State/archive/delete     | Cancel/retry and tree-aware delete            | Cancel/retry and confirmed thread/iteration delete                      | Descendant impact display needs branch projection                      |
| Menus/toolbars           | Download, copy, fullscreen, delete, remix     | Available generation actions                                            | Export/share sheet and clipboard affordances are renderer dependencies |
| Media                    | Full-resolution gallery/version rail          | Verified asset-addressed MediaTile                                      | Covered; media hydration never blocks structure                        |
| Async/error/empty        | Upload/generation progress, failure, retry    | Generating/failed controls, empty/truncation                            | Core generation states covered                                         |
| Accessibility            | Image alt/title and keyboard controls         | Native labels, placeholder icons and Dynamic Type                       | Generated images still need richer authored descriptions               |

## Native implementation checklist

- [x] The entry route loads a bounded recent gallery and generation-state projections.
- [x] Gallery, thread, generation, and iteration navigation is declared.
- [x] Prompt generation, remix, aspect changes, background removal, reference branching, cancel, and retry actions are implemented.
- [x] Iteration and thread deletion are destructive and package-confirmed.
- [x] Generated media remains asset-addressed with stable native placeholders during hydration.
- [x] Empty, generating, failed, truncation, loading-frame, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, authored image descriptions, and touch-target verification.
- [ ] Live simulator QA of generation, retry/cancel, media hydration, deletion, and reconnect has not been exercised in this audit.
- [ ] New-file reference import and export/share remain deferred on picker and renderer contracts.
