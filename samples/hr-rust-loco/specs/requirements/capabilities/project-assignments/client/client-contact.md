---
type: entity
title: ClientContact
---

# ClientContact

## Purpose

A person who represents a client on a specific project.

## Attributes

| Attribute | Type | Required | Description |
|---|---|---|---|
| id | uuid | Yes | Contact identity. |
| clientId | Client | Yes | Client represented by the contact. |
| projectId | Project | Yes | Project where the contact has this role. |
| name | string | Yes | Contact's name. |
| email | string | Yes | Contact's work email. |
| role | enum | Yes | Sponsor, Decision maker, Operational contact, Procurement. |

The role is selected from the administrator-maintained role list, which is configurable.

**Display label:** name role

## Relationships

| Related | Role | Cardinality | Kind | Cascade | Description |
|---|---|---|---|---|---|
| [Client](client.md) | represents | 1 | reference | delete: restrict; update: none | Contact represents Client. |
| [Project](../project/project.md) | works with | 1 | reference | delete: restrict; update: none | Contact has this role on Project. |

## Operations

- **Read** — List or view client contacts.
- **Create** — Add a contact to a client project.
- **Update** — Correct contact details or change the project role.

## Rules

- **Client project match** — The project must belong to the selected client; refuse a mismatched pair.
- **Configured contact role** — Role must be one of the active administrator-maintained role options.

## Features

- optimistic-concurrency

## Notes

HR Administrators maintain the configurable role options. Project Coordinators maintain contacts for projects they coordinate.
