# Reader NativeUI product brief

## Product promise

Reader on iPhone is a first-class, calm reading surface backed by the same workspace library and reading position as Reader on Mac. The visual bar is Apple Books: a cover-forward shelf, an uncluttered table of contents, viewport-fitted pages, generous typography, obvious reading progress, and controls that recede until needed.

## Desktop to iPhone parity matrix

| Product area             | Mac experience inspected                                                                                            | iPhone NativeUI direction                                                                                                                                                            | Status / exact dependency                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Information architecture | Library, folders, store, book reader, table of contents, search drawer, typography panel, and speed-reader overlay. | Continue-first Library → book overview → standard or speed reading, with focused library search/folder, details, and reading-status routes.                                          | Core reading journey and bounded folder browsing/move are implemented; import, reorder, and store stay Mac-owned.                                                              |
| Objects and details      | Cover cards, title/author/format/progress, chapter list, description and publication metadata.                      | Cover-and-title shelf tiles lead to a richer book identity page, bounded chapter manifest, About, Details, and Reading status.                                                       | Implemented with verified asset paths and stable no-cover fallbacks; shelf metadata and management menus move to focused book routes.                                          |
| Search, filter, sort     | In-book full-text search with bounded results; library navigation by folders; store search.                         | Header search covers recent-first title/author results; in-book search returns bounded passages; folders open bounded grids.                                                         | Library and in-book search plus folder filtering ship; store search and drag reorder remain desktop-only.                                                                      |
| Create/import            | File picker and path-based EPUB/TXT import; store installation.                                                     | Empty state points to Mac import.                                                                                                                                                    | Requires iOS document-picker upload, verified transfer progress, conflict handling, and store download policy.                                                                 |
| Edit and state           | Reading position, paginated/scroll mode, font/theme/size/spacing/margins, speed WPM/chunk/punctuation settings.     | Explicit standard/speed position saves; speed session starts from the authoritative word index.                                                                                      | Position, native typography/theme controls, live WPM/chunk/punctuation settings, and explicit persistence are implemented. Paginated/scroll layout selection remains Mac-only. |
| Archive/delete           | Card-level removal with confirmation; folder membership changes.                                                    | Shelf tiles stay reading-focused; the richer Continue row retains contextual Move/Remove, with Move choosing from at most 16 existing folders or the main library.                   | Book move and confirmed deletion remain implemented without per-shelf-tile menus; folder create/reorder/delete stay desktop-only.                                              |
| Menus/toolbars           | Reader chrome, TOC/search/settings controls, navigation, progress, speed controls.                                  | Read uses TOC/Search header actions, a compact labeled Aa/Speed/Save row, a sheet for appearance, and one Previous/Next row; Book uses Continue plus a Speed/Details/Status toolbar. | Implemented without inline settings or the former six-button reading stack.                                                                                                    |
| Media                    | Local cover art; book text; speed-reader focused words.                                                             | Verified cover handles, selectable bounded text, and local SpeedReader playback.                                                                                                     | Implemented. SpeedReader writes its live cursor/settings into the surface model and Save persists that exact state without per-word relay events.                              |
| Async, error, empty      | Loading states around imports/store/library/chapter queries and explicit failures.                                  | Structural skeletons from the host, bounded empty notices, missing-book/chapter/page errors, no asset-blocked first paint.                                                           | Projection and edge cases covered by tests; import/download progress is not yet applicable.                                                                                    |
| Accessibility            | Desktop buttons/labels and typography controls; keyboard-friendly reader.                                           | Dynamic Type, large tap targets, semantic progress, selectable text, VoiceOver-safe playback, Reduce Motion.                                                                         | Implemented in component semantics and regression tests; live VoiceOver and device touch-target QA remain required.                                                            |

## Routes and visual model

