# Affirmations NativeUI product brief

## Product role

Affirmations on iPhone is a calm, lightweight reading and saving experience. It should provide today’s text, themed exploration, favorites, and a fresh random card while preserving the desktop app’s content authority and workspace-scoped favorites.

The affirmation library is bundled application content. User-owned state is limited to favorites and the desktop-recorded daily streak.

## Desktop experience being translated

- Dated greeting and one deterministic daily affirmation.
- Theme grid and shuffled theme decks with previous/next/random navigation.
- Favorite toggles with immediate toast feedback and a favorites overlay.
- Daily streak recorded by desktop visits.
- Calm typography, soft color, and restrained animation.

## Desktop → iPhone parity matrix

| Product surface          | Desktop React                                                                         | iPhone NativeUI                                                                                               | Parity decision / remaining dependency                                                  |
| ------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Information architecture | Dated dashboard → shuffled theme viewer; favorites opens as an overlay                | Dated home → daily/theme/focused/random/favorites routes                                                      | Same mental model; explicit routes keep the conversation/navigation timeline observable |
| Primary objects          | Bundled categories and affirmation strings; workspace favorites and streak            | Same bundled library and authoritative workspace state, with 16-item route bounds                             | Complete except cursor pagination for unusually large favorites/themes                  |
| Detail                   | Full-screen single-card viewer, theme accent, favorite, another-card control          | Full multiline Quote plus `ActionToolbar` with server-visible Save/Remove, Another, and Browse theme overflow | Functional parity; animation/accent wash is presentation-only                           |
| Search / filter / sort   | No search; themes organize content; each opened theme uses an in-memory shuffled deck | No search; themes organize content; bounded daily selection plus Shuffle and Another paths                    | Same product IA; exact shuffled deck cursor is intentionally not persisted              |
| Create                   | Library is editorial, not user-created                                                | Same                                                                                                          | Not applicable                                                                          |
| Edit                     | Library entries are not editable                                                      | Same                                                                                                          | Not applicable                                                                          |
| State transitions        | Save/remove favorite; randomize within theme                                          | Save/remove from focused/daily/home/favorites; shuffle a theme; global Surprise Me                            | Complete for authoritative state and common discovery                                   |
| Archive / delete         | No archive; removing a favorite is reversible and does not delete library content     | Same, including normal-role swipe Remove in Favorites                                                         | Complete                                                                                |
| Menus / toolbars         | Header Favorites; viewer back/heart/random icon controls                              | Favorites and Surprise header actions; focused-card `ActionToolbar`; native shell back                        | Semantic parity with native mobile placement                                            |
| Media                    | No media objects                                                                      | No media objects                                                                                              | Not applicable                                                                          |
| Async / error / empty    | Favorites loading/error, empty overlay, optimistic toast receipts                     | Route placeholders, empty favorites, bounded overflow notices, inline authoritative receipts, host errors     | In-surface retry still depends on the shared route-error component                      |
| Accessibility            | Labeled icon buttons, keyboard arrows/random shortcut, reduced motion                 | Semantic Buttons, full-text Quote, validation-free read routes, labels that do not rely on icons/color        | Core parity; hardware-keyboard deck shortcuts are desktop-specific                      |

## Native routes and visual model

