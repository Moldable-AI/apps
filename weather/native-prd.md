# Weather NativeUI product brief

## Product role

Weather on iPhone is a glanceable live forecast with a small but complete location-selection loop. It should open quickly, make current risk obvious, and provide hourly and seven-day detail without reproducing the desktop animation layer.

Open-Meteo data, the saved workspace location, IP fallback, unit preference, and caches remain authoritative on the desktop Weather server.

## Desktop experience being translated

- Current conditions with temperature, feels-like, humidity, and wind.
- Horizontally scrolling hourly forecast and compact seven-day list.
- Search-backed saved location with an option to return to IP-derived location.
- Manual refresh, deep-linked coordinates, and the desktop-owned temperature-unit preference.
- Honest loading, offline, and provider-error states.

## Desktop → iPhone parity matrix

| Product surface          | Desktop React                                                                          | iPhone NativeUI                                                                                                       | Parity decision / remaining dependency                                     |
| ------------------------ | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Information architecture | One scrolling current/hourly/daily view with an expandable location panel              | Overview with focused hourly, daily, and location routes                                                              | Same jobs; route split fits the smaller viewport and launcher model        |
| Primary objects          | One resolved location, current conditions, hourly points, daily forecasts              | Same authoritative location/forecast payload, capped to 12 hours and 7 days                                           | Complete for the product’s bounded forecast contract                       |
| Detail                   | Current temperature, condition, feels-like, humidity, wind, today range, precipitation | Place heading, large temperature Metric with condition/feels-like detail, plus notable heat/freeze/rain/storm notice  | Functional parity; desktop animation is presentation-only                  |
| Search / filter / sort   | Open-Meteo city search and selection; no forecast sorting/filtering controls           | Same search with matching client/server two-character validation, eight-result cap, and projected no-match EmptyState | Search parity with a tighter mobile payload bound                          |
| Create                   | No user content creation                                                               | No user content creation                                                                                              | Not applicable                                                             |
| Edit                     | Save a searched location or clear it back to IP mode                                   | Same two authoritative location preference transitions                                                                | Complete; free-form coordinates/maps are not a desktop product flow        |
| State transitions        | Refresh, choose location, use IP                                                       | Forced provider refresh, choose location, use approximate IP                                                          | Complete for desktop-visible actions                                       |
| Archive / delete         | No archive or user record deletion                                                     | No archive or user record deletion                                                                                    | Not applicable; clearing location is reversible preference reset           |
| Menus / toolbars         | Location button and refresh icon in toolbar                                            | Explicit Location and Refresh buttons in the overview                                                                 | Semantic parity with text-first mobile controls                            |
| Media                    | Weather emoji/icons only                                                               | Text/emoji condition cues; no remote media                                                                            | Complete; dynamic SF Symbols are decorative follow-up                      |
| Async / error / empty    | Skeleton, provider error, Try again, empty omitted sections                            | Stable structural placeholders, honest hourly/daily empty states, inline action receipts, host route/action errors    | First-class in-surface route retry awaits the shared route-error component |
| Accessibility            | Labeled refresh/location controls and reduced-motion handling                          | Semantic Buttons, SearchField label, full condition text, non-icon-only warnings                                      | Core parity; motion is intentionally not reproduced                        |

## Native routes and visual model

