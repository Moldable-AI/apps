# Translate NativeUI product brief

## Product promise

Translate is a fast private translation utility, not a form demo. The iPhone surface prioritizes source input, target choice, immediate result, and a compact synchronized history.

## Desktop to iPhone parity matrix

| Product area             | Mac experience inspected                                                                     | iPhone NativeUI direction                                                                                                           | Status / exact dependency                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Information architecture | Single translation workspace with source/target panes and a history surface.                 | Translate home, full History, and Translation detail.                                                                               | Implemented as three shallow mobile routes.                                                              |
| Objects and details      | Source text, translated text, source/target languages, timestamps, saved history.            | Dense history rows and a selectable side-by-side-in-sequence detail page.                                                           | Implemented and bounded.                                                                                 |
| Search, filter, sort     | History is newest-first; desktop does not expose a substantive history search/sort workflow. | Newest-first history with no decorative filter controls.                                                                            | Parity for current product. Add search only with a bounded server query when history volume warrants it. |
| Create                   | Translate action creates a result and persists it to history.                                | Source field, filterable full 23-language target picker, explicit Translate.                                                        | Target-language parity is complete; automated tests never invoke DeepL.                                  |
| Edit and state           | Language selection and source/target swap support quick iteration.                           | Full target choice and editable source; saved results are immutable records.                                                        | Explicit source selection and Swap still require source-language draft projection.                       |
| Archive/delete           | Single history deletion and clear-history management.                                        | Delete in the detail toolbar and Clear history with destructive confirmation.                                                       | Implemented with bounded source excerpts and interpolated record counts.                                 |
| Menus/toolbars           | Copy controls and language/swap actions around the panes.                                    | Persistent History header action, selectable result text, and destructive detail overflow.                                          | Clipboard and share require semantic host actions; no fake copy button is shown.                         |
| Media                    | Text only.                                                                                   | Text only; Unicode, CJK, and RTL remain intact.                                                                                     | Implemented.                                                                                             |
| Async, error, empty      | Translation loading/error and empty history states.                                          | Bound ready/history EmptyStates, bounded credential/provider failure Notice, source validation, and compact empty history guidance. | Implemented in projection/package; provider calls are excluded from QA.                                  |
| Accessibility            | Labeled text areas and controls.                                                             | Dynamic Type, selectable result, explicit language labels, non-color-only destructive affordances.                                  | Core semantics implemented; RTL visual mirroring needs host-level snapshot QA.                           |

## Routes and visual model

- **Translate** — one compact source field, filterable full desktop target-language picker, primary Translate action, bound ready/failure state, then up to four timestamped recent translations; History is always in the header.
- **History** — dense newest-first rows with source, translation, language pair, date, and an explicit Clear history affordance.
- **Translation detail** — readable source and translation blocks, language pair/date, and an `ActionToolbar` with New translation visible and Delete in destructive overflow.

Do not show a giant empty result card. Empty guidance belongs in placeholder copy; failure and credential states use a bounded notice. Long text wraps and remains selectable.

## Mutations and confirmation

- Translation is `low` risk but a successful result is persisted to workspace history, matching desktop behavior.
- Deleting one history item and clearing all history are `destructive`; host confirmation must name the item or clearly state the number of records affected. Cancel is the default.
- No history mutation is dispatched from row navigation.

## Shared NativeUI contract needed

A semantic `CopyText` action is needed for source/result copy with native clipboard privacy behavior and transient success feedback. Until then, text remains selectable. A share-sheet action can follow later.

## Safe QA

- Use a temporary app data directory and fake history records.
- Exercise projections, validation, single delete, and clear only against temporary records. Do not invoke DeepL in automated tests.
- Cover empty history, one item, more than four items, long Unicode/CJK/RTL text, unsupported language codes, and missing records.

## Unsupported for this release

Explicit source-language selection, source/target swap, voice dictation policy, camera/document translation, offline translation, clipboard buttons, and system share sheet.

## Native implementation checklist

- [x] The entry route loads bounded translation history and selected-detail projections.
- [x] Translate, history, and history-detail navigation is declared.
- [x] Text translation and history creation are implemented as a low-risk action.
- [x] Single-history deletion and clear-all are destructive and package-confirmed.
- [x] Native language icons and text-only media policy require no unverified assets.
- [x] Empty/no-match history, validation, missing-record, loading-frame, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, Unicode/CJK/RTL, and touch-target verification.
- [ ] Live simulator QA of translation and disposable deletion flows has not been exercised in this audit.
- [ ] Source selection/swap, dictation/camera, offline mode, clipboard, and share sheet remain deferred on projection, provider, and host contracts.
