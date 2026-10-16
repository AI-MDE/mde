---
type: feature
kind: build
id: okf-compliance
title: OKF compliance
origin: mde
impacts:
  - business-requirements
  - architecture
  - application-design
default: n/a
---

# OKF compliance

## Purpose

Every Spec is an OKF file, as the [OKF profile](../../metamodel/okf.md) requires, so tools and agents read the Specs without guessing: a concept file opens with front matter naming its `type`, a concept type the Meta-model defines; the reserved files keep their form; identifiers are semantic; links resolve. What a script can prove is checked here, per output; whether a concept is the right type, or duplicated, is the Audit's.

## Applicability

Applies to every Spec the application writes: its requirements (`specs/requirements/`), its architecture (`specs/architecture/`), and its design (`specs/design/`).

## Impact on business-requirements

- Each requirement Spec opens with front matter naming a concept type of the [Meta-model](../../metamodel/README.md) in lowercase kebab-case; `index.md` carries no populated front matter and `log.md` none; no file or id is a sequential identifier (`UC-001`).

## Impact on architecture

- Each architecture Spec follows the same profile, and every relative link in it resolves.

## Impact on application-design

- Each design Spec follows the same profile, and every relative link in it resolves.

## Verify

- `okf-requirements` [business-requirements · check] Is every requirement Spec as the OKF profile requires: front matter naming a concept type the Meta-model defines, the reserved files, semantic identifiers (`mde verify`, OKF compliance row)?
  ```check
  Then every `requirements` Spec must be as the OKF profile requires
  ```
- `okf-architecture` [architecture · check] Is every architecture Spec as the OKF profile requires, its links resolving (`mde verify`, OKF compliance row)?
  ```check
  Then every `architecture` Spec must be as the OKF profile requires
  ```
- `okf-design` [application-design · check] Is every design Spec as the OKF profile requires, its links resolving (`mde verify`, OKF compliance row)?
  ```check
  Then every `design` Spec must be as the OKF profile requires
  ```

## Audit

- Is each Spec the concept type it says it is, with no concept written twice under two types?
