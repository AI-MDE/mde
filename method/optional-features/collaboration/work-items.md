---
type: feature
kind: optional
id: work-items
name: Work Items
description: "Work that gathers around a business situation or the design, in a hierarchy of work items people and agents classify, break down, move, assign, discuss and complete."
scope: [capability]
appliedIn: [requirements]
aliases: [case-work]
contributes: [WorkItem, WorkItemType, Assignment, AssignmentType, Link]
uses: [comments, hierarchy]
---

# Work Items

Work that gathers around a business situation or the design, in a hierarchy of work items people and agents classify, break down, move, assign, discuss and complete.

## Meaning

A **work item** is anything that can be acted on, tracked or reclassified, at any level: a visitor's feedback, a request, a complaint, a task, a situation, a project. Work items form a hierarchy of any depth. What a work item is called is its **type**, and where it sits is its **parent**; both may change, its identity never does, so feedback that becomes a complaint, then moves under an investigation, is one work item with one history. A "case" is a work item with children.

Who is involved, and how, are its **assignments**, each of an **assignment type** (Responsible, Approver, Candidate …). What it is about are its **links**: business records, design elements, passages of the specs. A remark about it, or about any record or design element, is a **comment** (the [`comments`](comments.md) Feature); a comment that needs action is promoted into a work item.

The types and the assignment types are **lists** an administrator maintains. What work of a type must do is the application's own rules, written in its requirements on these concepts and keyed on the types' codes. The Feature fixes only what every application needs: identity, a hierarchy without cycles, valid targets, authorization, history.

The same work items serve two modes: **ad-hoc**, as people and agents need; and **process**, where a BPMN process creates and moves the children of a work item of a process type, so a person has one list of outstanding work whatever made it.

## Parameters

| Parameter | Type | Default | Meaning |
|---|---|---|---|
| `about` | object | `{ "records": [], "design": [] }` | What a work item may link: `records`, the entities whose records it may be about; `design`, the kinds of design element (`entity`, `attribute`, `operation`, `rule`, `use-case`, `page`, `role`, `capability`, `feature`). |
| `workItems` | object | `{ "maxDepth": null }` | `maxDepth`: the deepest level of the hierarchy, a root being 1; `null`, no limit. |
| `comments` | object | `{ "records": ["WorkItem"], "design": [] }` | What may be commented: the entities (the work item among them) and the kinds of design element. Applies [`comments`](comments.md) to them. |
| `assignees` | object | `{ "users": true, "roles": true, "records": [], "agents": [] }` | Who may be assigned: users (needs logins), roles, the records of these entities (an Employee: responsibility, not a login), and these agents. |
| `lists` | object | `{ "administeredBy": null }` | `administeredBy`: the role that adds, edits and deactivates the types and the assignment types. |

## Concepts

