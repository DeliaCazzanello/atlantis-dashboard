# Graph Report - atlantis-dashboard  (2026-11-26)

## Corpus Check
- 82 files · ~38,883 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 18 file(s) not represented in the graph (top: .css 14, (none) 3, .ico 1)

## Summary
- 376 nodes · 1272 edges · 11 communities (9 shown, 2 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `68ad22c2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Icon
- package.json
- lib.js
- Icon
- App.js
- PropertyForm.js
- DealForm.js
- advisor.js
- vercel.json
- manifest.json
- resumen-ia/index.ts

## God Nodes (most connected - your core abstractions)
1. `Icon()` - 53 edges
2. `react` - 30 edges
3. `DealsPage()` - 28 edges
4. `formatMoney()` - 26 edges
5. `App()` - 24 edges
6. `ClientsPage()` - 21 edges
7. `UsersPage()` - 21 edges
8. `getUsers()` - 21 edges
9. `usePropertyActions()` - 20 edges
10. `PropertyForm()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `Reglas` --references--> `ClientForm()`  [INFERRED]
  src/styles/README.md → src/components/ClientForm.js
- `Reglas` --references--> `DealForm()`  [INFERRED]
  src/styles/README.md → src/components/DealForm.js
- `Reglas` --references--> `MovementForm()`  [INFERRED]
  src/styles/README.md → src/components/MovementForm.js
- `Reglas` --references--> `UserForm()`  [INFERRED]
  src/styles/README.md → src/components/UserForm.js
- `withClient()` --calls--> `registerClient()`  [EXTRACTED]
  src/pages/DealsPage.js → src/services/clients.js

## Import Cycles
- None detected.

## Communities (11 total, 2 thin omitted)

### Community 0 - "Icon"
Cohesion: 0.08
Nodes (50): react, ClientForm(), handleSubmit(), validate(), ConfirmDialog(), PATHS, Modal(), Stack() (+42 more)

### Community 1 - "package.json"
Cohesion: 0.06
Nodes (38): browserslist, development, production, dependencies, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, react-scripts@5.0.1 (+30 more)

### Community 2 - "lib.js"
Cohesion: 0.10
Nodes (53): AsyncView(), Chart(), niceStep(), PAD, Donut(), CashCharts(), ChangeHint(), useAsync() (+45 more)

### Community 3 - "Icon"
Cohesion: 0.13
Nodes (23): ActionMenu(), Icon(), decimal(), MovementForm(), TYPES, SelectField(), UserForm(), formatArea() (+15 more)

### Community 4 - "App.js"
Cohesion: 0.08
Nodes (49): react-router-dom, App(), handleLogout(), handleUserChange(), Layout(), NAV, ROLE_NAMES, root (+41 more)

### Community 5 - "PropertyForm.js"
Cohesion: 0.13
Nodes (25): decimal(), digits(), EMPTY, isLocalPreview(), money(), OPERATION_KEYS, OPERATIONS, PHOTO_TYPES (+17 more)

### Community 6 - "DealForm.js"
Cohesion: 0.15
Nodes (18): DealForm(), chooseOperation(), chooseProperty(), handleSubmit(), toPayload(), decimal(), DEFAULT_RATE, digits() (+10 more)

### Community 7 - "advisor.js"
Cohesion: 0.15
Nodes (21): DEFAULTS, LocationField(), choose(), onKeyDown(), settle(), Harness(), findLocation(), normalizeText() (+13 more)

### Community 9 - "manifest.json"
Cohesion: 0.25
Nodes (7): background_color, display, icons, name, short_name, start_url, theme_color

## Knowledge Gaps
- **2 isolated node(s):** `react-app`, `react-app/jest`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 87 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Icon` to `package.json`, `lib.js`, `Icon`, `App.js`, `PropertyForm.js`, `DealForm.js`, `advisor.js`?**
  _High betweenness centrality (0.138) - this node is a cross-community bridge._
- **What connects `react-app`, `react-app/jest` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Icon` be split into smaller, more focused modules?**
  _Cohesion score 0.0806697108066971 - nodes in this community are weakly interconnected._
- **Why does `Icon()` connect `Icon` to `Icon`, `lib.js`, `App.js`, `PropertyForm.js`, `DealForm.js`, `advisor.js`?**
  _High betweenness centrality (0.118) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.056910569105691054 - nodes in this community are weakly interconnected._
- **Why does `@testing-library/react` connect `package.json` to `Icon`, `lib.js`, `Icon`, `App.js`, `PropertyForm.js`, `advisor.js`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `lib.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1010351966873706 - nodes in this community are weakly interconnected._