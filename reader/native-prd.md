# Reader NativeUI product brief

## Product promise

Reader on iPhone is a first-class, calm reading surface backed by the same workspace library and reading position as Reader on Mac. The visual bar is Kindle for iOS: artwork-led library rows, an uncluttered table of contents, generous book typography, obvious reading progress, and controls that recede until needed.

## Desktop to iPhone parity matrix

| Product area             | Mac experience inspected                                                                                            | iPhone NativeUI direction                                                                                                                  | Status / exact dependency                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Information architecture | Library, folders, store, book reader, table of contents, search drawer, typography panel, and speed-reader overlay. | Library → book overview → standard or speed reading, with details and reading-status routes.                                               | Core reading journey implemented. Folder/store/settings branches remain Mac-only.                                                                                              |
| Objects and details      | Cover cards, title/author/format/progress, chapter list, description and publication metadata.                      | Artwork-led rows, a book identity page, bounded chapter manifest, About, Details, and Reading status.                                      | Implemented with verified asset paths and stable no-cover fallbacks.                                                                                                           |
| Search, filter, sort     | In-book full-text search with bounded results; library navigation by folders; store search.                         | Search within a selected book, return bounded passage results, and open the matching reading page. Library stays recent-first and bounded. | In-book search is implemented. Library-wide search, folders, and store search remain deferred.                                                                                 |
| Create/import            | File picker and path-based EPUB/TXT import; store installation.                                                     | Empty state points to Mac import.                                                                                                          | Requires iOS document-picker upload, verified transfer progress, conflict handling, and store download policy.                                                                 |
| Edit and state           | Reading position, paginated/scroll mode, font/theme/size/spacing/margins, speed WPM/chunk/punctuation settings.     | Explicit standard/speed position saves; speed session starts from the authoritative word index.                                            | Position, native typography/theme controls, live WPM/chunk/punctuation settings, and explicit persistence are implemented. Paginated/scroll layout selection remains Mac-only. |
| Archive/delete           | Card-level removal with confirmation; folder membership changes.                                                    | Contextual Remove from library with destructive host confirmation.                                                                         | Book deletion implemented. Folder membership requires a multi-select folder projection and mutation contract.                                                                  |
| Menus/toolbars           | Reader chrome, TOC/search/settings controls, navigation, progress, speed controls.                                  | Content-first reader with explicit TOC, Previous/Next, Save, and Speed/Standard switches.                                                  | Implemented without dense desktop chrome. A compact reader toolbar would improve parity.                                                                                       |
| Media                    | Local cover art; book text; speed-reader focused words.                                                             | Verified cover handles, selectable bounded text, and local SpeedReader playback.                                                           | Implemented. SpeedReader writes its live cursor/settings into the surface model and Save persists that exact state without per-word relay events.                              |
| Async, error, empty      | Loading states around imports/store/library/chapter queries and explicit failures.                                  | Structural skeletons from the host, bounded empty notices, missing-book/chapter/page errors, no asset-blocked first paint.                 | Projection and edge cases covered by tests; import/download progress is not yet applicable.                                                                                    |
| Accessibility            | Desktop buttons/labels and typography controls; keyboard-friendly reader.                                           | Dynamic Type, large tap targets, semantic progress, selectable text, VoiceOver-safe playback, Reduce Motion.                               | Implemented in component semantics and regression tests; live VoiceOver and device touch-target QA remain required.                                                            |

## Routes and visual model

- **Library** — compact cover rows with title, author, format, chapter/progress metadata, and a contextual remove action. The row opens the book overview. Empty and truncated libraries stay explicit.
- **Book** (`chapters`) — small cover identity, author and progress, a single Continue/Start affordance, table of contents, in-book search, About, Book details, and Reading status.
- **Read** — a dedicated `ReaderPage` renders the book/chapter identity, progress, one bounded page of selectable clean text, and persisted font, size, line spacing, margins, and theme controls. Previous/next, position save, table of contents, search, and Speed read remain outside the page body.
- **Search** — an explicit two-character-or-longer query, at most 24 passage results, chapter context, approximate chapter position, and direct navigation to the bounded reading page containing the match.
- **Speed read** — resume at an exact word index and animate a bounded 1,200-word segment locally. The focused control owns play/pause, seek, WPM, chunk size, punctuation pauses, and progress; its writable bindings feed exact cursor/settings values to Save. Segment and chapter completion navigate to the next bounded segment with autoplay, while Standard reading opens the page containing the live cursor.
- **Book details** — cover identity, tags, description, author/publisher/length/source metadata.
- **Reading status** — overall progress, current chapter, last-read date, reading mode, length, Resume, and Speed read.

## Mutations and confirmation

- Saving a standard or speed-reading position is `low` risk and must be explicit; simply viewing or stepping through a projected page must not change the authoritative cursor.
- Removing a book uses `reader.books.delete`, is `destructive`, and must show a host confirmation naming the book and stating that the local library copy and progress are removed. Cancel is the default.
- Import, store installation, folders, annotations, and reader layout mode remain Mac-owned until NativeUI has file import, secure download progress, and richer editing contracts.

## Shared NativeUI contract needed

`SpeedReader` (Moldable catalog) keeps `text` as its only required input for backward compatibility. Writable `wordIndex`, `wordsPerMinute`, `chunkSize`, and `punctuationPause` bindings expose local state without emitting an action per word. `segmentStartWordIndex`, `autoplay`, `continuationAvailable`, and `completionAction` provide bounded segment/chapter continuation. Legacy literal-only surfaces still use local defaults.

`ReaderPage` (Moldable catalog) owns reading typography rather than modeling it as generic form controls. It accepts bounded text plus writable font family, font size, line height, horizontal margin, and theme bindings. Reader persists those settings only through an explicit low-risk action.

Media row contextual actions also require the host to present `destructive` action confirmation before RPC dispatch. The app must never infer confirmation from labels.

## Safe QA

- Parse every route against the authoritative NativeUI package schema.
- Use only temporary `MOLDABLE_HOME` data seeded by tests. Verify library, chapters, search, read, speed, status, save-position, and delete against disposable books.
- Do not open, advance, save, or delete books in a real workspace during automated QA.
- Verify bounded route payloads, missing books/chapters, empty text, absent covers, very long titles, final chapter/page, and reconnect replay.

## Unsupported for this release

File import, bookstore browsing/install, library-wide search, folder management, paginated/scroll layout editing, annotations/highlights, DRM, and audio books.

## Native implementation checklist

- [x] The entry route loads a bounded library plus chapter, page, search, and speed-reading projections.
- [x] Library, book, chapter, search-result, standard-reading, and speed-reading navigation is declared.
- [x] Standard and speed-reading position saves are implemented as low-risk actions.
- [x] Speed playback uses bounded automatic continuation and saves the live cursor, WPM, chunk size, and punctuation policy.
- [x] Standard reading returns to the bounded page containing the live speed cursor.
- [x] ReaderPage provides persistent native typography, spacing, margin, and theme controls.
- [x] Book deletion is destructive and package-confirmed before dispatch.
- [x] Covers use verified asset aliases or stable placeholders; reading text remains bounded.
- [x] Empty library/text/search, missing book/chapter, loading-frame, truncation, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, reading-order, typography, and touch-target verification.
- [ ] Live simulator QA of reading, search, position persistence, deletion, hydration, and reconnect has not been exercised in this audit.
- [ ] Import/store, folders, annotations, layout mode, and audio books remain deferred on shared contracts.
