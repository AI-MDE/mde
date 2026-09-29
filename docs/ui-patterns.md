# UI Patterns Catalog

## Purpose

This catalog provides visual references for application design. Application Specs remain authoritative for business purpose, behavior, relationships, rules, and outcomes. Use these references when consistent with the selected Strategy and application design decisions.

The reference images are in [assets/ui-patterns](assets/ui-patterns/). A screenshot does not supply missing business behavior or require a particular implementation. The [design-system profile](ui-design-system.md) describes the existing Carbon profile; applicability depends on the application's architecture.

## Preferred page-pattern sandbox

### Search–Filter–List
Discover or narrow a collection and open a result. A selected row may reveal a compact Detail
panel; the full object opens on its separate Profile page.

- visual references: [search-results.png](assets/ui-patterns/search-results.png), optionally [split-master-detail.png](assets/ui-patterns/split-master-detail.png)
- typical panels: Search, Filter, List, optional Detail
- common relationships: Control, Selected

### Profile
One routable business object with identity/status header, Detail panels, dependent/related panels,
and scoped interactions. Profile is a page pattern, not a panel type.

- visual references: [detail-page.png](assets/ui-patterns/detail-page.png), [tabs-layout.png](assets/ui-patterns/tabs-layout.png)
- typical panels: Detail, child List, Info
- common relationships: Dependent, Reference

### Parent–Children
One parent context with dependent collections and child-scoped add/edit interactions.

- visual references: [detail-page.png](assets/ui-patterns/detail-page.png), [tabs-layout.png](assets/ui-patterns/tabs-layout.png), [form-page.png](assets/ui-patterns/form-page.png)
- typical panels: Detail, List/Grid/Tree, Form/Editor
- common relationships: Dependent, Compose

### Compare–Match
Present sources for human comparison and/or system-evaluated compatibility.

- visual references: [split-master-detail.png](assets/ui-patterns/split-master-detail.png), [approval-queue.png](assets/ui-patterns/approval-queue.png)
- typical panels: List, Detail, Comparison, MatchResult
- common relationships: Selected, Compare, Match, Compose

### Summary–Drilldown
Summaries or measures lead to their supporting collection and detail.

- visual references: [stat-cards.png](assets/ui-patterns/stat-cards.png), [search-results.png](assets/ui-patterns/search-results.png)
- typical panels: Summary, Chart, List, Detail
- common relationships: Aggregate, Selected

## Pattern-selection policy

1. Understand purpose, subject, primary transaction, entry context, and success outcome.
2. Choose one preferred page pattern.
3. Compose no more than two patterns unless the use case requires more.
4. Bind panels to business sources and declare semantic relationships.
5. Define each scoped interaction and its commit/abandon outcomes.
6. Use a custom pattern only when the preferred set cannot satisfy the documented task; record why.
7. Apply the design system in `ui-design-system.md`.

## Asset classification

| Asset | Classification | Semantic use |
|---|---|---|
| [search-results.png](assets/ui-patterns/search-results.png) | Page/layout reference | Search–Filter–List |
| [detail-page.png](assets/ui-patterns/detail-page.png) | Page reference | Profile |
| [split-master-detail.png](assets/ui-patterns/split-master-detail.png) | Layout reference | List with selected compact Detail |
| [form-page.png](assets/ui-patterns/form-page.png) | Interaction/panel reference | Create/edit scoped interaction |
| [approval-queue.png](assets/ui-patterns/approval-queue.png) | Page reference | Review list with scoped decision interaction |
| [stat-cards.png](assets/ui-patterns/stat-cards.png) | Panel/layout reference | Summary–Drilldown |
| [status-stepper.png](assets/ui-patterns/status-stepper.png) | Subpanel reference | State Transition: Current State, New State, Impact, Rules |
| [audit-trail.png](assets/ui-patterns/audit-trail.png) | Panel reference | Info/Metadata and history |
| [tabs-layout.png](assets/ui-patterns/tabs-layout.png) | Layout reference | Group related Profile/child panels |
| [breadcrumb-nav.png](assets/ui-patterns/breadcrumb-nav.png) | Navigation reference | Visible route/context hierarchy |
| [confirmation-dialog.png](assets/ui-patterns/confirmation-dialog.png) | Outcome-feedback reference | Confirmation before consequential commit |
| [notification-toast.png](assets/ui-patterns/notification-toast.png) | Outcome-feedback reference | Success/error feedback after an outcome |

## Panel rendering guidance

| MDE panel | Default rendering |
|---|---|
| Search / Filter | Carbon Search plus appropriate filtering controls |
| List / Grid | Carbon Data Table or Structured List |
| Tree | Carbon Tree View; Tree is not a canvas |
| Detail | Read-only or editable Carbon content/form composition |
| Form / Editor | Carbon Form controls within a scoped interaction |
| Summary | Tiles/structured content using governed tokens |
| Info | Read-only metadata supporting pane/popover |
| Comparison | Side-by-side or aligned attribute comparison |
| MatchResult | Status, score, gaps, conflicts, and eligibility explanation |
| StateTransition | Current State, New State, Impact, and Rules before commit |

## Canvas rendering guidance

- `Standard` / `MultiPanel` — ordinary application page/workspace.
- `Dashboard` — summaries, status, measures, and alerts.
- `Calendar` — objects positioned by date/time.
- `Timeline` — objects positioned on a time axis.
- `Kanban` — objects grouped by workflow state.
- `Map` — objects positioned geographically.
- `Diagram` — nodes and relationships.
- `Workflow` — stage/progress coordination.
- `Custom` — documented only when no governed canvas fits.

Specialized canvases use adapter-selected libraries while their controls, states, and surrounding
presentation follow the selected design system.
