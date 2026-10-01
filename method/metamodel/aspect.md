---
type: concept-type
title: Aspect
description: A configurable concern attached to a repository or model object.
icon: 🧷
---

# Aspect

An Aspect is a reusable concern attached to a repository/model object, including an application, entity, attribute, relationship, operation, use case, or page when its definition allows that attachment.

The [Aspect catalog](aspects.json) defines names, attachment scopes (`appliesTo`), descriptions, and configuration options. Each entry declares its supported scopes; the general list does not imply that every aspect applies everywhere.

Aspect declarations belong to their owning application concepts. They are independent of output Targets and Method Features. Method Features may supply engineering guidance for realizing an aspect; Targets may check the resulting artifacts. Neither relationship owns or defines the aspect vocabulary.

Design determines realization within the selected Architecture and stack. Catalog presence does not prove runtime support. Record unsupported realization and verification gaps in Work.

Use `Aspects` for concept sections and attribute-table columns. Existing runtime payloads and APIs using `features` remain compatibility representations pending a separate migration; they do not define a different knowledge concept.
