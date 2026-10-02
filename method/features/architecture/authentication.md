---
type: feature
id: authentication
title: Authentication
origin: mde
impacts:
  - architecture
  - api
  - server
  - web-ui
  - testing
  - persistence
default: n/a
---

# Authentication

## Purpose

Establish and maintain the identity of the acting user when authentication is required.

## Applicability

Applies where this structural or cross-cutting concern is relevant. An architectural technique is adopted explicitly in Specs; it does not override an existing Architecture or stack decision.

## Impact on architecture

Resolve identity source, session/token lifecycle, credential handling, recovery and logout within the selected security architecture. Reuse an external identity provider or suitable runtime mechanism where chosen.

## Impact on api

Establish authenticated context at the trusted boundary; reject invalid/expired credentials and distinguish unauthenticated from unauthorized access. Never disclose secrets through error messages.

## Impact on server

Preserve identity consistently through the request. If local credentials are chosen, use appropriate password hashing and controlled provisioning. Logout/expiry invalidate access according to the selected mechanism.

## Impact on web-ui

Provide login/logout and unauthenticated states appropriate to the chosen mechanism; a redirect to an identity provider can replace a local login form.

## Impact on testing

Verify real success and failure paths, expiry/logout, protected access and credential/session handling. Development bypasses, if explicitly selected, are separately configured, visibly limited and disabled in production.

## Impact on persistence

Store only credential/session data required by the selected mechanism. External authentication does not imply local password storage.

## Checks

- Does the chosen mechanism establish real identity and reject invalid/expired access?
- Do expiry/logout and protected routes behave as specified?
- Are locally held secrets protected, or external identity contracts correctly integrated?
- If a development bypass is selected, is production activation prevented and tested?
