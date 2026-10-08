---
type: feature
kind: build
id: industry-patterns
title: Industry patterns
origin: mde
impacts:
  - business-requirements
  - prototype
---

# Industry patterns

## Purpose

Elicit requirements from what is already known about the business's industry. The [MDE Industry Patterns](https://github.com/AI-MDE/Industry-Patterns) catalog holds logical model patterns for industries and recurring business subjects (manufacturing, professional services, health care, insurance, rental, …): each with its roles, concepts, relationships, lifecycles, events, baseline rules, the questions worth asking, and the mistakes to avoid, in Simple, Standard, and Enterprise variants. A model proposed from a matching pattern starts closer to what the business needs, and asks the questions that matter.

## Impact on business-requirements

- When eliciting the requirements of a new domain or capability, consult the catalog before proposing the model: read its `catalog.md`, then the pattern (or patterns) closest to the business (a field-service business is closest to the service-delivery and work-effort patterns; a rental business, to rental orchestration). Choose the variant the Goal needs: Simple for a focused application or a prototype, Standard for normal operation, Enterprise only when the business asks for its scale.
- Take from the pattern what the business needs, and nothing because the pattern has it: its concepts and relationships the business confirms, its lifecycles and states, its baseline rules as candidate business rules, its roles. A pattern's primary concept with the concepts that serve it becomes an [ABE](../../metamodel/requirements/abe.md), and the pattern's variants become the ABE's `## Levels`. Each becomes the application's own concept, named in the business's words: a pattern informs the meaning, never the vocabulary (the business's "job" stays a Job, not the pattern's "Work Effort").
- Use the pattern's modeling questions to find the policy the business has not stated, and add them to the Questions with the default the pattern suggests ([Questions](../../metamodel/work/questions.md)). Check the model against the pattern's anti-patterns.
- Record what informed the model in the Domain's `## Industry patterns` section ([Domain](../../metamodel/requirements/domain.md)): each pattern and variant used, what was taken from it, and what was deliberately left out. When no pattern matches, say so there.
- When the catalog cannot be reached (no network, no access), say so to the user, record it in the Domain, and elicit without it.

## Impact on prototype

- The first step's conceptual model is proposed from the matching pattern's Simple variant, so the user corrects a plausible model rather than building one from nothing; the pattern's concepts the prototype leaves out stay listed in the Domain for later.

## Audit

- Was the catalog consulted for the domain, and is the pattern and variant used (or that none matched, or that it could not be reached) recorded in the Domain's `## Industry patterns`?
- Is every concept taken from a pattern one the business needs, named in the business's own words?
- Are the pattern's modeling questions that the requirements do not answer open Questions, each with a default?
