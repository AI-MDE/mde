---
type: concept-type
title: Annotation
description: A note the user attaches to a document or a page element in the Workbench, for the agent to act on.
icon: 📌
---

# Annotation

A note the user attaches in the Workbench: to a document, a section of it, or an element of the running application's page; or a note a person sends from the running application itself (its Share component, on the MDE runtime), which is appended to the same file. Annotations are how the user asks for a change in context. How the agent responds to one is in the [Guided Strategy](../../../strategy/guided.md#review).

## Location

`work/notes/annotations.jsonl` (notes on documents) and `work/notes/page-annotations.jsonl` (notes on page elements), one JSON object per line, written by the Workbench.

## Structure

Each entry:

- **id** — a stable id.
- **pagePath** — the document or page it is attached to.
- **target** — what it points at: a selector and the text or element it matched.
- **note** — the user's request or remark.
- **screenshot** — an optional image of the target.
- **done** and **destination** — whether it was handled, and where the change went.
- **createdAt** — when it was made.
- **from** — when the running application sent it (its Share component's *Send to the agent*): the application, the note thread, the record it is on and who wrote it. The person who sent it reads the answer in the application.
- **answer** — written by the agent when it marks one with **from** done: what it did or why not, in a sentence or two for the person who asked. It comes back to them as a reply in the note, authored *AI*.
