---
type: feature
kind: build
id: testing-running-the-tests
title: Running the tests
origin: mde
impacts:
  - testing
---

# Running the tests

## Purpose

The "Running the tests" rules of the testing Target that no other Feature supplies.

## Impact on testing

- `mde:test` runs every suite (setup such as a database included), so a person, an agent, or `mde verify` runs them without asking; the commands are in the developer README.
- A failing, skipped, or missing required test is a [Finding](../../metamodel/work/feedback/finding.md): fix it or record it; never delete, skip, or weaken one. Each Evidence item below its Want is work: close it, or delay it in `work/targets.json` with a reason; never lower a Want.

## Verify

- `commands-recorded` [testing · ask] Are test commands recorded and `mde:test` declared, with scoped tests run for the verification activity and the full required suite before guided release?
