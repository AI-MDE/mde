# UI Design System Profile

## Selected profile

**IBM Carbon Design System** is the default Web UI profile for this project. Page Specs remain
technology-independent; the stack adapter maps semantic panels and actions to concrete Carbon
packages and components.

For React, use compatible versions of:

- `@carbon/react`
- `@carbon/icons-react`

Record exact versions in the project's technology/dependency specification.

## Authoritative sources

- Components: https://carbondesignsystem.com/components/overview/components/
- Patterns: https://carbondesignsystem.com/patterns/overview/
- Search: https://v10.carbondesignsystem.com/patterns/search-pattern/
- Filtering: https://v10.carbondesignsystem.com/patterns/filtering/
- Data Table: https://carbondesignsystem.com/components/data-table/usage/
- Tree View: https://carbondesignsystem.com/components/tree-view/usage/
- Forms: https://carbondesignsystem.com/patterns/forms-pattern/
- Buttons: https://carbondesignsystem.com/components/button/usage/
- Themes: https://carbondesignsystem.com/elements/themes/overview/
- Empty states: https://carbondesignsystem.com/patterns/empty-states-pattern/

These references supply standard component anatomy, interaction behavior, accessibility, states,
action hierarchy, and tokens. MDE supplies business bindings, relationships, panel actions,
terminal scope, rules, and business results.

## Semantic component mapping

| MDE concept | Carbon implementation source |
|---|---|
| Search panel | Search component/pattern |
| Filter panel | Filtering pattern plus input components |
| List/Grid panel | Data Table or Structured List |
| Tree panel | Tree View |
| Detail panel | Structured content composed for the Page Spec |
| Form/Editor panel | Form and input components |
| Info/Metadata panel | Structured List, Tag, tooltip/popover, or supporting pane |
| Comparison/MatchResult | Grid/structured content plus status and notification components |
| StateTransition | Form/status/notification composition showing Current, New, Impact, Rules |
| Panel actions and terminal scope | Carbon action hierarchy and feedback components |

## Theme and styling rules

- Use Carbon themes and role-based tokens; do not hardcode page-local colors, spacing, typography,
  focus behavior, or component states.
- Brand customization changes token values and approved assets, not component semantics.
- Use one primary action within each active panel context; other actions receive appropriate
  lower emphasis.
- Use the profile's loading, empty, validation, error, disabled, read-only, and success treatment.
- Preserve keyboard operation, focus visibility, labels, descriptions, and accessible status/error
  announcements supplied by the components.
- Existing PNG files are composition references. Do not reproduce their former Tailwind styling
  when Carbon supplies the governed implementation.

## Specialized canvases

Calendar, Map, Timeline, Diagram, and Kanban may require external adapter libraries. The adapter
must document the package, bind it to the Page Spec's source/relationships, and style its shell,
controls, states, and actions consistently with Carbon.

## Project override

A project may replace Carbon only by explicitly declaring another governed UI profile with:

- component and pattern catalog;
- accessibility and state behavior;
- theme/token rules;
- mappings for every MDE panel and panel action used by the project;
- compatible technology adapter and package versions.
