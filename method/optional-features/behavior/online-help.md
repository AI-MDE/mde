---
type: feature
kind: optional
id: online-help
name: Online Help
description: "The user guide beside each page: the page's section, with what the design says of the page for the user reading it."
scope: [application]
appliedIn: [requirements]
aliases: [page-help, contextual-help]
---

# Online Help

The user guide beside each page: the page's section, with what the design says of the page for the user reading it.

## Meaning

There is one user documentation: the [user guide](../../features/documentation/user-guide.md). Online help is a second way to read it. On the right of every page, a panel shows the guide's section for that page (anchored by the page's id in the page set) and, below it, what the design says of the page for the user reading it: the actions their roles let them take there, the fields and what each means, the rules those actions enforce with the message each refuses with, and where to go next. The guide is written once; the design's part is read from the design the application runs from, so it is never out of date. The panel follows the user from page to page.

## Parameters

| Parameter | Type | Default | Meaning |
|---|---|---|---|
| `open` | enum (wide, always, never) | `wide` | Whether the panel is open when a page first shows: on a wide screen only, always, or only when the user opens it. The user's choice is then remembered. |

## Realizations

- **mde-help**: `@omnibuilder/help`. The MDE runtime serves `/help/route?path=` from its loaded model; a NestJS application imports `HelpModule.forRoot({ project, auth })`; the pages add `<HelpPanel path={…} />` (or `useHelp`, in a panel of their own) once, in their layout.

An application chooses one, or its own, and records it in its catalog (`specs/design/catalog.json`).

## Constraints

- **Only what the user may do:** an action the user's roles do not grant is not in it; a page they may not open has no help for them; a link to such a page is left out.
- **From the design and the guide only:** nothing about a page is written in the frontend. A page's operations carry their titles in the design (compiled from the requirements), so its actions read as the business says them.
- **Never in the way:** a page with no help shows nothing; the panel can be closed, and stays as the user left it.

## Promises

Each is proven, on the application that applies this Feature, by a passing scenario tagged `@feature:online-help/<promise>`.

- `page-section-shown` A page's help shows its section of the user guide.
- `follows-the-page` Moving to another page shows that page's help.
- `only-what-you-may` A user is not shown an action their roles do not grant, or a page they may not open.
- `design-facts-match` The fields, actions and rules shown are the page's, as the design has them.

## Guidance

- **Requirements:** apply it in the Domain's `## Features`. The user guide ([user-guide](../../features/documentation/user-guide.md)) gives each designed page its section; the page set names the pages.
- **Design:** each operation a page offers has its `title` (and a rule its `text` and `message`), compiled from the requirements; the help shows them as they are.
- **Pages:** the layout has the panel on the right of the page's content, once.
