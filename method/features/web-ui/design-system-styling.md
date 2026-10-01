---
type: feature
id: design-system-styling
title: Design-system styling
origin: mde
impacts:
  - web-ui
default: n/a
---

# Design-system styling

## Purpose

Pages compose the project's shared design-system tokens/components rather than re-declaring
shell/button/badge/table styling inline — so pages are visually consistent by construction.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on web-ui

Styling follows `specs/design/ui-design-system.md`: pages compose shared tokens/components,
not page-level inline styling. `completion gate` checks this mechanically with
`verify-method-followed.mjs`: catalog/design-system stack agree, declared tokens/components
exist in source, governed page source does not replace shared composition with inline styles.
(The page's **composition** — its canvases and panels — is governed separately by the
[Page](../../metamodel/design/page.md) concept's composition model; this capability is about styling/visual composition, not page
structure.)

Unless the project explicitly declares another governed profile, [carbon-ui-profile](carbon-ui-profile.md) supplies
the standard components, patterns, states, accessibility guidance, and tokens. Project visual
references under `specs/design/` specialize the product presentation without replacing the
profile or the semantic Page Spec.

## Checks

- Does each page compose the design system's shared components/tokens rather than re-declaring
  styling inline (declared tokens/components exist in source; no inline-style replacement)?
  · evidence: `verify-method-followed.mjs` output + page source
  · when: static
