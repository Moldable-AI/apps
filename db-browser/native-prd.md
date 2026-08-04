# Database NativeUI product brief

## Product role

Database on iPhone is a safe, credential-free inspection companion: choose a saved PostgreSQL connection, inspect schemas and columns, request a bounded table preview, read saved SQL, and inspect bounded results for supported saved dashboard charts. It is never a SQL editor or database administration console.

## Desktop → iPhone parity matrix

| Capability  | Desktop React                                                   | iPhone NativeUI                                                                                    | Decision                                                                    |
| ----------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| IA          | Connection sidebar with Objects, SQL, and Dashboards workspaces | Connection list → Schema → Table → Preview; Saved Queries and Dashboards are Schema header actions | Desktop grouping preserved as focused native routes                         |
| Connections | Credential CRUD, policies, test and selection                   | Secret-free metadata and policy mode only                                                          | Credentials and connection mutation remain on Mac                           |
| Schema      | Schema/table browser and column definitions                     | Bounded grouped tables and column facts                                                            | Read parity with explicit truncation                                        |
| Rows        | Interactive preview, row detail, import/export/edit             | Explicit 25×12 read-only `DataTable` preview                                                       | Mutations, imports, exports and row detail remain desktop-first             |
| Saved SQL   | Multi-tab editor and execution                                  | Divided saved-query list → full bounded SQL `CodeBlock` plus metadata                              | Reading ships; editing and execution do not                                 |
| Dashboards  | Editable number/table/line/area/bar and other chart families    | Divided dashboard list → bounded `Metric`, `DataTable`, and `Chart` projections                    | Number/table/line/area/bar ship; unsupported types are honest metadata rows |
| Async/empty | Desktop pending/error states                                    | Server-projected empty, truncation, and per-chart failure records                                  | Authoritative read states only                                              |

## Routes

- `connections`: one clean divided list of saved connections.
- `schema`: grouped schemas/tables; Saved Queries and Dashboards are the two header actions.
- `table`: column definitions; Preview Rows is the header action.
- `preview`: bounded 25-row, 12-column read-only table.
- `queries` → `query-detail`: divided navigation to saved SQL, metadata, and a copyable bounded SQL block.
- `dashboards` → `dashboard-detail`: divided navigation to supported bounded results and unsupported chart metadata.

## Read boundary

- All package methods are low-risk reads.
- Saved SQL tabs are never executed from their query detail route.
- Dashboard detail evaluates only already-saved read-only chart SQL through the app-owned connection policy, wrapped in a 64-row server bound; there is no phone-authored SQL or execution action.
- Result tables are capped at 8 columns and 64 rows; charts are capped at 64 points and 12 charts per dashboard.
- Raw credentials, connection URLs, local paths, and unrestricted provider responses never cross NativeUI.

## Deferred honestly

- Connection credential CRUD/testing, arbitrary SQL execution, write/admin SQL, imports, exports, row editing, dashboard/chart authoring, and reordering remain on Mac.
- Pie, donut, scatter, bubble, composed, stacked-bar, and horizontal-bar charts are listed as metadata until the native chart catalog supports faithful rendering.
- Per-row detail needs a bounded record-detail projection.
- Desktop session-storage cleanup is outside the allowed files for this pass.

## Native implementation checklist

- [x] Entry route is one divided saved-connection list.
- [x] Schema Saved Queries/Dashboards and Table Preview Rows use header actions.
- [x] Saved query and dashboard rows navigate directly with disclosure and display labels.
- [x] Query detail returns full SQL up to a declared 50,000-character bound plus metadata and conditional truncation.
- [x] Dashboard detail projects bounded number/table/line/area/bar results and labels unsupported chart types honestly.
- [x] Preview title is “Preview”; every repeated row uses a divider template.
- [x] Hono CORS middleware supports the desktop shell health check.
- [ ] Live VoiceOver, Dynamic Type, large-schema, connection-failure, and disposable database QA remain to be exercised.
