---
type: entity
title: Client
---

# Client

## Purpose

The organization receiving work through one or more projects.

## Attributes

| Attribute | Type | Required | Description |
|---|---|---|---|
| id | uuid | Yes | Client identity. |
| name | string | Yes | Client organization name. |

**Display label:** name

## Relationships

| Related | Role | Cardinality | Kind | Cascade | Description |
|---|---|---|---|---|---|
| [Project](../project/project.md) | receives work through | 0..* | association | delete: restrict; update: none | Client receives work through Project. |
| [ClientContact](client-contact.md) | has contacts for | 0..* | association | delete: restrict; update: none | Client has contacts on its projects. |

## Operations

- **Read** — List or view clients.
- **Create** — Register a client when preparing its first project.

## Notes

Deletion is outside this prototype slice.

## Levels

Simple: Client. No supporting entities at this level.
