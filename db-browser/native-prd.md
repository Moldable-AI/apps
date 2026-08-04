# Database NativeUI product brief

## Product promise

Database on iPhone is a safe inspection app for saved Mac connections. Credentials never enter NativeUI or Relay. Mobile defaults to schema exploration and bounded read-only results; it is never an opportunistic SQL admin console.

## Desktop to iPhone parity matrix

| Product area             | Mac experience inspected                                                                                      | iPhone NativeUI direction                                                                                                                   | Status / exact dependency                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Information architecture | Connection manager, schema tree, multi-tab SQL workspace, result grids, saved queries, and dashboards/charts. | Connections → schema → table → explicit preview, plus read-only Saved queries and Dashboards.                                               | Safe inspection spine implemented; authoring branches intentionally remain desktop-owned.                                                                               |
| Objects and details      | Connection metadata, schemas/tables/views/columns, SQL tabs/results, dashboards/charts.                       | Secret-free connection summaries, grouped schema, column metadata, 25-row/12-column preview, saved SQL summaries, dashboard/chart metadata. | Implemented with hard payload caps.                                                                                                                                     |
| Search, filter, sort     | Schema/table navigation and SQL-authored filtering/sorting.                                                   | No client-side pseudo-query controls; server order is preserved and truncation is explicit.                                                 | Search/filter/sort require bounded schema-search and structured read-query contracts before exposure.                                                                   |
| Create                   | New connections, SQL tabs, dashboards, and charts.                                                            | None on iPhone.                                                                                                                             | Connection creation needs secure credential entry through aivault; SQL/dashboard authoring needs native editors and validation.                                         |
| Edit and state           | Connection editing, SQL text/tabs, chart configuration, dashboard layout.                                     | Read-only mobile representations.                                                                                                           | Exact dependency: SQLCodeEditor, chart editor/catalog, and important-action mutation review.                                                                            |
| Archive/delete           | Connection/tab/dashboard/chart management.                                                                    | No destructive controls.                                                                                                                    | Connection deletion needs secret-safe identity/impact projection; dashboard/chart deletion needs target-name confirmation and was not necessary for the inspection MVP. |
| Menus/toolbars           | Run/query/tab/dashboard controls and contextual schema actions.                                               | Explicit Preview rows only; navigation never executes arbitrary SQL.                                                                        | Implemented safety model. A compact table overflow menu can follow when more safe actions exist.                                                                        |
| Media                    | Data grids and charts.                                                                                        | DataTable preview; chart metadata rather than invented visuals.                                                                             | DataTable implemented; rich charts need a native chart catalog and bounded series payloads.                                                                             |
| Async, error, empty      | Connection/auth/query loading, timeouts, policy errors, and empty results.                                    | Skeleton-compatible routes, disconnected/auth/policy notices, empty schema/table/query/dashboard states, truncation captions.               | Projection behavior implemented/tested without touching real databases.                                                                                                 |
| Accessibility            | Desktop grid/editor keyboard semantics.                                                                       | Accessible table headers/cells, full-value inspection path, Dynamic Type for metadata, no color-only environment/risk state.                | DataTable host still needs frozen headers, horizontal/vertical gesture arbitration, and accessible untruncated cell inspection.                                         |

## Routes and visual model

- **Connections** — compact saved-connection rows with database, environment, and policy metadata. Credentials and host secrets are absent.
- **Schema** — grouped schema sections with dense table/view rows and bounded truncation.
- **Table** — table identity, column definitions, and an explicit bounded Preview rows affordance.
- **Preview** — at most 25 rows and a bounded column set in a horizontally scrollable data table, with row count/execution metadata and no edit affordances.
- **Queries** — saved SQL tab titles and read-only SQL previews. Selecting a tab is navigation only.
- **Dashboards** — saved dashboards and chart metadata/read-only chart results where already available.

## Mutations and confirmation

- Schema reads, previews, and saved-query/dashboard navigation are `low` risk.
- Read-only SQL execution must still require an explicit user action and the existing SQL read-only policy; merely opening a table must not run an unbounded query.
- Creating/editing SQL tabs or dashboards is feasible in the API but intentionally deferred: those are `important` mutations and need richer editors.
- Dashboard/chart deletion is `destructive` and requires a host confirmation naming the target. Database write/admin statements, imports, and connection deletion stay unsupported on mobile.

## Shared NativeUI contract needed

`DataTable` needs frozen first-column/header behavior, horizontal scrolling that does not fight vertical surface scrolling, bounded cell truncation with accessible full-value inspection, and explicit row/column caps. A future `SQLCodeEditor` needs monospace syntax highlighting, safe keyboard handling, and read-only mode before mobile editing is enabled.

## Safe QA

- Unit tests use disposable connection/workspace fixtures or mocked aivault responses only.
- Never execute against a real saved database during automated QA.
- Cover no connections, auth/credential failure, empty schema/table, wide tables, null values, long identifiers, timeout, policy rejection, and result truncation.

## Unsupported for this release

Credential entry, connection create/edit/delete, arbitrary SQL editing, write/admin SQL, row editing, imports/exports, dashboard/chart editing or deletion, and unbounded result sets.

## Native implementation checklist

- [x] The entry route loads bounded connection and schema projections without exposing credentials.
- [x] Connection, schema, table, row/result, query-history, and dashboard navigation is declared for safe reads.
- [x] Read-only table inspection and bounded approved-query execution are represented without hidden write paths.
- [x] Destructive confirmation is not applicable because no destructive database action is exposed.
- [x] Native database icons and text/table projections require no unverified media assets.
- [x] Empty, auth failure, timeout, truncation, null-value, loading-frame, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, wide-table, and focus-order verification.
- [ ] Live simulator QA against disposable fixtures has not been exercised in this audit.
- [ ] Connection CRUD, arbitrary/write SQL, row mutation, imports/exports, and dashboard authoring remain deferred on scoped APIs and richer editors.