| Route         | Mobile job                                | Visual model                                                                                                                                            |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home`        | Start the daily ritual and choose a theme | Favorites/Surprise header actions, date/greeting, tappable daily quote, compact metrics, and divided disclosure theme rows                              |
| `daily`       | Focus on today’s affirmation              | Date, one quote card, favorite control, truthful desktop-streak note                                                                                    |
| `theme`       | Browse a bounded daily selection          | Theme heading/blurb, full-text quote rows, bounded-selection notice                                                                                     |
| `affirmation` | Focus on one selected card                | Theme title, quote card, visible Save/Remove and Another toolbar actions, Browse theme overflow                                                         |
| `favorites`   | Reopen saved cards                        | Bounded divided `RichListItem` quote excerpts with theme metadata, direct detail navigation, normal-role swipe Remove, and honest empty/overflow states |
| `random`      | Get a fresh card                          | One random quote, category context, open/save path, another-card action                                                                                 |

Every initial route is an API-driven `affirmations.native.read`; the package does not embed copied user data or a fake favorite list.

## Actions

### Ship in NativeUI

| Action                                    | Risk                 | Confirmation and result                                                                                                        |
| ----------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Save/remove favorite                      | Low and reversible   | Explicit button tap; refresh current route; show inline success from `/actionResult/notices`                                   |
| Another random affirmation                | Low/read-like        | Explicit tap; re-query `random`; the changed card is the primary result                                                        |
| Shuffle a theme / another from this theme | Read-only navigation | Server projects a known library card and navigation opens it without mutating workspace state                                  |
| Remove inside Favorites                   | Low and reversible   | Normal-role native swipe action; refresh favorites and show inline confirmation; the focused route retains visible Save/Remove |

### Not part of this product

- Add/edit/delete affirmation library entries: bundled editorial content is not user-authored state in the desktop app.
- Delete all favorites: no corresponding desktop product flow and would need a separate important/bulk confirmation design.

### Defer honestly

- Exact shuffled-deck position, previous/next cursor, and swipe persistence need a shared local PageDeck state primitive that remains coherent with the authoritative conversation timeline. Shuffle/Another discovery already works without that hidden state.
- Share/export and reminders: require shared share-sheet, scheduling, and notification contracts.
- iPhone streak writes: the current streak specifically records desktop visits; changing that meaning requires a product decision and shared event authority.

## API and storage boundaries

- Reads: `affirmations.native.read`, bounded to 16 cards.
- Reversible mutation: `affirmations.native.mutate` for one known affirmation favorite at a time.
- Favorites are normalized, de-duplicated, and workspace-scoped in `favorites.json`.
- Streak is read from workspace `streak.json` and is not mutated by NativeUI.
- Unknown text cannot be injected as a new favorite.

## Shared component and host needs

- Keep full multiline `Quote` support; do not force affirmation text into one-line list titles.
- Keep full multiline `Quote` on focused reading routes; favorites intentionally use bounded `RichListItem` excerpts with the full row as the semantic tap target.
- Keep `/actionResult` hydration for inline save/remove confirmation without storing transient receipts.
- A local PageDeck/swipe state primitive could eventually support deck navigation without regenerating every card.
- Share sheet, reminders, and cross-device streak semantics remain shared platform work.

## Safe simulator QA checklist

Use temporary workspace storage for favorite mutations.

1. Render home at morning/afternoon/evening boundaries and confirm deterministic greeting/date.
2. Open daily and verify the daily text is stable for the same local day.
3. Open every theme and verify the selection is bounded, full text is readable, and no filled giant quote buttons appear.
4. Save and remove one known affirmation; verify normalized storage, refreshed button state, and inline success each time.
5. Attempt to favorite unknown text and verify a structured not-found error with no storage change.
6. Render empty favorites and more than 16 favorites; verify honest empty/overflow states.
7. Request repeated random cards with deterministic mocked randomness and verify the refreshed route changes without mutating storage.
8. Verify the streak is read-only and explicitly labeled as desktop-recorded.
9. Disconnect before favorite mutation and verify no false success is shown.
10. Confirm the public package contains no copied favorites, raw paths, or undeclared mutation.

## Acceptance boundary

This mobile app is complete for daily reading, themes, focused cards, in-theme/global random discovery, and favorite management. Exact swipe-deck cursor persistence, sharing, reminders, pagination, first-class route retry, and cross-device streak ownership remain deliberate shared-platform work.

## Native implementation checklist

- [x] Entry and bounded data loading cover the daily card, themes, random discovery, and favorites.
- [x] Daily, theme, card-detail, random, and favorites navigation is represented in the package graph.
- [x] Favorite toggles and random refresh are implemented as low-risk authoritative actions.
- [x] Destructive confirmation is not applicable because NativeUI exposes no destructive mutation.
- [x] Native icons and the text-first media policy are declared without raw or unverified assets.
- [x] Empty, truncation, and terminal error expectations are documented for bounded routes.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, contrast, and touch-target verification.
- [ ] Live simulator QA of launch, navigation, loading, reconnect, and favorite refresh has not been exercised in this audit.
- [ ] Swipe-deck persistence, sharing, reminders, pagination, and cross-device streak ownership remain deferred on explicit platform contracts.
