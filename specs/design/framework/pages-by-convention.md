# Pages by convention

**Status:** partly built (2026-12-09, `@omnibuilder/pages` 0.2.0 in mdex, formerly `page-framework`, see "Built" below). The rest is
still proposed. This is the UI part of the thin-framework approach. The
framework (the MDE runtime and `@omnibuilder/pages`, open source) draws an application's pages from its
model. The AI recommends the navigation and the style, and writes only the exceptions, as subclasses
of the framework's page and panel classes.

**Why:** in the hr-runtime trial ([build cost](../tools/build-cost.md#the-hr-runtime-trial)) the
agent designed all 17 pages in `design.json`, then wrote them again by hand in React (1,110 lines).
The pages and their fixes cost about $7–8 of the $27.45. Thirteen of the 17 pages are generic
(lists, details, create forms); the other four need only their specific parts.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Who makes the pages | the framework, from the model, by convention | generic pages are written and tested once, in the framework, not per application |
| The main page kind | the **profile page**: one per root entity, with the list of its records, the selected record's details, and its children | one page instead of a list, a detail and a form for each entity, with the related records where they are used |
| Parent and child | **composition**, the relationship Kind the requirements already have | the term ABE (Aggregate Business Entity) was heavy; ABE is retired (decided 2026-12-01). One Entity type at every level, and ownership in the relationship |
| What the AI does | recommends the navigation and the style, for the user to approve; writes the exceptions | these are choices about this application; the rest follows from the model |
| What is stored | only **overrides** of the conventions, not every page | `design.json` stops repeating what the conventions give |

## The profile page

**Which entities have one.** A **root**: an entity that is not a composition child of another. A
composition child appears only inside its parent's profile.

**What it shows:**

- **The list** of the root's records, with search: its columns, and a default filter per role (for
  example "my team" for a manager).
- **The details** of the selected record, with its lifecycle actions.
- **Its children**, each in a section or a tab:
  - a **composition child** is listed and edited in place, and created with its parent filled in;
  - an **association or reference** is listed, and each record links to its own root's profile;
  - one level deep: a deeper record is reached through its own profile.

**What decides the actions.** They come from the authorization and the lifecycle:

- a child section shows "Add" only when the role may create it;
- a transition (Approve, Confirm) appears as a button only when the role may run it and the record's
  state allows it;
- a role that may not read a child does not see its section.

**What limits the rows.** The read restriction applies to the list and to every child section alike.

**The layout.** `page-framework`'s split tree: the list on the left, the details on the right, the
children as tabs below. On a narrow screen they stack. A person may resize and rearrange them, kept for
them, as OWF's pages allowed.

In HR, for example:

| Profile | Children |
|---|---|
| Employee | skills, project assignments, performance reviews, cases about them |
| Client | projects, contacts |
| Project | client contacts, confirmed assignments, assignment requests |
| Assignment request | its approvals, with the decide actions; the resulting assignment |
| Case | work items, comments, links |

## The other page kinds

| Kind | From | What the AI adds |
|---|---|---|
| **Landing page** per role | a dashboard when the role has success factors (one panel per factor: its measure against its target, leading to the records behind it); otherwise the launcher of its use cases | a measure no design condition can express (one that depends on today's date) |
| **Wizard** per use case with steps | the use case's steps: choose, enter, review, act, outcome | only logic the steps cannot say |
| **Login, the menu, the help panel** | the authentication, the navigation, the user guide | nothing |

These are the conventions of the Method's UI architecture (`method/architecture/ui.md`), restated in
terms of roots and composition. Applied by the framework, they are no longer instructions to the AI.

## What the AI recommends

Proposed with reasons, approved by the user, and stored as overrides:

1. **The navigation:**
   - the menu of each role, grouped and labelled in business terms;
   - each role's landing page;
   - which roots get a top-level entry.
2. **Each profile:**
   - the list's columns and its default filter per role;
   - the order of the children, which open first, and which are tabs and which inline.
3. **The style:** the design system and its theme (colours, density, type), and a few choices for
   the whole application, such as a table or cards for a list, and a form in a side panel or on a page.
4. **The exceptions:**
   - a dashboard measure;
   - a wizard step;
   - a custom child section, for example an Employee's allocation per day.

   Each is a subclass of a framework panel, or a setting on a page.

## The page catalog

**Decided 2026-12-09** with the product owner: one catalog of every page, like the yellow pages. A link never
names a page. It names an **object and a function**, and the catalog says which page performs it, for the person's
roles.

| | |
|---|---|
| **An entry** | `{ id, title, kind, roles, serves: [{ entity, function }], record, source }`: a page, what it does for which entity, who may see it, and the address parameter that chooses a record |
| **Functions** | `list`, `view`, `create`, `edit`, `delete`, and each operation by its name (`ship`) |
| **Kinds** | `profile` (a main entity's), `dashboard` (a designed one), `page` (one of the application's own) |
| **A link** | `{ entity, function, record? }`. The catalog resolves it to the first page that serves it and the person may see, and to its address (`?page=<id>&<record>=<id>`) |
| **Preference** | declared pages first, then profiles, then dashboards |

**Who makes it:**
- **The framework** makes the entries the conventions give, from the model: a profile per main entity (its
  functions, its operations, and its parts', which it edits in place), and a dashboard per designed dashboard.
  They always match the model.
- **The AI declares the rest**, in `specs/design/ui.json`'s `pages`: the application's own pages, with what they
  serve and for whom. A declared page that serves a function a profile also serves wins. The declaration is its
  recommendation, for the user to approve, like the navigation.
- **One computation for all.** The runtime builds the catalog (`PageCatalog`) and serves it with the design's
  pages at `GET /ui`. The pages use it for the menu and every link. `mde pages` writes the same catalog to
  `specs/design/page-catalog.json` (generated, never edited) for people and the AI to read before they link.

## What exists today

Read from the code on 2026-12-09 (mdex `main`, runtime 0.9.0). The `bpmn-integration` branch adds
only process mode, which is on hold.

- **Generic pages exist, inside one application.** hr-prototypex's `app/frontend/src/main.tsx`
  (Carbon) already draws:
  - a `List` and a `Table` per entity;
  - a `Profile`: a record's details, plus `Related` tables of the records that reference it;
  - a `Flow`: a two-step wizard, details then review and confirm;
  - the role dashboards and a role selector.

  They are driven by `app/shared/model.ts`, a hand-written copy of what the runtime's `GET /model`
  serves (fields, labels, routes, flows), with some cases hard-coded by entity name. They are the
  first draft of the framework's pages: moved out of the application, and driven by `GET /model`.
- **The runtime serves pages but does not draw them.** `http/PageServer.ts` serves the application's
  own `app/frontend/`, through Vite. The design's `pages` are read only by the help panel
  (`RuntimeHelp`) and by the browser steps (`testing/browser.ts`), whose five conventions are the
  pages' testable contract:
  1. sign in at `/login`, with a button per role;
  2. a page offers an action and has a route, as its design says;
  3. a field's label is its attribute's title;
  4. a button is named with its operation's title;
  5. a refusal is shown in `role="alert"`.
- **Relationships:**
  - `meta/relationships.ts` gives each parent a to-many relationship for every child that
    references it; that is the children of a profile.
  - Their Kind and cascade come only from the older Markdown requirement reader. A design's
    relationship has neither, so composition is lost.
  - A delete is always a restrict check: no cascade is applied.

## Built (2026-12-09)

In `@omnibuilder/pages` (mdex `packages/pages`, 0.2.0; it was `c:\mde\page-framework` 0.1.0), which the runtime's
starter uses (`@omnibuilder/runtime` 0.12.1):

- **`RuntimeModel`** reads the runtime's `GET /model`: properties and their controls, read-only
  fields, operations with their roles, and the relationships with their Kind.
- **`ProfilePages`** gives a profile page for each root, by convention:
  - the list (it chooses the record);
  - the details (edited where the person may, with the transitions and custom operations as actions);
  - the children below, as tabs. Composition children are edited in place, added with their parent
    filled in, and removed; associations are listed.

  hr-runtime's 13 profiles pass the framework's own `checkPage`.
- **`RuntimeSource`** is the runtime's one REST API as the source.
- **`RuntimeApp`** draws the whole application: a menu of the profiles the role may read, and roles
  from `/auth/me`, or from `?role=` when there are no logins.
- **Lookups keep the id and show the label.**
- `mde init --stack mde-runtime` writes `main.tsx` as `<RuntimeApp />`.

Then (`@omnibuilder/pages` 0.3.0, `@omnibuilder/runtime` 0.13.2):

- **Dashboards by convention:** a designed page of kind `dashboard` with its `measures` is drawn as a
  `Measures` panel per entity, for the page's roles. A measure is a count, sum, average, least or most,
  over the records meeting its condition, in all or by a field.
- **The application's UI choices, `specs/design/ui.json`**, served with the design's pages at `GET /ui`:
  - `style`: an accent and a density;
  - `navigation`: per role, a landing page and a menu;
  - `profiles`: overrides (`omit`, `columns`, `hidden`, `children`, `tabs`).

  The AI's navigation and style recommendation is this file, for the user to approve (the guide, mdex
  `docs/building-an-application.md`, says how).

Not built yet:

- **wizards by convention**, from a use case's steps; a step-by-step flow is still a page of the
  application's own;
- **a measure no design condition can say** (one that depends on today's date) is still a page of the
  application's own;
- **a design system:** the style is an accent and a density over the framework's own `page.css`;
- **`?include=`:** a profile reads each list it shows whole;
- **a link** from an association's record to its own profile;
- **the browser steps' five conventions**, unchecked on these pages.

## What it needs

**The design.** A relationship gains its **Kind** (`composition`, `association` or `reference`),
compiled from the requirements' Relationships table. Today the design keeps only the foreign key and
`onDelete`, so composition is lost. The overrides get a format, with the navigation in one file.

**The runtime:**

- deleting a parent applies its compositions' cascade (today the cascade is not applied);
- a composition child is authorized through its parent, unless the authorization says otherwise;
- `?include=` reads a profile with its children in one request (on the runtime's roadmap).

**The pages package** (hr-prototypex's generic pages, moved into the framework, with
`page-framework`'s layout tree):

- reads the runtime's model (`GET /model`) and the overrides, instead of a hand-written copy (hr-prototypex's `shared/model.ts`) or `page-framework`'s own `model.json`;
- keeps the browser steps' five conventions, so the runtime's browser scenarios run on its pages unchanged;
- draws the page kinds;
- offers the base classes to subclass: profile, list, detail, child section, dashboard tile, wizard
  step.

**The Method:**

- finish retiring ABE: `metamodel/requirements/model/abe.md`, the ABE Feature, and the checks;
- restate `architecture/ui.md` in roots and composition;
- a one-page guide to building on the framework, so the agent does not read its source. Reading the
  source was the largest cost of the trial.

## Expected effect

An estimate, to be measured by re-running the hr-runtime trial:

- the pages' cost falls from about $7–8 to about $1 (the recommendation and four exceptions);
- the page entries disappear from the hand-written design;
- most UI tests move into the framework.

## Open decisions

1. The default design system: Carbon, a neutral theme, or a choice at `mde init`.
2. ~~Where the navigation and the overrides live.~~ **Decided 2026-12-09:** one file per application,
   `specs/design/ui.json` (style, navigation, profiles). The design is what the runtime reads, and one
   file is the simplest to recommend and to approve.
3. ~~Where a page designed in the running application is saved, and who may design.~~ **Decided 2026-12-09:**
   in `specs/design/ui.json` under `layouts`, and anyone signed in
   ([runtime schemas](runtime-schemas.md#the-ui-schema)).
4. Whether the profile replaces the separate list and detail pages everywhere, or is the default with
   list and detail pages still available as overrides.

## What a role may not read

A page reads every list its panels and lookups name. A list the person's roles may not read is refused by the runtime
(403); the page leaves it out, hides its panels, and draws the rest (`@omnibuilder/pages` 0.8.1). The runtime is the
authority, so an application's own authorizer is followed too. An HR administrator's Employee profile, for example,
has no Performance reviews panel, because only a people manager may read them. A lookup refused leaves its references
shown by their value. Any other failure of a read still fails the page.

## Search and filters

**Decided 2026-12-09.** The two are different jobs, so they are different things:

- **Search stays in the list.** A list's `search` names the fields its box looks in. Typing narrows that list's rows
  as read: nothing is sent, nothing else on the page changes, nothing goes into the address.
- **Filters are a panel of their own: `Filter`.** Criteria that shape the page (status is Open, started after a
  date, of a department). They narrow every panel they apply to, are kept in the address (`?status=Open`, so a
  filtered page can be linked and survives back and forward), and are placed, folded and designed like any panel.

### The Filter panel

```json
"order-filter": {
  "type": "Filter", "entity": "Order", "title": "Filter",
  "filters": [
    { "name": "status", "field": "status", "property": "status", "title": "Status", "op": "equals" },
    { "name": "placedFrom", "field": "placed", "property": "placed", "title": "Placed from", "op": "from" }
  ],
  "applies": ["order-list"]
}
```

- **`filters`**: each one a criterion. `name` is its key in the address (by default its `field`); `field` is the
  data field it tests; `property` is the model's, which gives its control (a choice for an enum, a status or a
  reference; a date or number input; text otherwise); `op` is how it tests:
  - `equals` (the default): the field is the value (one of the values, for a list field);
  - `contains`: the field's text holds the value, any case;
  - `from` / `to`: the field is at least / at most the value (dates and numbers);
  - `in`: the field is one of the values, comma-separated.
- **Empty means no condition.** A filter with no value narrows nothing (unlike a choice, where no record chosen means
  the panels that depend on it have nothing to show).
- **`applies`**: the panels it narrows (lists and measures). By default, every List and Measures panel of its entity.
- **Its values** are page context, as a choice is: kept in the address, given to back and forward, never saved.
  The orchestrator's `filter(name, value)` sets one; a Clear button empties them all.
- **What it narrows is what is shown, not what is read.** The page still reads each list whole; filtering on the
  server (`GET /api/<Entity>?status=Open`) is a later step, for large lists.
- **A chosen record the filter leaves out** stays chosen; its details stay shown until another is chosen.

### By convention

A profile page gets a Filter panel above its list when the list has something to filter by: its enum and status
fields and its references, among the list's columns, up to three, each `equals`. An entity with none of them has
only the search box. The application overrides it in `ui.json` (`profiles.<Entity>.filters`: the fields, or `[]` for
none).

### Checked

A Filter panel's check: it has filters; each names a property of its entity and a known `op`; names are unique and
not the page's context names (a choice); each panel in `applies` exists. It reads no data of its own.
