# Graph Report - atlantis-dashboard  (2026-11-23)

## Corpus Check
- 81 files · ~38,874 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 18 file(s) not represented in the graph (top: .css 14, (none) 3, .ico 1)

## Summary
- 374 nodes · 1271 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8dd616c3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Icon
- package.json
- lib.js
- advisor.js
- App.js
- PropertyForm.js
- DealForm.js
- lib.js
- admin.js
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
9. `DealForm()` - 20 edges
10. `PropertyForm()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `Reglas` --references--> `DealForm()`  [INFERRED]
  src/styles/README.md → src/components/DealForm.js
- `Reglas` --references--> `ClientForm()`  [INFERRED]
  src/styles/README.md → src/components/ClientForm.js
- `Reglas` --references--> `MovementForm()`  [INFERRED]
  src/styles/README.md → src/components/MovementForm.js
- `Reglas` --references--> `UserForm()`  [INFERRED]
  src/styles/README.md → src/components/UserForm.js
- `UsersPage()` --indirect_call--> `getUsers()`  [INFERRED]
  src/pages/UsersPage.js → src/services/admin.js

## Import Cycles
- None detected.

## Communities (11 total, 1 thin omitted)

### Community 0 - "Icon"
Cohesion: 0.09
Nodes (33): react, ActionMenu(), ClientForm(), handleSubmit(), validate(), ConfirmDialog(), Icon(), PATHS (+25 more)

### Community 1 - "package.json"
Cohesion: 0.06
Nodes (37): browserslist, development, production, dependencies, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, react-scripts@5.0.1 (+29 more)

### Community 2 - "lib.js"
Cohesion: 0.10
Nodes (54): AsyncView(), Chart(), niceStep(), PAD, Donut(), CashCharts(), ChangeHint(), SelectField() (+46 more)

### Community 3 - "advisor.js"
Cohesion: 0.15
Nodes (22): propertyToForm(), thumb(), usePropertyActions(), done(), handleDeactivate(), handleEndRental(), withOwner(), withClient() (+14 more)

### Community 4 - "App.js"
Cohesion: 0.07
Nodes (59): react-router-dom, App(), handleLogout(), handleUserChange(), Layout(), NAV, ROLE_NAMES, root (+51 more)

### Community 5 - "PropertyForm.js"
Cohesion: 0.13
Nodes (25): decimal(), digits(), EMPTY, isLocalPreview(), money(), OPERATION_KEYS, OPERATIONS, PHOTO_TYPES (+17 more)

### Community 6 - "DealForm.js"
Cohesion: 0.15
Nodes (18): DealForm(), chooseOperation(), chooseProperty(), handleSubmit(), toPayload(), decimal(), DEFAULT_RATE, digits() (+10 more)

### Community 7 - "lib.js"
Cohesion: 0.31
Nodes (11): DEFAULTS, LocationField(), choose(), onKeyDown(), settle(), Harness(), findLocation(), normalizeText() (+3 more)

### Community 8 - "admin.js"
Cohesion: 0.22
Nodes (18): dealCaptador(), DealsPage(), done(), handleCancel(), STATE_BADGES, STATE_LABELS, HOUSE, USERS (+10 more)

### Community 9 - "manifest.json"
Cohesion: 0.25
Nodes (7): background_color, display, icons, name, short_name, start_url, theme_color

## Knowledge Gaps
- **2 isolated node(s):** `react-app`, `react-app/jest`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 85 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Icon` to `package.json`, `lib.js`, `advisor.js`, `App.js`, `PropertyForm.js`, `DealForm.js`, `lib.js`, `admin.js`?**
  _High betweenness centrality (0.139) - this node is a cross-community bridge._
- **What connects `react-app`, `react-app/jest` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Icon` be split into smaller, more focused modules?**
  _Cohesion score 0.09494949494949495 - nodes in this community are weakly interconnected._
- **Why does `Icon()` connect `Icon` to `lib.js`, `App.js`, `PropertyForm.js`, `DealForm.js`, `lib.js`, `admin.js`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06025641025641026 - nodes in this community are weakly interconnected._
- **Why does `@testing-library/react` connect `package.json` to `Icon`, `lib.js`, `advisor.js`, `App.js`, `PropertyForm.js`, `lib.js`, `admin.js`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Should `lib.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09898278560250391 - nodes in this community are weakly interconnected._