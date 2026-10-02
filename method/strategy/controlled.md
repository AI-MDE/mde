---
title: Controlled
description: Specification-driven. Controls block until satisfied or waived; consequential work is reviewed and verified.
order: 3
---

# Controlled Strategy

Use this Strategy when the current Goal is to build the application and the user wants explicit control, review, traceability, and verification before consequential work proceeds.

Follow the [Guided Strategy](guided.md) (its stages, step loop, questions, findings, review, and user authority) with these changes. Where a stage page has a **Controlled** line, it replaces that stage's Guided behavior.

- **Controls block.** A stage's control is satisfied, or explicitly waived by the user, before the work it guards proceeds. Known gaps stay visible either way.
- **Questions wait.** An open question waits for an answer when it would otherwise become implementation behavior; a stated default is not enough.
- **Choices are confirmed.** A proposed default (a technology, a design, a requirement) is not a decision until the user confirms it.
- **Review before acceptance.** Consequential work is reviewed by the user before it is accepted.
- **Verified releases.** Before release, every applicable Check of the Targets in scope has passed, as shown by a current [Evidence Package](../metamodel/evidence/evidence-package.md), or has been explicitly waived.