The concepts it contributes. The design compiles each into an entity of the capability that applies the Feature, marked as the Feature's (`provider: work-items`) at the Method's version; the application extends them in its requirements (an attribute, a rule, a glossary name) and never redefines them ([Feature](../../metamodel/shared/feature.md#a-feature-that-contributes-concepts)). Their storage is named apart (`wi_` by default).

### WorkItem

| Attribute | Type | Required | Description |
|---|---|---|---|
| `id` | uuid | yes | Its identity, through every change. |
| `parent` | WorkItem | no | Where it sits; changed only by `move` ([`hierarchy`](../data/hierarchy.md)). |
| `type` | WorkItemType | yes | What it is called; changed only by `reclassify`. |
| `title` | string | yes | Not blank. |
| `description` | text | no | |
| `status` | enum(open, completed, cancelled) | yes | `open` → `completed` or `cancelled`; `reopen` back to `open`. |
| `origin` | enum(entered, website, workbench, comment, process, import) | yes | Where it came from (system). |
| `originRef` | string | no | The comment's id, when promoted from one (system). |
| `originalType`, `originalText` | string, text | yes, no | Its type and text as it first arrived; never change. |
| `createdAt`, `createdBy`, `completedAt` | datetime, string, datetime | system | |
| `process`, `element`, `input`, `output` | string, string, object, object | no | A process work item: the definition and version it runs; the BPMN task it stands for; the task's form data given and completed (system). |

Operations: `create` (alone, or as a child), `update`, `reclassify`, `move`, `complete`, `cancel`, `reopen`, `link`, `unlink`, `tree` (its descendants), `history`.

States: `status`, initially `open`; `complete` and `cancel` from `open`; `reopen` from `completed` or `cancelled`.

### WorkItemType

A list entry, maintained by the `lists.administeredBy` role; an entry once used is never deleted.

| Attribute | Type | Required | Description |
|---|---|---|---|
| `code` | string | yes | Its key: unique, never changes; how rules name it (`Feedback`, `Complaint`, `Task`). |
| `title` | string | yes | As people see it. |
| `description` | text | no | |
| `active` | boolean | yes | Default true: an inactive type is chosen for no new work; work of it keeps it. |
| `process` | string | no | The process definition a work item of this type runs. |

Operations: `create`, `update`, `deactivate`.

### AssignmentType

A list entry, like a WorkItemType; `Responsible` and `Candidate` are always in it (a process's tasks use them).

| Attribute | Type | Required | Description |
|---|---|---|---|
| `code` | string | yes | Its key: unique, never changes (`Responsible`, `Approver`, `Candidate`, `Watcher`). |
| `title` | string | yes | |
| `description` | text | no | |
| `active` | boolean | yes | Default true. |

Operations: `create`, `update`, `deactivate`.

### Assignment

One assignee involved in a work item.

| Attribute | Type | Required | Description |
|---|---|---|---|
| `id` | uuid | yes | |
| `workItem` | WorkItem | yes | Never changes. |
| `assignee` | target | yes | A user, a role, a record of an entity `assignees.records` names, or an agent. |
| `type` | AssignmentType | yes | How the assignee is involved. |
| `active` | boolean | yes | False once ended by `unassign`; an assignment is never deleted. |
| `assignedBy`, `assignedAt`, `endedAt` | string, datetime, datetime | system | |

Operations: `assign` (its create), `unassign`.

### Link

One thing a work item is about.

| Attribute | Type | Required | Description |
|---|---|---|---|
| `id` | uuid | yes | |
| `workItem` | WorkItem | yes | |
| `target` | target | yes | A record of an entity `about.records` names, a design element of a kind `about.design` names, or a passage. |
| `name` | string | no | What it is to the work item, unique per work item (a process's business reference: `purchaseOrder`). |

Operations: `create`, `delete`.

They are carried out by the WorkItem's link and unlink; a removed link stays in history.

A work item links a target once. Links are the work item's own: a child is not about what its parent links.

## Constraints

The rules every application gets, which the application's own rules cannot loosen:

- **Atomic:** a work item's change and the business change it was for are one transaction; a `reclassify` and the new type's rules, checked in it.
- **Identity:** `id`, `originalType` and `originalText` never change; nothing is deleted: a work item is cancelled, an assignment ended, a link unlinked (kept in history).
- **Hierarchy:** no cycle, within `maxDepth` counting the whole moved subtree; the ancestors are read in the move's transaction, so concurrent moves cannot make a cycle. A `move` needs the caller's grant on the work item, its old parent and its new parent.
- **Lists:** a new work item, a reclassification and an assignment choose an active entry.
- **Targets:** exist when linked (a record that is there; a design element in the loaded model); of a kind the parameters allow. A record an open work item links is not deleted (restrict). A design element is never protected: a link to one no longer in the model is kept, with the title it had.
- **Lifecycle:** only by its transitions; `completedAt` set by `complete`.
- **Access:** a work item, its links, assignments and history are read by its own grants; a child by its own, not its parent's (a reader of a work item does not see its children's titles unless granted them). A `move` or `reclassify` never widens access.
- **Process:** while its process runs, a process work item is not moved or reclassified, and its tasks' assignments change only by the process.
- **History** is always kept for work items, assignments and links: every change, who, when, before and after, and the reason when given.
- **Nothing else is fixed.** Completing a parent does not complete its children, completing them does not complete it, and an assignment on a parent is none on its children: each, when an application wants it, is its rule.
- **After commit:** the events below; the process engine and notifications are their consumers.

Until a condition can say them (`filled`; a rule over another record, or over who is calling), these are the Feature's Entity Classes' code, which the runtime provides; the application's own rules are in its Entity Classes, extending those.

## Events

The business events it declares, compiled into the design's `events` with its concepts; each carries the work item's `type` and `parent`, and the assignment events the assignment's `type` and `assignee`.

- `work-item-created` Work Item Created: on WorkItem.create.
- `work-item-reclassified` Work Item Reclassified: on WorkItem.reclassify; the type before and after.
- `work-item-moved` Work Item Moved: on WorkItem.move; the parent before and after.
- `work-item-completed` Work Item Completed: on WorkItem.complete; a process task's `output`.
- `work-item-cancelled` Work Item Cancelled: on WorkItem.cancel.
- `work-item-reopened` Work Item Reopened: on WorkItem.reopen.
- `work-item-assigned` Work Item Assigned: on Assignment.assign.
- `work-item-unassigned` Work Item Unassigned: on Assignment.unassign.
- `comment-added` Comment Added: on Comment.add, about a work item.

## Glossary

- **Work item**: anything that can be acted on, tracked or reclassified. An application may name a type in its own words ("Case" for a work item of a situation type), in its glossary.
- **Case**: a work item with children.
- **My work**: the caller's active assignments: to their user, a role they hold, or a record that is them; each with its work item and that work item's root.

## Realizations

- **mde-runtime**: The runtime's Entity Classes for the concepts, the target type, the hierarchy (a walk on the JSON store, a recursive query on PostgreSQL), "my work" (`GET /work`), the events through the runtime's business events.

An application chooses one, or its own, and records it in its catalog (`specs/design/catalog.json`).

## Promises

Each is proven, on the application that applies this Feature, by a passing scenario tagged `@feature:work-items/<promise>`.

- `tree-any-depth` A work item with children and grandchildren; its tree at any depth.
- `reclassify-keeps-identity` A reclassified work item keeps its id, original type and text, links and history, and is checked by its new type's rules.
- `move-no-cycle` A move that would make a cycle, or exceed the depth, is refused; of two concurrent moves that would make one, one is refused.
- `assignments-typed` A work item has several assignments of different types; one on its parent implies none on it; an ended assignment is kept.
- `promote-comment` A promoted comment makes a work item whose origin is the comment; the comment is unchanged in its thread.
- `no-wider-access` A move or a reclassification does not let anyone read what they could not before.
- `process-held` A process work item cannot be moved or reclassified while its process runs.
- `target-valid` A link to a record that does not exist, or of a kind the application does not allow, is refused; a linked record of an open work item cannot be deleted.
- `my-work` The caller's work lists their active assignments, by user, role or record.

## Guidance

- **Requirements:** the capability that coordinates the work applies the Feature in its `## Features` with its choices, gives its initial types and assignment types in business terms (seeded), writes its rules on the contributed concepts by code (*a Complaint has a Responsible assignment before it leaves triage*), adds the attributes it needs to WorkItem (a priority, a due date), and writes its own use cases against the concepts.
- **Design:** the compilation expands the Feature into the capability's design (§ [Feature](../../metamodel/shared/feature.md#a-feature-that-contributes-concepts)); the Authorization covers the contributed entities like the application's own.
- **Classifications in rules:** a type a rule names is in the initial lists, so it is there from the start; the administrator may deactivate it, not delete it.
