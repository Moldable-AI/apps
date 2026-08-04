# Plants NativeUI product brief

## Product role

Plants on iPhone is the fast, in-the-moment mobile surface of the desktop plant library. It should answer “what needs attention?”, make the common watering loop effortless, and keep care guidance and growth photos close at hand. The desktop app remains the richer simultaneous editor and the place for importing new photos and initiating AI identification; common field editing, candidate confirmation, portrait selection, and confirmed deletion are also available on iPhone.

The authoritative state remains the workspace-scoped Plants API and `plants.json`; NativeUI never owns a second plant model.

## Desktop experience being translated

- Folder-style home for all plants, favorites, watering queue, wishlist, unplaced plants, and rooms.
- Image-forward two-column galleries with search and contextual favorite actions.
- Plant detail with editable identity/location, watering status/history, notes, favorite, care guide, journal, acquisition, and confirmed delete.
- Add flow supports manual entry or photo import plus AI identification.
- Care generation and journal media are server-owned workflows.

## Desktop → iPhone parity matrix

| Product surface          | Desktop React                                                                                                            | iPhone NativeUI                                                                                                  | Parity decision / remaining dependency                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Information architecture | Folder home → filtered gallery → plant detail; care, journal, and editing are sections inside detail                     | Folder home → bounded collection → plant detail, with dedicated care, journal, search, create, and edit routes   | Same user model; mobile splits dense desktop sections into focused routes                      |
| Primary objects          | Owned plants, future plants, room folders, care profiles, watering history, journal photos                               | Same authoritative objects; collections and media are capped at 16 per route                                     | Cursor pagination is the only object-list gap                                                  |
| Detail                   | Hero, identity, placement, status, watering, notes, care, journal, ID confirmation                                       | Same core content; edit, care, and journal open as focused screens                                               | Functional parity; desktop keeps richer simultaneous layout                                    |
| Search / filter / sort   | Client search across names, family, room, and spot; folders filter; source order in broad galleries                      | Server search across the same fields; all/favorite/due/future/unplaced/room filters; most-recently-updated order | Search/filter parity; mobile’s bounded sort is explicit and deterministic                      |
| Create                   | Manual fields or drag/drop/file photo with AI identification                                                             | Manual common/scientific name, room, and owned/future status                                                     | Photo capture/import is deferred on the concrete verified picker/upload dependency             |
| Edit                     | Inline identity/placement, Markdown notes, watering cadence, ID candidates                                               | Bound form for identity/placement/notes/cadence plus candidate confirmation                                      | Field parity for common mobile edits; photo add remains platform-dependent                     |
| State transitions        | Water, favorite, acquire, still-moist snooze, regenerate care, confirm ID, select portrait, notification sync, water-all | Water, favorite, acquire, two-day snooze, regenerate care, confirm ID/candidate, select existing portrait        | Notification sync needs permission/scheduler APIs; water-all needs a previewable batch receipt |
| Archive / delete         | No archive; confirmed soft delete                                                                                        | No archive; destructive soft delete with host-native confirmation                                                | Delete parity is complete through the current confirmation contract                            |
| Menus / toolbars         | Top toolbar, heart, overflow delete, inline controls                                                                     | Visible semantic actions near their content, plus native shell back navigation                                   | Placement differs intentionally; every available action has a readable label                   |
| Media                    | View, zoom, add, drag/drop/import, journal, choose hero                                                                  | Verified asset-addressed view and choose-existing-portrait                                                       | New media needs native picker + verified import; no raw path or base64 crosses the contract    |
| Async / error / empty    | Query skeletons, mutation pending states, drop errors, rich empty states                                                 | Stable structural placeholders, route-specific empty states, inline action receipts, host route/action errors    | A first-class route retry component would improve offline recovery                             |
| Accessibility            | Labeled icon buttons, focus states, editor labels, image alt text                                                        | Semantic Buttons/fields, validation checks, full text labels, image descriptions, destructive confirmation       | Core parity; dynamic per-record icons remain decorative rather than information-bearing        |

## Native routes and visual model

| Route        | Mobile job                           | Visual model                                                                                                                |
| ------------ | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `home`       | See urgent watering and open a space | One compact watering notice followed by a two-column `MediaTile` space grid and honest empty state                          |
| `collection` | Browse a bounded room/filter result  | Dynamic title, count/status header, two-column plant tiles, overflow caption                                                |
| `plant`      | Act on one plant                     | Compact image hero, name/species/tags, current watering notice, action buttons, short history, notes, links to care/journal |
| `care`       | Use care instructions near the plant | Summary, compact fact rows, expandable full guide, troubleshooting tags, generated date                                     |
| `journal`    | Review recent growth photos          | Bounded square photo grid with dates and a desktop-management notice                                                        |

All initial loads are read-only `plants.native.read` calls. Plant media remains asset-addressed and separately hydrated by the host.

## Actions

### Ship in NativeUI

