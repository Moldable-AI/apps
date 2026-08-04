# Calculator NativeUI PRD

## Product intent

Calculator on iPhone is the app's fast, focused mobile surface. It should open directly into useful math, preserve workspace-scoped history, and make destructive cleanup explicit. It must never imply that currency conversion is available offline or that history is device-local.

## Routes

### `calculate` — Calculator

- Short expression field with local draft editing and Degrees/Radians selection.
- Primary Calculate validates the expression on activation; an empty expression shows an inline “Enter an expression.” message (A2UI Basic Buttons do not support a disabled binding).
- Successful evaluation replaces the ready state with a result metric and confirmation notice while retaining refreshed recent history.
- Divided recent rows drill into the authoritative history entry without decorative function icons.
- Convert and History are the two persistent route header actions.

### `convert` — Common conversions

- Server-projected six-pair category/direction `ChoicePicker` plus Stepper-driven numeric input.
- One prominent Convert toolbar action runs the selected pair and records the result.
- Currency and the complete unit catalog remain desktop-only until a compact searchable unit picker exists.

### `history` — Saved results

- Search field opens a bounded authoritative result route.
- Workspace-scoped calculations and conversions appear newest first in divided rows.
- Each row opens `history-entry`.
- Rows expose confirmed single-entry Delete by native trailing swipe.
- Clear history appears only when entries exist.
- Clear history is destructive and must be confirmed by the host before dispatch.

### `history-results` — Search results

- Executes the same expression/result search as desktop against workspace history.
- Divided rows retain detail navigation and confirmed single-entry deletion.
- An empty result distinguishes “no match” from an empty history.

### `history-entry` — Result detail

- Shows the exact expression, formatted result, calculation kind, and creation date.
- Supports confirmed deletion of this one saved entry.

## Native design

- One hot-path task per route; no desktop keypad recreation.
- Native fields, segmented controls, metrics, list rows, and compact empty states.
- Buttons/toolbars own mutations; tappable result rows use native row actions, disclosure indicators, and divider templates.
- Pristine fields do not show validation errors. Submit checks prevent invalid dispatch.
- Results and history are always sourced from Calculator's workspace API.

## Desktop → iPhone parity matrix

| Product area                     | Desktop React experience                                                  | iPhone NativeUI direction                                                                         | Status / exact dependency                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                               | Calculate/Convert segmented mode with History sheet                       | Calculate entry route with Convert and History header actions; list/detail navigation             | Implemented; route hierarchy is intentionally more native than a sheet replica.                                                                |
| Objects/details                  | Live display, result, recent tape; history reuse                          | Result metric, recent rows, saved-entry detail                                                    | Partial: reusing an entry as an editable draft needs route/query output to hydrate writable `initialData` without executing a semantic action. |
| Search/filter/sort               | Debounced history search; newest-first history                            | Explicit history search route; newest-first authoritative results                                 | Implemented. Search-on-submit avoids per-keystroke relay traffic.                                                                              |
| Create/edit/state/archive/delete | Evaluations/conversions create history; delete one; clear all             | Evaluate/convert; swipe/detail delete one; confirmed clear all                                    | Implemented. Calculator has no archive state.                                                                                                  |
| Menus/toolbars                   | Scientific toggle, DEG/RAD, History toolbar action                        | DEG/RAD segmented control; Convert/History header actions; one prominent converter toolbar action | Partial only for the local scientific keypad controls.                                                                                         |
| Media                            | No media                                                                  | No media                                                                                          | Parity.                                                                                                                                        |
| Async/error/empty                | Inline expression errors; live-rate loading/error; empty/no-match history | Host action pending/error, ready states, empty/no-match history                                   | Partial: currency needs explicit loading/stale/error projection and the full unit picker.                                                      |
| Accessibility                    | Keyboard support, labeled controls, monospaced/tabular result             | Native labels, disclosure rows, semantic metrics, host Dynamic Type                               | Partial: an expression keypad needs explicit VoiceOver key labels and rotor grouping in its component contract.                                |
| Responsive/native behavior       | Desktop keypad and right-side history sheet                               | One focused task per route, native search/list/detail and swipe actions                           | Implemented for current scope.                                                                                                                 |

## Mutations and confirmation

| Action           | API                           | Risk          | Behavior                                                                                                       |
| ---------------- | ----------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| Calculate        | `calculator.compute.evaluate` | `low`         | Evaluate and record, then update the result and recent history inline.                                         |
| Convert          | `calculator.convert.units`    | `low`         | Convert and record, then update the result inline.                                                             |
| Delete one entry | `calculator.history.delete`   | `destructive` | Confirm with a bounded expression excerpt, delete only the selected entry, then refresh `history`.             |
| Clear history    | `calculator.history.clear`    | `destructive` | Interpolate the authoritative count in host confirmation, clear the workspace history, then refresh `history`. |

Single-entry deletion now has an authoritative App API scope; NativeUI never bypasses the shared RPC contract with the REST-only endpoint.

## Native implementation checklist

- [x] The entry route and bounded queries cover calculator, converter, history, search, and history detail.
- [x] Calculator, converter, history, search-result, and detail navigation is declared.
- [x] Calculate and unit-conversion actions plus history creation are implemented.
- [x] Single-entry and clear-all deletion are destructive and package-confirmed.
- [x] Native calculator/unit icons and text-only results require no unverified media assets.
- [x] Empty, no-match, validation, loading-frame, truncation, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, math-expression reading, and touch-target verification.
- [ ] End-to-end simulator QA remains unverified; the cases below must be exercised without personal-history mutations.

- [ ] Empty expression shows no pristine error; activating Calculate surfaces the inline validation message.
- [ ] Degree and radian results use the selected mode.
- [ ] Successful calculations remain visible while recent history refreshes.
- [ ] All six projected conversion choices use the selected value and the one Convert action.
- [ ] Empty history shows one useful empty state and no Clear button.
- [ ] Non-empty history rows open the correct entry.
- [ ] History search returns expression/result matches and distinguishes no-match from no-history.
- [ ] Row swipe and detail Delete remove only the selected entry after confirmation.
- [ ] Clear history presents destructive confirmation and refreshes to empty only after approval.
- [ ] Canceling confirmation preserves every entry.
- [ ] Voice observes navigation and results without speaking for routine actions.
- [ ] Every NativeUI action risk equals the matching `moldable.json` scope.
- [ ] Full unit/currency parity, unit swap, a native keypad, reuse, copy/share, and field-lifecycle validation remain deferred on the contracts below.

## Deferred with exact dependencies

- Full unit/currency parity and unit swap require category-dependent option sets plus a currency-rate stale/loading/error projection; this release intentionally projects six common offline pairs.
- A native everyday/scientific keypad requires a bounded local-draft action contract (buttons must edit the expression without emitting semantic App API actions) or a formal `ExpressionKeypad` Moldable component.
- Reuse-in-calculator requires route params or query results to seed writable draft state before interaction; current route bindings keep query data and `initialData` separate.
- Copy/share requires declarative navigation-bar/bottom-toolbar actions backed by native share/pasteboard intents.
- Validation timing requires touched/dirty or `onSubmit` form validation semantics; current checks do not model field lifecycle.
