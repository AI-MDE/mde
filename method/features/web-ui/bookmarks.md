---
type: feature
id: bookmarks
title: Bookmarks (a user's quick access to records)
origin: mde
impacts:
  - web-ui
  - api
  - persistence
---

# Bookmarks

## Purpose

Let a user mark the records they come back to, and reach them again from anywhere in the application. It realizes the `bookmark` aspect ([aspects](../../metamodel/aspects.json)): an entity that declares it can be bookmarked. Like [annotations](annotations.md), it is the same in every application, so it is delivered as a package with a front and a back half joined by the interface below; where MDE provides the package for the stack, install and mount it, otherwise implement the interface.

## Impact on web-ui

- **On the record.** The page of a record of a bookmarkable entity has a ☆ / ★ toggle by its title: ☆ adds it to the user's bookmarks, ★ removes it. Its state is the user's own.
- **My bookmarks.** The shell has a **Bookmarks** entry listing the user's bookmarks, newest first, each by its record's display label and entity, leading to the record's page. It can be filtered by entity.
- **A record that is gone or out of reach** stays in the list, marked as no longer available, until the user removes it; it is never silently dropped, and its label is not revealed to a user who can no longer see it.

## Impact on api

Mounted on the application's own API at `/api/bookmarks`, as the current user; bookmarks are always the current user's own:

| Request | Does |
|---|---|
| `GET /api/bookmarks` | the user's bookmarks, newest first: `[{ entity, recordId, label, available, createdAt }]` |
| `GET /api/bookmarks?entity=<Entity>&id=<id>` | whether this record is bookmarked |
| `PUT /api/bookmarks/<Entity>/<id>` | bookmark it (repeating it changes nothing) |
| `DELETE /api/bookmarks/<Entity>/<id>` | remove it |

A `PUT` for an entity that does not declare `bookmark`, or a record the user cannot view, is refused (`400`, `403`).

**The ports the application supplies:** `currentUser(request)` → `{ id, name }`; `canView(user, entity, recordId)` by its own authorization; `label(entity, recordId)` → the record's display label (or nothing when it no longer exists); and `store`, a table in its database (the package provides its migration).

**The mount:** `mountBookmarks({ apiBase })` gives the shell its Bookmarks entry; `bookmarkToggle({ entity, recordId })` renders the toggle on a record's page.

## Impact on persistence

- One table (or collection) of `{ user, entity, recordId, createdAt }`, unique per user and record, created by a migration ([versioned migrations](../persistence/versioned-migrations.md)). Deleting a record leaves its bookmarks, which then show as no longer available.

## Checks

- Does every bookmarkable entity's record page have the toggle, and does the Bookmarks list show the user's own bookmarks by label, leading to each record?
- Is a record the user can no longer see shown as unavailable, without revealing its label, and is the API refused for an entity without the `bookmark` aspect?
- Are bookmarks stored per user in the application's database through a migration?
