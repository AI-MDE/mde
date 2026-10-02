---
type: feature
id: incoming-file-pipeline
title: Incoming file handling
origin: mde
impacts:
  - method-change
default: n/a
---

# Incoming file handling

## Purpose

Handle imported files, existing modifications, and session edits through one identify, analyze, and disposition process.

## Applicability

Applies to maintenance of the Method itself. This is engineering guidance, not an application behavior requirement or an independently imposed gate.

## Impact on method-change

Record the source and affected scope in Work. Analyze content against existing Specs and Architecture. Record acceptance, rejection, or partial use and trace resulting outputs. Existing unrelated modifications must not be claimed as newly produced work.

## Checks

Check each relevant incoming file has a source, content assessment, disposition, and references to resulting artifacts; surface conflicts for resolution under the selected Strategy.
