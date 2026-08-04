# Recipes NativeUI product contract

## Purpose and desktop truth

Recipes on iPhone is a photo-forward cookbook and step-by-step cooking app backed by the same workspace data as the React app. Desktop remains the high-density editor and organizer; mobile prioritizes discovery, quick preference changes, ingredient checking, and one-step-at-a-time cook mode.

Recipes are authoritative in the workspace app-data `recipes.json`; collection membership is in `folders.json`; verified recipe media is addressed from the app's `assets/` or `public/` trees through the host asset pipeline. NativeUI calls `recipes.native.read` and `recipes.native.mutate` and receives bounded projections rather than raw Markdown or filesystem paths.

## Routes and visual model

| Route          | Mobile purpose                             | Primary presentation                                                   |
| -------------- | ------------------------------------------ | ---------------------------------------------------------------------- |
| `library`      | See favorites, folders, and recent recipes | bounded photo grids using `MediaTile`                                  |
| `collection`   | Browse favorites or one folder             | title, count, bounded photo grid, empty state                          |
| `recipe`       | Understand a recipe and begin prep/cooking | intentional hero, title/description, tags, favorite, metadata, actions |
| `new` / `edit` | Create or edit a text recipe               | bounded native form with inline postcondition                          |
| `ingredients`  | Check the complete saved ingredient list   | readable list plus cook entry point                                    |
| `cook-step`    | Focus on exactly one instruction           | progress, one step card, previous/next controls                        |

Missing/unverified images retain stable placeholders and do not block text or navigation. Gallery payloads are capped at 16 verified assets per snapshot.

## Interaction contract

- Implemented: search, favorite, create/edit text recipes, create/rename/delete collections, move recipes, soft-delete recipes, ingredient review, and step-by-step cook navigation.
- Photo add/replace remains desktop-only until the iPhone host has a verified asset picker/upload contract. Reordering structured ingredients/steps remains desktop-only until a bounded reorderable-array control exists.

## Desktop → iPhone parity matrix

| Area                        | Desktop truth                                                                            | iPhone implementation / disposition                                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                          | Library, favorites, collections, recipe editor/detail, cook mode                         | Same hierarchy, adapted to library/collection/detail, focused new/edit, ingredients, and one-step cook routes.                               |
| Primary objects and details | Recipes, collections, photos, ingredients/instructions                                   | Same authoritative recipes/collections and verified photos with full detail and focused ingredient/step views.                               |
| Search / filter / sort      | Search title/description/category/tags/ingredients; category/favorites/folders; ordering | Full-text search, favorites, and folder filters implemented; desktop ordering preserved, mobile reorder deferred.                            |
| Create                      | Full recipe plus photo                                                                   | Text recipe creation implemented; photo selection deferred on verified media upload.                                                         |
| Edit / state                | Metadata, ingredients, steps, photo, favorite, membership                                | Scalar/text fields, favorite, and collection membership implemented; photo replacement and drag reorder deferred.                            |
| Archive / delete            | Soft-delete recipe, delete collection                                                    | Target-aware host-confirmed recipe and collection deletion implemented; restore/archive browser remains desktop-only.                        |
| Menus / toolbars            | Dense editor, collection menus, photo controls                                           | Focused forms and explicit route actions replace dense menus; unsupported photo/reorder tools omitted.                                       |
| Media                       | Recipe photo import/replacement and photo-forward cards                                  | Verified existing assets hydrate independently with stable placeholders; upload requires a host asset contract.                              |
| Async / error / empty       | Save/upload states and empty collections                                                 | Inline authoritative success, server validation/errors, bounded lists, no-results and empty states; upload async state deferred with upload. |
| Accessibility               | Desktop keyboard/pointer editor                                                          | Labeled native fields/actions, Dynamic Type/reflow expectation, readable cook progress, textual status, and meaningful image descriptions.   |

## Asset policy

Only app-relative verified raster paths are projected. Absolute paths, remote URLs, traversal, unsupported extensions, and base64 are rejected. `MediaTile` owns photo-card layout; a missing hero becomes an intentional recipe placeholder rather than an error alert.

## Safe QA

Read-only simulator QA: launch from the app list; browse library/favorites/folders; open photo and no-photo recipes; inspect ingredients; advance and reverse through every cook step; verify final completion, empty states, back behavior, dynamic type, and slow/missing asset placeholders. Avoid touching personal favorites during smoke QA. Automated favorite tests operate only in a temporary `MOLDABLE_APP_DATA_DIR`, verify the bounded receipt and refreshed badge/action, restore the value, and delete the directory.

## Deferred/shared needs

- Verified native photo picker/upload and durable asset receipt.
- Reorderable structured array control for ingredients and steps, plus explicit restore browsing.
- Optional native timers should be a durable shared capability, not inferred from instruction text.

## Native implementation checklist

- [x] The entry route loads bounded library, favorites, collection, recipe, ingredient, and cook-step projections.
- [x] Library, collections, recipe detail/edit, ingredients, and stepwise cook-along navigation is declared.
- [x] Recipe/collection create and edit, favorite, search, and move actions are implemented.
- [x] Recipe and collection deletion are destructive and package-confirmed.
- [x] Recipe media uses verified asset aliases with stable missing/slow-image placeholders.
- [x] Empty, missing, loading-frame, truncation, final-step, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, media descriptions, and kitchen-size touch-target verification.
- [ ] Live simulator QA of navigation, hydration, cook steps, and disposable CRUD has not been exercised in this audit.
- [ ] Photo upload, structured reorder, restore browsing, and durable timers remain deferred on picker, ordered-list, and shared timer contracts.
