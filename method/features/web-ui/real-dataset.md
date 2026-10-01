---
type: feature
id: real-dataset
title: Connected data presentation
origin: mde
impacts:
  - web-ui
default: n/a
---

# Connected data presentation

## Purpose

Render the scoped actual dataset and operation results rather than decorative placeholders.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on web-ui

Read records through the selected application data source. Use connected fictional sample data for development/prototypes and authorized operational data where appropriate. Display meaningful labels and relations; filtering, paging and updates must operate on the returned data and observable state. Explicitly chosen substitutes are visible and cannot prove the real backend works.

## Checks

- Are rendered records traceable to the selected data source?
- Do relationships and labels agree with the model?
- Do interactions produce actual data effects rather than canned screen swaps?
