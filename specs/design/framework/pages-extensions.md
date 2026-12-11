# Pages: extensions, add-ons and search

**Proposed 2026-12-09.** The direction was agreed with the user in the bpmnServer4 session and handed over from
there. It covers `@omnibuilder/pages` (`mdex/packages/pages`).

**Proof of concept, built 2026-12-09 in `@omnibuilder/pages` 0.12.0** (the user: "we need proof of concept in our demo,
extended search panel, a gantt chart panel, a kanban"):

- **Core 1, panel types:** the `Extensions` registry, with the built-ins in it, read by the page, the page check and
  the designer's panel editor; and an error boundary per panel. A type declares its `options`, which the panel editor
  offers and the page check checks (0.12.1). For now an option is a `field` only, not a full JSON Schema. Controls, templates, custom pages and add-ons are not
  registered yet.
- **Search 1, in part:** the Filter panel's quick search (`search`), chips (`chips`), More ▾ (`more`), and what is set
  shown as chips with ×. Date ranges are still a from filter and a to filter; "mine" and "overdue only" are not built.
- **Help, the first add-on (0.14.0; one "?" per panel since 0.17.3):** the model's descriptions as one "?" on each
  panel's title bar, its note the entity's description, then each described field the panel shows. Not beside each
  field (too many, Ralph 2026-12-10); a panel with nothing described has none. On by default; a page turns it off with
  `"addons": { "help": false }`. The add-on contract (targets, places, its own storage, the designer turning it on) is
  not built: Help is built in, and it reads the model, not a store.
- **A Chart panel, built in (0.13.0):** records by a field, counted or totalled, bar or pie, the person switching.
  It is core, not an extension: a chart knows no domain.
- **Search 6, as a registered type, not a List option:** the demo's Kanban, `Board`. It and the Gantt chart, `Gantt`,
  are the demo's own types (`apps/pages-demo/app/frontend/src/extensions/`), on three pages of its own: Work board,
  Staffing, Project plan. Once they have been tried, decide whether Board becomes core (as List's `display: 'board'`)
  and whether Gantt does too.

**Taken over by the bpmnServer4 session (2026-12-09)** to build what OWF needs, in the build order below: step 2, then
step 4, then the rest of step 1.

- **Step 2, built in 0.15.0: context values (2a) and paged reads (2b).** Decided while building:
  - **A plain value** is `context.<name>: { value: 'string' | 'date' | 'number' | 'range' | [its values] }`. Any panel
    sets it with `page.set(name, value)`; a list of values refuses any other. A `where` uses it as `'{name}'`: equal,
    or for a range `"from..to"`, either end open. **Empty, it is no condition**, so the panel shows everything; with
    `required: true` the panel shows nothing until it is set. It is kept in the address like a choice. A panel can't
    `choose` a plain value.
  - **A paged panel** says `read: { pageSize }` (a List or a registered type that draws records; not a Detail, not a
    list of items). **Any source can be paged:** when the source can't page (no `readPage`, or no
    `capabilities.page`), the whole list is read once, as before, and paged in the browser. When it can, the page is
    read from it: `readPage(from, { offset, limit, filters, search, sort })` → `{ rows, total }`.
  - **The source gets only what its `capabilities` name** (`sort`, `search`, `filters: [ops]`). The rest is applied
    in the browser to the page it returned: the page then holds fewer rows than its size, and `total` is the source's.
    The `where`, the filters that apply, the quick search and the list's own search box all go the same way.
  - **Sorting moved from the List into the orchestrator** (`view(name, term, sort)`), so a paged list is sorted before
    it is cut, by its source when it can. A view without a term or sort uses the panel's last one, so a title bar's
    count is the same page, not another read. The title bar counts all the records (`total`), not the page.
  - **A change in a paged panel goes into the page's draft and its one Save**, kept by record: a change on page 1 is
    kept while page 2 is shown, drawn again when page 1 comes back, and saved. A Save reads the pages shown again
    before it finishes, so the list never shows the page from before the Save.
  - **A chosen record that is not on the page shown** (an address `?case=<id>`, or paging away from it) stays chosen
    and is read alone (`readOne(from, id)`), so its Detail still shows it. The list is not moved to its page.
    Nothing chosen: the first record once the page has come.
  - **A page the source refuses with 403** hides the panel, as a list the page's one read is refused does.
  - **The runtime doesn't page yet**: `GET /api/<Entity>` takes no offset, limit, sort or search, so `RuntimeSource`
    declares no capabilities and its paged panels are paged in the browser. Paging in the runtime is still to do.
  - `pageQuery(records, query)` (`sources.js`) answers a page query over records in memory, for a source that holds
    them (the sample's, with `paged: { lists }`).
- **Step 4, built in 0.16.0: operation input forms (2c) and authorization from the application (2d).** Decided while
  building:
  - **The inputs are the model's**: an operation's `inputs: [{ name, property?, required?, title? }]`, from the
    runtime's `inputs` (the attributes it takes, required as the attribute is). Each field is drawn by its
    property's control with its choices (the page's lookups, an enum's values), filled from the record.
  - **Checked before it is sent**: required, a number, a date, one of the choices. `run()` refuses what doesn't pass and
    sends nothing; the server still validates.
  - **The form opens in the Detail**, under its actions; an operation with inputs is a button marked "…". It closes
    when the operation is done. An operation with no inputs runs at once, as before.
  - **An application's own form** is registered beside panel types: `Extensions … forms: [{ operation, Component }]`,
    given `{ page, form, record, submit, cancel }`. Its `submit` still checks and runs.
  - **`authorize({ roles, entity, operation, record }, byModel)`** returns `true`/`false` or `{ ok, why }`. It is given
    the model's answer, so it can narrow or widen. It decides per operation and, where there is a record, per record:
    a Detail's rights and actions, each list row's edit and remove, and `edit`, `remove` and `run`. Its `why` is the
    page's message. Without it, the model's roles decide.
- **The rest of step 1, built in 0.17.0: controls, List hooks, ownData, templates, pages of the application's own.**
  Decided while building:
  - **Controls** are registered with `{ name, title, accepts?, default?, View, Editor? }`. The eight built-ins are in
    the registry, so an application's panel can draw any field as the framework does. `accepts` matches the property's
    kind, role, type, or the control the model gives it. A page names another control per field (`select[].control`),
    and the check refuses one that doesn't accept it. `default: true` makes an application's control the default for
    what it accepts. With no `Editor`, the field is shown read only.
  - **List hooks** are panel options, not a new type: `toolbar` and `rowActions` (operations, each row its own through
    `authorize`, a form opened above the list for one with inputs) and `empty`. `cell` is the per-column `control`; a
    function there is not JSON, so it isn't offered.
  - **`ownData: true`** on a panel type: the page reads nothing for it and checks no data for it. It is always drawn.
  - **Templates:** the dashboards and the profiles are the built-in templates. `RuntimeApp` asks the registry, built-ins
    first. **Pages of the application's own** are `{ id, title, roles?, Component }`, in the same menu and shell, with no
    designer. The Workbench still names the two generators itself: to change when the Workbench is next touched.

## The rule

The framework stays **domain-free**. Anything that knows a domain is an extension, not built in: OWF's BPMN diagram and
modeler, its timeline, the HR demo's own pages. The **layout model stays fixed**: one split tree (`docs/layout.md`;
OWF B59). What goes inside its blocks is open.

Each piece below is marked:

- **core**: in `@omnibuilder/pages`, used by every application;
- **add-on**: optional, turned on per page or panel. An add-on keeps its own storage and is never part of the page's
  data or its Save.

Where a piece takes an OWF decision, it cites it. The decisions are in bpmnServer4 `docs/design/pages-decisions.md` (T, K,
B and P numbers) and `docs/design/ui-3.9.md` ("Cases").

## What exists today (0.11.0)

| Area | Today | Closed where |
|---|---|---|
| Panel types | List, Detail, Measures, Filter | `PANELS` in `src/react/panels.jsx`; `PANEL_TYPES` in `src/check.js`; `TYPE_LABEL` in `PanelEditor.jsx` |
| Controls | text, title, badge, date, number, contact, checkbox, link, chosen by the property's role | `ROLE` and `controlFor` in `src/controls.js`; the `switch` in `Field.jsx` |
| Pages | written (`ui.json` `pages`), or generated by `ProfilePages` and `DashboardPages`; saved layouts (`ui.json` `layouts`, the designer) | the two generators are called by name in `RuntimeApp.jsx` and the Workbench's `AppMetaService` |
| Context | chosen records (`page.context`), and filter values since 0.10.0 (the Filter panel), both kept in the address | `src/orchestrator.js` |
| Reads | one read per page; a list refused with 403 hides its panels | `RuntimeSource.read` |
| Operations | create, update, remove and the model's other operations, sent with the page's one Save or at once; none asks for input | `orchestrator.js` `save`, `run` |
| Authorization | the model's roles per operation; the super-user role (`AUTH_SUPER_USER_ROLE`) passes them all; the server decides | `Page.jsx` roles; [super-user.md](super-user.md) |
| A person's own view | layout sizes, folds and columns, kept in the browser | `src/react/panelView.js` |
| Help | the page catalog from the model and specs | `@omnibuilder/help` `PageCatalog` |

So part of the search work is done: plain values in the context (core 2a) and the first piece of OWF search (filters kept in
the address).

---

## Core 1: three extension points

All three are registered the same way: one **extension** object passed once, or exported by a package.

```js
import { Extensions } from '@omnibuilder/pages';
Extensions.shared.add({ controls: [...], panels: [...], templates: [...], pages: [...], addons: [...] });
```

`Extensions` is one class. It holds the registries, and the built-ins are registered through it the same way as
anyone's. No part of the framework keeps its own fixed list: `PANELS`, `PANEL_TYPES`, `TYPE_LABEL`, `ROLE` and the `Field`
switch all read the registry instead. A second registration under the same name is an error, unless it says `replaces`.

### 1. Controls (not built yet)

A control draws one field. Each is registered as:

```js
{ name: 'avatar', title: 'Avatar',
  accepts: { kinds: ['attribute'], roles: ['contact'], types: ['string'] },  // which fields it may draw
  View,            // ({ field, value, record }) => element
  Editor }         // ({ field, value, onChange, record }) => element; absent: read only
```

- **The model picks the default control**, as today: the role, the values, a relationship. The built-ins become
  registered controls, and `controlFor` asks the registry which control accepts the field.
- **A page may name another control** per field: `{ field: 'photo', control: 'avatar' }`. The page check refuses a control
  that does not accept the field's kind, role or type.

### 2. Panel types

A panel type is a component in a block. Each is registered as:

```js
{ type: 'Diagram', title: 'Diagram',
  options: { /* JSON Schema of the panel's own options */ },
  needs: { entity: true, context: ['model'] },   // what the page must give it
  Component }      // ({ page, name, spec, model }): the same props as List and Detail
```

- **The framework gives the block**: the title bar, fold, maximize, height, placement, the person's layout, the role
  checks, and the page's one Save. A panel type draws only what is inside its block (OWF B2, B10, B19, P1).
- **The page check reads `options`.** It refuses an unknown type and options its schema does not allow. The
  designer's panel editor builds its form from the same schema; the editor's hand-written sections stay only for the
  built-ins.
- **`ui.schema.json` (runtime)** must accept any panel type name. The check, which knows the registry, does the rest.
- **List and Detail get hooks**, so that a new type can often be configuration alone, for example "List with changes":
  - `cell`: a column drawn its own way, by a registered control or a function;
  - `rowActions`: operations on a row;
  - `toolbar`: buttons above the list;
  - `empty`: the message when there is nothing to show.
- **A wrapper panel** hands a `<div>` to existing code that draws for itself. OWF's bpmn-js is the example:
  - a click on an element sets a plain value in the context (core 2a), which other panels' `where` can use;
  - an edit in the modeler is an edit of the model record's XML in the page's draft, so the one Save sends it.
- **Data comes through the page**: one read and one Save. A panel may fetch its own data, but then its changes are not
  part of the page's Save. Its registration says so (`ownData: true`), and the page says nothing is pending for it.

### 3. Pages

A page is one of three kinds:

- **written**: JSON in `ui.json`, as today;
- **generated**: a **template** registered from outside, `{ name, pages(model, ui) }`. `ProfilePages` and
  `DashboardPages` become the two built-in templates, and the runtime app and the Workbench ask the registry instead
  of naming them;
- **custom**: the application's own component at its route, `{ id, route, title, roles, Component }`. It is drawn inside
  the same shell and navigation and is listed in the catalog, but it has no designer.

### Isolation and checking

- **An error boundary per block**: a failing panel shows its error in its block, and the page keeps working.
- **The page check** (`check.js`) checks every registered piece: types, options, controls, needs. The designer shows the
  problems as today.

---

## Core 2: five things found by mapping OWF's pages

Each extends something that already exists rather than adding a new idea. The HR demo needs the first four too.

**a. Plain values in the context.** These are filters, a status, a date range, or a diagram element's id. *Built in
0.15.0* (above); filter values since 0.10.0. As planned:

- `page.context.<name>` may declare a plain value, `{ value: 'string' | 'date' | 'range' | <enum> }`;
- any panel may set one (`page.set(name, value)`), not only Filter;
- `where` may use it: `{ status: '{status}' }`.

**b. Per-panel, paged reads** (*built in 0.15.0*, above). The one-read page stays the default. A panel may instead say `read: { pageSize: 50 }`. Its
source then reads it apart, a page at a time, sorted and searched where it is (OWF K2: "only the list scrolls, a page at
a time").

- **The source declares what it can do**: `capabilities: { page, sort, search, filters: [ops] }`. Filters it cannot apply
  run in the browser, on what it returned (search item 7).
- **A change in a paged panel still goes into the page's draft and its one Save.** The draft is already kept by record,
  not by panel. A test proves it: change a record on page 1, page to 2, come back, Save.

**c. Operations that ask for input** (*built in 0.16.0*, above). Some operations need a form or dialog first: Transfer in the HR demo, or Start or
Complete with a form in OWF (T16, T24).

- The operation's **input** comes from the model: its parameters in the capability design.
- A dialog drawn with the registered controls asks for it, and the input is **checked before it is sent**: required
  fields and types. The server still validates.
- An application may register its own form for an operation, as OWF names "the application's own form".

**d. Authorization supplied by the application** (*built in 0.16.0*, above), `authorize({ roles, entity, operation, record })`, answering whether
this person may do this. The default is today's check: the model's roles per operation, with the super-user passing
everything. The UI only shows and hides; the server still decides (OWF B27, B32).

**e. Selection beyond records** is covered by (a): a diagram element, a lane or a date is a plain value.

---

## Search, carried over from OWF (core)

These build on the Filter panel (0.10.0) and core 2a and 2b.

1. **The Filter panel grows** (T3, K2):
   - one quick search across the list's text fields;
   - **chips** for a status or any choice, with × to remove;
   - the common filters up front, and **More ▾** for any field, each with an operator and a value;
   - date ranges, **mine**, and **overdue only** where the model has an owner or a due date;
   - **Reset**;
   - everything driven by the model's properties and kept in the address, as today.
2. **Views** (T1, T4, T5, T6): a named set of filters, sort, columns and layout.
   - **Default** can't be deleted.
   - A changed filter shows **(changed)**, with Save, Save as new and Revert, and there is a view editor.
   - This **merges with today's per-person state**: `panelView.js`'s layout and columns become part of a view.
   - Where views are kept is open (see below).
3. **Work queues** (T2): views made in advance by the application or the template, such as assigned to me, unassigned
   and overdue. A queue is a view the person can't delete.
4. **Shared and watched views** (T7, T8), through the Share and Watch add-ons.
5. **Ticked rows and bulk actions** (T10): a List option, `bulk: [operations]`. A bar shows how many rows are ticked and
   the actions, and the result says which rows were skipped and why.
6. **List | Board** (T11): the same rows as cards in lanes, by a status, a choice or an owner. Dragging a card runs the
   operation that changes the field (a transition), and says what it can't do. It is a List option, `display: 'board'`,
   with `lanes: <field>`, not a new panel type.
7. **Server or browser**: the source's `capabilities` (core 2b) decide where each filter is applied.

---

## Add-ons (optional, per page or panel)

### The contract

```js
{ name: 'annotations', title: 'Comments',
  targets: ['page', 'panel', 'record', 'field'],
  places: ['menu', 'mark', 'drawer'],
  Component,        // ({ target, place, person }) => element
  store }           // its own storage or service: never the page's data, never the page's Save
```

- **The target** is a page, a panel, a record (`{ entity, id }`, as OWF's collaboration takes `{ type, id }`, T22) or a
  field.
- **The places are ones the framework provides**: the block's or the page's … menu (P1, P7), a mark on a title bar, row or
  field (a count, a star: T13), a side drawer, or an overlay.
- **It is authorized the same way** (core 2d).
- **It is registered like panels**, and the designer lists add-ons to turn on per page or panel:
  `"addons": ["help", "annotations"]`.

### The add-ons

| Add-on | What | Start from |
|---|---|---|
| **Help** | a context-sensitive "?" on a page, panel or field, from the model's descriptions and the specs | `@omnibuilder/help` `PageCatalog` |
| **Annotations** | comments pinned to a page, panel, record or field, in threads, resolvable | OWF T15 (Discussion), T22 |
| **Share** | a link to exactly what is seen (the page, its choices, filters and view), or a read-only share to a person or group | OWF T7, T13 |
| **Bookmark, follow, watch** | be told when a record or a view's rows are new, changed or gone | OWF T7, T13, T22 |
| **Export** | the panel's rows as CSV or PDF | — |
| **History** | a record's changes | — |
| **Ask AI** | a question about this panel, with its data as context | — |
| **Application search** | one box for every entity the person may read, with results grouped by page | — |

**The overlap with the Workbench.** The Workbench's running-app integration ([running-app.md](../workbench/running-app.md))
plans annotations by page and panel id (step 5). There should be one annotation store, read by both the app's add-on
and the Workbench, rather than two. This is decided before the Annotations add-on is built.

---

## Build order

Each step has a sample extension and tests, and leaves the package working.

| Step | Builds | Sample | Done when |
|---|---|---|---|
| 1 ✔ 0.12.0–0.17.0 | `Extensions` with the five registries; the built-ins moved into it; the page check, the designer's panel editor and the runtime schema reading it; an error boundary per block | a `Rating` control and a `Note` panel type in `apps/pages-demo` | an extension adds a control and a panel type without touching the package, and the check and designer know them |
| 2 ✔ 0.15.0 | context values (2a, rest) and paged reads with source capabilities (2b) | a paged Work item list; a panel that sets a plain value | the draft-across-pages test passes |
| 3 | the Filter panel's quick search, chips and More ▾; views; work queues | Default and "Mine" views on the demo | (changed), Save, Save as new and Revert work; `panelView.js` state lives in the view |
| 4 ✔ 0.16.0 | operation input forms (2c); authorization supplied by the application (2d) | Transfer with its form | the input is checked before it is sent; an application's `authorize` hides what it refuses |
| 5 | the add-on contract; Help | Help on the demo | Help is turned on per page in the designer |
| 6 | Annotations and Share | after the store is decided with the Workbench | |

Bulk actions and List | Board come after step 3, when a user asks for them.

## Open questions

- **Where views are kept.** The person's own views could stay in the browser, as `panelView.js` does today, but shared views
  and work queues need the server. That could be `/meta/ui/views` beside `/meta/ui/layouts`, or each application's own
  store.
- **One annotation store** for the app's add-on and the Workbench (see above).
- **Who may make a view or a queue** for others: administrators, or anyone who may design (the designer today is open to
  anyone signed in).
- **OWF as a user.** OWF would join through an extension package: its model of cases, tasks and models, a source over
  `/api/v3`, and mostly wrapped panels. That isn't decided, and nothing above depends on it. `@omnibuilder/pages` is not on
  npm yet.