| Route      | Mobile job                               | Visual model                                                                                                                                                         |
| ---------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overview` | Read current conditions and notable risk | Location heading, large temperature Metric with condition and feels-like detail, fact rows, warning notice, links to forecasts/location                              |
| `hourly`   | Plan the next 12 hours                   | Horizontal bounded metric cards with time, temperature, and condition                                                                                                |
| `daily`    | Plan the week                            | Seven compact divided rich rows with condition, precipitation, low/high                                                                                              |
| `location` | Inspect or change the source location    | Current source notice and coordinates, validated writable search, direct action rows labeled “Use,” projected no-match state, and explicit saved-location/IP actions |

Every initial route is a read-only `weather.native.read` query. Forecast data is live or cache-backed; NativeUI contains no sample forecast.

## Actions

### Ship in NativeUI

| Action                            | Risk                  | Confirmation and result                                                                                                                                                             |
| --------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search locations                  | Low/read-only         | Two-character client/server validation; results and no-match state arrive in `/actionResult/results` and `/actionResult/emptyStates`; no storage mutation; concise success feedback |
| Save a search result              | Important             | Tapping a fully labeled city/region/country row is the host-supported confirmation; refresh `location`; show inline success                                                         |
| Return to approximate IP location | Important, reversible | Explicit “Use approximate location” tap; refresh `location`; show inline success                                                                                                    |
| Refresh weather                   | Low/read-only         | Explicit tap bypasses fresh memory/disk caches, fetches Open-Meteo, refreshes overview, and shows an inline receipt                                                                 |

### Defer honestly

- Destructive action: Weather has no user content to delete. Clearing the custom preference is a reversible reset, not data deletion.
- Unit changes: the default unit is owned by desktop Today settings; do not create a second app-local preference.
- GPS/device-location permission: current authority is desktop saved/IP location. Direct iPhone location requires an explicit cross-device source and permission contract.
- Free-form coordinate editing and map picking: defer until validated numeric forms/maps are shared components.
- Background severe-weather notifications: need a scheduler and notification policy, not a foreground package action.

## API and storage boundaries

- Reads: `weather.native.read`, `weather.native.searchLocations`, and cache-bypassing `weather.native.refresh`.
- Important reversible mutation: `weather.native.location.update` with `set` or `use-ip` action.
- Search is capped by the server at eight Open-Meteo results.
- Saved location is workspace-scoped in `location-preference.json`; caches are implementation detail and may be stale-refreshed.
- No NativeUI action writes unit or forecast data.

## Shared component and host needs

- Writable `SearchField` data binding plus semantic submit Button context resolution.
- `/actionResult` must remain available after the authoritative route refresh so search results and inline success can render without persistent draft state.
- A first-class retry/error component driven by route-query failure would improve offline Weather beyond the generic host error.
- A formal device-location source contract is required before using iPhone GPS.
- Dynamic weather-symbol bindings remain deferred while extension icon fields are not uniformly bindable; text/emoji conditions remain honest.

## Safe simulator QA checklist

Use mocked fetches and a temporary `MOLDABLE_HOME`; never change a real saved location.

1. Render overview/hourly/daily/location from a mocked current payload; verify no route exceeds 12 hourly or 7 daily items.
2. Exercise high precipitation, storm, heat, freeze, and quiet conditions; only meaningful warnings appear.
3. Render missing hourly/daily results and verify honest empty states.
4. Enter a one-character search and verify server validation rejects it; enter a valid query and verify at most eight labeled results.
5. Save a mocked result; verify workspace-scoped location persistence, refreshed source/details, and inline success.
6. Tap “Use approximate location”; verify the preference becomes null, IP mode appears, and inline success is shown.
7. Simulate provider timeout/offline behavior and verify the host error is understandable and no fake forecast renders.
8. Confirm search results do not expose provider payload fields beyond bounded identity/location data.
9. Confirm unit remains the desktop-owned preference and no GPS permission is requested.

## Acceptance boundary

This mobile app is complete for current, hourly, daily, refresh, source inspection, city search, saved-location selection, and reversible IP fallback. GPS, map picking, unit settings, notifications, and first-class route retry remain shared-platform work.

## Native implementation checklist

- [x] Entry and bounded data loading cover current, hourly, daily, location-search, and source projections.
- [x] Forecast, day detail, locations, search, and source navigation is declared.
- [x] Refresh, search, saved-location selection, and approximate-IP fallback actions are implemented.
- [x] Destructive confirmation is not applicable because NativeUI exposes no destructive Weather mutation.
- [x] Native weather icons and bounded text forecasts require no unverified media assets.
- [x] Empty, provider timeout, offline, loading-frame, truncation, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, chart/forecast reading, contrast, and touch-target verification.
- [ ] Live simulator QA of launch, search, saved-location/IP refresh, reconnect, and error recovery has not been exercised in this audit.
- [ ] GPS, map picking, unit settings, notifications, pagination, and first-class retry remain deferred on platform contracts.
