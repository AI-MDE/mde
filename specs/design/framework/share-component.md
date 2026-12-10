---
type: design
title: The Share component — notes, messages and sharing, in the UI framework and the runtime
status: proposed (2026-12-10)
---

# The Share component

One component of the UI framework (`@ai-mde/pages`), with its API in the runtime (`@ai-mde/runtime`), that lets a
person, from any page:

1. **leave a note** on the page, an element of it, or the record shown: a **thread** others reply to (an annotation), which can also be handed to the project's AI;
2. **send a message** to a team member, about this page or record, or about nothing;
3. **share** this page or these records with a team member: they get a message with a link that opens it.

It realizes the Method's optional Features [`annotations`](../../../method/optional-features/collaboration/annotations.md),
[`messaging`](../../../method/optional-features/collaboration/messaging.md) and
[`sharing`](../../../method/optional-features/collaboration/sharing.md), and an inbox for what is received. Kept
simple: what's left out is listed at the end.

## What the person sees

- **A Share button** in every page's header, beside Save. It opens a small panel with three choices: **Note**,
  **Message**, **Share**.
- **Note: a thread, as Claude artifact comments are** (decided 2026-12-10):
  - **Where:** "On the page", "On this record" (when a record is chosen), or **Point at something**: the page dims,
    a click on an element picks it;
  - the first comment's text; **with a screenshot** of what's on screen, optionally (as the Workbench's annotations);
    **Private** (the default) or **Shared** (everyone who may see the page or record); Save;
  - **replies:** whoever sees a shared thread replies under it; each comment shows its author and time;
  - **open or resolved:** whoever sees it can resolve or reopen it; resolved threads are hidden, and shown again on a
    switch; only a comment's author edits or deletes it;
  - **where they show:** a small numbered marker on each anchored element; a record's threads under its details; a
    count in the header opens the list of the page's threads;
  - **Send to the agent** (as Claude's "Send to Claude"): a thread handed to the project's AI as a request ("this
    field should be required"). It lands where the agent reads requests today, the Workbench's notes, with the page,
    the element, the record and the screenshot; the agent's answer comes back as a reply.
- **Message:**
  - **To:** one or more team members (a search box over the application's people);
  - **About:** this page, this record, or nothing; the message's text; Send.
- **Share:**
  - **What:** this page as it is now (its chosen record and filters), or the records chosen in a list;
  - **With:** one or more team members; an optional note; Share.
  - The recipient gets a message carrying the link. **They see only what their own role allows** (the Method's
    `within-role`): sharing never grants access.
- **Messages in the menu,** with the number unread: the person's inbox (what was sent to them, newest first;
  opening one marks it read; a link opens the page or record it's about) and what they sent.

## The runtime's API

On the application's own API, as the signed-in person (`401` without one). Each list holds only what that person
may see.

| Request | Does |
|---|---|
| `GET /api/annotations?page=<route>[&resolved=1]` | The threads on a page, each with its comments: the person's own, and the shared ones |
| `GET /api/annotations?entity=<Entity>&id=<id>` | The threads on a record (only if the person may read the record) |
| `POST /api/annotations` `{ page?, entity?, id?, element?, text, shared, screenshot? }` | A thread and its first comment; `element`: its selector (`id`, then `data-testid`, then a DOM path, the Workbench's `describeTarget`); `screenshot`: an image, stored beside it |
| `POST /api/annotations/<id>/comments` `{ text }` | A reply |
| `PATCH /api/annotations/<id>` `{ shared?, status? }` | Its author makes it shared or private; anyone who sees it resolves or reopens it |
| `PATCH`, `DELETE /api/annotations/<id>/comments/<n>` | A comment's author edits or deletes it |
| `POST /api/annotations/<id>/agent` | Sends the thread to the project's AI (the Workbench's notes); the agent's answer is added as a reply, authored "AI" |
| `GET /api/people?q=` | Team members to send to: `{ id, name, roles }`, active users only, no emails |
| `GET /api/messages?box=in\|sent` | The person's messages; each `{ id, from, to, text, about?, link?, sentAt, readAt? }` |
| `POST /api/messages` `{ to: [userId], text, about?: { entity, id } \| { page }, link? }` | Sends it (a share is a message with its `link`) |
| `PATCH /api/messages/<id>` `{ read: true }` | Read |

**Stored** as MDX's own data, beside the users, in the store's transactions:

- JSON stack: the store's documents (`annotations`, `messages`).
- PostgreSQL stack: relational tables made by the runtime (`PostgresDocuments`): `mde_annotations` (the thread:
  its anchor, visibility, status), `mde_annotation_comments` (one row per comment), `mde_messages`,
  `mde_message_recipients` (one row per recipient, with its `read_at`). Screenshots as files under `app/data/`.

Each note and message carries the request's correlation ID.

## When it's on

- **Logins needed** (an entity applies `user-account`): notes have authors, messages have people. With
  `AUTH_MODE=none`, the Share button offers **Note** only, kept in the browser.
- **The Features:** on by default on the MDE runtime stacks (listed in their `features:`); an application turns one
  off in its design catalog. Off, its choice isn't offered and its API answers `404`.

## Built as

- **The anchoring** (`describeTarget`, and finding the element again) moves from the Workbench's
  `annotation-core.mjs` into the UI framework (`src/anchor.js`); the Workbench imports it from there.
- **UI framework:** `react/Share.jsx` (the button, the panel, the threads, their markers, Point at something), `react/Inbox.jsx`
  (the Messages page, a framework page like "How do I…"), the data calls in `src/share.js`.
- **Runtime:** `http/ShareRoutes.ts` (the routes above), `share/Annotations.ts`, `share/Messages.ts`, `share/People.ts`;
  the tables in `PostgresDocuments`.
- **Tests:** the API's on both stacks (a note private and shared, resolve, author-only delete; a message to two people,
  read; a share's link; `within-role`: the recipient's read refused when their role can't); the UI's for the panel
  and the inbox.

## Left out (for later)

- Grants: sharing a record that the recipient's role can't see (with `own-records-only`).
- Mentions (`@name` in a note or message), following a record, notifications by email.
- @mentions inside a thread (people are addressed by Message and Share for now).
- Attachments in a message.