| Action                                                     | Risk        | Confirmation and result                                                                                                                        |
| ---------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Water a plant                                              | Low         | The explicit button tap is sufficient; refresh `plant`; show an inline success notice from `/actionResult/notices`                             |
| Add/remove favorite                                        | Low         | Explicit tap or tile menu choice; refresh current route; show inline success notice                                                            |
| Move a wishlist plant into the owned collection            | Important   | A clearly labeled “Add to my plants” tap is the host-supported confirmation; refresh `plant`; show inline success notice                       |
| Generate or refresh a care guide                           | Important   | A clearly labeled tap is the host-supported confirmation; refresh `care`; show inline success/failure through the normal action error boundary |
| Search plants                                              | Read-only   | Local draft navigates to a bounded authoritative collection query                                                                              |
| Create a manually named plant                              | Important   | Validated bound fields; refresh home with a bounded receipt                                                                                    |
| Edit identity, placement, notes, and cadence               | Important   | Validated bound fields; refresh plant detail with a bounded receipt                                                                            |
| Mark “still moist” for two days                            | Important   | Explicit labeled tap; refresh plant detail and show the new reminder receipt                                                                   |
| Confirm the current identification or a supplied candidate | Important   | Only the current value or server-projected candidates are accepted                                                                             |
| Choose an existing journal photo as portrait               | Low         | Server verifies the photo belongs to that plant before changing the hero                                                                       |
| Delete plant                                               | Destructive | iOS presents package-authored title/message/confirm label before soft deletion; refresh home                                                   |

Normal and important actions must use idempotency keys supplied by the native package host. Returned receipts are bounded and do not contain raw media paths.

### Defer honestly

- New-photo capture/import and AI identification from that new image need native photo/file selection plus verified upload/asset-import contracts; do not invent filesystem paths.
- Notification permission and schedule syncing need a shared notification scheduling/permission surface rather than app-local hidden state.
- Bulk “water all”: important multi-record mutation needs a preview/confirmation contract and partial-failure receipt.

## API and storage boundaries

- Reads: `plants.native.read`, bounded to 16 media records per route.
- Reversible mutations: `plants.native.mutate` for water/favorite.
- Important mutations: dedicated `plants.native.acquire` and `plants.native.generateCare` methods so their manifest risk is exact.
- Important forms/state: `plants.native.create`, `plants.native.update`, `plants.native.snooze`, and `plants.native.confirmIdentification`.
- Low media state: `plants.native.setHero`, which accepts only paths already attached to the plant.
- Destructive mutation: `plants.native.delete`, exposed only with package-authored iOS confirmation.
- Storage: `@moldable-ai/storage` under the active workspace; no NativeUI-local persistence.

## Shared component and host needs

- Keep `MediaTile` action ownership and verified asset hydration; a slow image must retain its stable placeholder.
- Keep `/actionResult` in hydrated snapshots so zero-or-one `Notice` lists can provide inline success without writing receipt state to app storage.
- Add native image/file picker plus verified app upload/import semantics before photo creation.
- Add cursor pagination for collections larger than 16.
- Add previewable batch-action receipts before water-all.
- Dynamic per-record SF Symbols remain deferred until extension icon fields support data binding consistently.

## Safe simulator QA checklist

Use a temporary `MOLDABLE_HOME` only. Never point mutation tests at a real workspace.

1. Launch empty `home`; confirm a useful empty state and no blank rows.
2. Seed temporary owned, wishlist, favorite, due, and room records through test helpers.
3. Open every folder and verify route parameters cannot escape the declared views or exceed 16 records.
4. Open a plant with and without a photo, scientific name, notes, history, and care data; placeholders must remain stable.
5. Water once; verify one history entry, inline success, disabled duplicate water action for the same day, and refreshed status.
6. Toggle favorite from collection and detail; verify inline success and refreshed menu/button labels.
7. Acquire a wishlist plant; verify it becomes owned, watering/care defaults are restored, and inline success is visible.
8. Generate care against a mocked generator; verify bounded refreshed content and inline success.
9. Disconnect before each mutation and verify the client blocks it without optimistic false success.
10. Confirm plant deletion appears only as the declared host-confirmed destructive action, and that no bulk mutation, raw path, base64 media, or undeclared RPC appears in the public package.

## Acceptance boundary

This mobile app is complete for common browse/search, manual capture, edit, water/favorite/acquire/snooze, care, ID confirmation, portrait selection, journal review, and confirmed delete flows. New-photo capture/identification, notification scheduling, batch watering, and pagination remain concrete shared-platform work.

## Native implementation checklist

- [x] Entry and bounded data loading cover collection, care, wishlist, search, and identification projections.
- [x] Collection, plant detail, create/edit, care, journal, wishlist, and identification navigation is declared.
- [x] Create/edit, water, favorite, acquire, snooze, care generation, identification, and portrait actions are implemented.
- [x] Plant deletion is destructive and package-confirmed before dispatch.
- [x] Plant media uses verified asset aliases with stable placeholders during hydration.
- [x] Empty, missing, loading-frame, truncation, offline, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, media descriptions, contrast, and touch-target verification.
- [ ] Live simulator QA of launch, navigation, hydration, reconnect, and disposable mutation flows has not been exercised in this audit.
- [ ] New-photo capture/identification, notifications, batch watering, and pagination remain deferred on picker, scheduler, and cursor contracts.