- **Library** — Continue Reading is first: the most recent authoritative saved position appears as one rich cover row that opens `read` directly. A two-column recent-first grid of cover-and-title tiles follows, with no format badges, counts, metadata, or overflow menus. Search and Folders live in header actions; no management form or metric stack competes with reading.
- **Folders / library search / move** — at most 16 existing folders or title/author results, bounded book grids, and a focused destination chooser for moving one book. Import and folder creation/reorder remain on desktop.
- **Book** (`chapters`) — small cover identity, author and progress, one prominent Continue/Start affordance, compact Speed/Details/Status toolbar, and divided directly navigable chapter rows. Search is a header action.
- **Read** — a dedicated `ReaderPage` locally paginates each authoritative server chunk into viewport-height horizontal pages. TOC/Search are header actions; a compact labeled row exposes the Aa appearance sheet, Speed read, and conditional position Save; Previous/Next share one row and remain the only chunk-level navigation.
- **Search** — an explicit two-character-or-longer query, at most 24 passage results, chapter context, approximate chapter position, and direct navigation to the bounded reading page containing the match.
- **Speed read** — resume at an exact word index and animate a bounded 1,200-word segment locally. The focused control owns play/pause, seek, WPM, chunk size, punctuation pauses, and progress; its writable bindings feed exact cursor/settings values to Save. Segment and chapter completion navigate to the next bounded segment with autoplay, while Standard reading opens the page containing the live cursor.
- **Book details** — cover identity, tags, description, author/publisher/length/source metadata.
- **Reading status** — overall progress, current chapter, last-read date, reading mode, length, Resume, and Speed read.

## Mutations and confirmation

- Saving a standard position, appearance, or speed-reading position is `low` risk and must be explicit; each action has a distinct success receipt.
- Moving a book through `reader.native.moveBook` is a reversible `low`-risk organization action and refreshes the authoritative library.
- Removing a book uses `reader.books.delete`, is `destructive`, and must show a host confirmation naming the book and stating that the local library copy and progress are removed. Cancel is the default.
- Import, store installation, folder creation/reorder/deletion, annotations, and reader layout mode remain Mac-owned until NativeUI has file import, secure download progress, and richer editing contracts.

## Shared NativeUI contract needed

`SpeedReader` (Moldable catalog) keeps `text` as its only required input for backward compatibility. Writable `wordIndex`, `wordsPerMinute`, `chunkSize`, and `punctuationPause` bindings expose local state without emitting an action per word. `segmentStartWordIndex`, `autoplay`, `continuationAvailable`, and `completionAction` provide bounded segment/chapter continuation. Legacy literal-only surfaces still use local defaults.

`ReaderPage` (Moldable catalog) accepts bounded text plus font family, font size, line height, horizontal margin, and theme bindings. The renderer owns presentation-only local page state, reflows on viewport or Dynamic Type changes, and retains the nearest paragraph. Appearance inputs use A2UI Basic controls inside `Modal`; Reader persists them only through the explicit low-risk Save action and receipt.

Media row contextual actions also require the host to present `destructive` action confirmation before RPC dispatch. The app must never infer confirmation from labels.

## Safe QA

- Parse every route against the authoritative NativeUI package schema.
- Use only temporary `MOLDABLE_HOME` data seeded by tests. Verify library, chapters, search, read, speed, status, save-position, and delete against disposable books.
- Do not open, advance, save, or delete books in a real workspace during automated QA.
- Verify bounded route payloads, missing books/chapters, empty text, absent covers, very long titles, final chapter/page, and reconnect replay.

## Unsupported for this release

File import, bookstore browsing/install, folder creation/reorder/deletion, paginated/scroll layout editing, annotations/highlights, DRM, and audio books.

## Native implementation checklist

- [x] The entry route leads with the current book and direct resume action, followed only by the bounded library grid.
- [x] Library, folder filter, move, library/in-book search, book, chapter, standard-reading, and speed-reading navigation is declared.
- [x] Read uses TOC/Search header actions, a labeled Aa/Speed/Save row, an appearance sheet, and one compact Previous/Next row.
- [x] Standard position, appearance, and speed-position saves have distinct success messages.
- [x] Existing-folder filtering and reversible book moves are backed by workspace storage and a declared native scope.
- [x] Speed playback uses bounded automatic continuation and saves the live cursor, WPM, chunk size, and punctuation policy.
- [x] Standard reading returns to the bounded page containing the live speed cursor.
- [x] ReaderPage provides viewport-height horizontal pages and the appearance sheet provides persistent native typography, spacing, margin, and theme controls.
- [x] Book deletion is destructive and package-confirmed before dispatch.
- [x] Covers use verified asset aliases or stable placeholders; reading text remains bounded.
- [x] Empty library/text/search, missing book/chapter, loading-frame, truncation, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, reading-order, typography, and touch-target verification.
- [ ] Live simulator QA of reading, search, position persistence, deletion, hydration, and reconnect has not been exercised in this audit.
- [ ] Import/store, folder creation/reorder/deletion, annotations, layout mode, and audio books remain deferred on shared contracts.
