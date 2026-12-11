---
type: design
title: How the pages come about — who does what, on the MDE runtime
status: current (2026-12-10; UI framework 0.20.0, Method 0.7.10)
---

# How the pages come about

The companion of [how agents get their instructions](agent-sequence-flow.md), for the pages. It covers the `mde-runtime`
stacks (the application on MDX), whose pages are drawn by **the UI framework** (`@omnibuilder/pages`).

## In one sentence

**The agent writes files describing the application; the UI framework, running in the browser, builds every page from
those files each time it opens; the user rearranges pages in the designer, which saves them.** Nothing generates page
code, and no script runs to make pages.

## The three actors

| Actor | When | What it does | What it writes |
|---|---|---|---|
| **The agent** | Before the application runs, at the Method's steps (below) | Decides what the application is, and what the pages leave open | `specs/design/capabilities/*/design.json` (entities, attributes, relationships, rules); `specs/design/authorization.json` (who may do what); `specs/design/ui.json` (menus, adjustments, dashboards, pages of the application's own); `specs/design/page-set.md` (the plan, for the user to approve) |
| **The UI framework** | Every time a page opens, in the browser | Reads the files above from the running application (`/model`, `/meta`, `/meta/ui`) and builds the page there and then | Nothing: the pages are rebuilt each time from what the files say now |
| **The user** | While using the application | Rearranges a page in the designer: panels moved, added or removed, columns, sizes | That page's layout, saved in `ui.json` (`layouts`), for everyone |

## The two ways a page is loaded

| | **1. The default page** | **2. A full page spec** |
|---|---|---|
| **What is given** | An entity, nothing more | The whole page: its panels, what each shows, its layout |
| **Who builds it** | The UI framework, by its rules (below) | Whoever wrote the spec; the framework draws exactly that |
| **Adjusted by** | A few lines in `ui.json` (`profiles.<Entity>`): columns, filters, hidden fields, children, tree or list, icon | — |
| **Comes from** | Every root entity, automatically | The **user**, saving a page in the designer (it then replaces that default); or the **agent**, writing a page of the application's own (`ui.json` `pages`), today only where a default can't serve |

Most pages start as 1; a page becomes 2 when the user or the agent takes it over.

## The UI framework's rules for a default page

Written once, in the framework's code, the same for every application ([pages-by-convention](../design/framework/pages-by-convention.md)):

| Rule | Where in the code |
|---|---|
| **Which entities have a page:** every **root** entity. A **composition part** (an order's lines) has no page and no menu entry: it is shown and edited only inside its parent's page. An **association** (an employee's assignments) has its own page *and* a table on the other's page | `ProfilePages.roots()` |
| **The list** (left): the label first, then up to 5 attributes a person reads; a search over them; **a tree instead** when the records nest under a parent of their own kind (`hierarchy`, or a reference to itself) | `ProfilePages`, `TreePanel` |
| **The filters** (above the list): its choice columns (a status, an enum, a reference), up to 3 | `ProfilePages` |
| **The chosen record** (right): every attribute but the key, editable where the role may update; the **system fields** (a generated key, audit times, a version) never editable, with a lock; its operations (transitions, custom ones) as buttons, a form when they take inputs | `ProfilePages`, `Detail` |
| **The records that refer to it** (below): one table each, as tabs when several; a composition's edited in place, an association's listed | `ProfilePages` |
| **Who sees and does what:** every page serves every role; what a person may do follows the authorization, per operation | the orchestrator |
| **The menu:** each role's from `ui.json` `navigation` (its landing page first), else its dashboards, then the profiles it may read | `RuntimeApp` |
| **A dashboard:** only one the agent declares in `ui.json` (a page of kind `dashboard` with its `measures`): a measures panel per entity | `DashboardPages` |
| **A link** names an entity and a function (open this record), never a page; the page catalog says which page does it for this person | `Navigation`, the page catalog (`/meta/ui/catalog`) |

## When the agent works on the pages

The Method's steps, and the files that instruct it:

| Step | What the agent does for the pages | Its instructions |
|---|---|---|
| **Requirements** | The entities, their attributes (with business names), relationships (composition or association decides whether a part gets its own page), rules, roles and use cases | `features/business-requirements/*` |
| **UI design** (Prototype step 3, the navigation; Guided, the UI design Target) | Plans the pages in `page-set.md`: each page's purpose, entity or use case, roles and links; each role's landing page and dashboard panels; the navigation diagram. **Writes the plan without seeing any page** | `targets/design/ui-design.md`; `features/ui-design/page-defaulting.md` (generic, for any stack: see the issues) |
| **The design** (Guided) | The capability designs the runtime runs: entities, attributes, relationships, Features, rules | `features/application-design/*` |
| **The pages** (Prototype step 4; Guided, the `mdex` Target) | Writes `ui.json`: each role's menu and landing page, profile adjustments, dashboards; a page of its own only where a default can't serve. Then the step is shown to the user | `strategy/prototype.md` step 4; `features/mdex/pages.md` (the framework's rules, as the agent should use them) |
| **Checks** | `mde verify`: the pages build (`mdex-app build`). The audit (a second agent): each planned page serves a real outcome, no unnecessary or duplicate pages | `features/mdex/pages.md`; `page-defaulting.md`'s audit |

## When the user works on the pages

- **Looks at them:** the step is shown (Prototype step 4), or at any time in the running application.
- **Rearranges a page in the designer:** saved in `ui.json` `layouts`, for everyone; that page is a full spec from then on.
- **Asks the agent for a change:**
  - a small one (a column, a filter, a hidden field, tree or list, a role's menu): a line in `ui.json`;
  - a different page altogether: the agent writes a full page spec;
  - a change of meaning (an attribute, a rule, a relationship): the design, which changes every page showing it.

## Known issues (to resolve)

1. **Two instructions that disagree.** The agent's UI design step follows `page-defaulting.md`, written for any stack:
   it says "a flow per use case", which the UI framework doesn't draw (an operation is a button or a form on the
   profile page), and "generate the page set", which on this stack the framework does. The framework's real rules
   reach the agent only at the build, in `features/mdex/pages.md`. Proposed: `page-defaulting.md` points to the
   framework's rules on `mde-runtime`, and drops "a flow per use case" unless a full page is planned for it.
2. **The agent never sees the drawn pages.** It plans `page-set.md` on paper; nothing makes it compare the plan with
   what the framework draws. Proposed: at the pages step, the agent reads the page catalog (`/meta/ui/catalog`)
   and, for each difference from the plan, adjusts `ui.json`, writes a full page, or records why the default is
   fine; the audit checks that comparison.
3. **The plan drifts from the pages.** When the user rearranges pages in the designer, `page-set.md` no longer says
   what is built, and nothing reconciles them. Proposed: a review that compares the plan with what is built, the
   user accepting or returning each difference.
4. **Layouts are the user's alone.** `features/mdex/pages.md` says layouts are "never written by the agent"; a user
   asking the agent to rearrange a page has no path but a full page spec. To decide: may the agent edit a layout
   when asked?
5. **"Only where needed."** The Method tells the agent to write a full page only where a default can't serve. A
   user's direct request overrides it, but the rule doesn't say so.
