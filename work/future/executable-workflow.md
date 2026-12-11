---
type: feature
kind: build
id: executable-workflow
title: Executable workflow
origin: mde
status: preview
since: 0.3.155
impacts:
  - business-requirements
  - architecture
  - application-design
  - prototype
---

> **On hold (2026-10-27, Method 0.3.157).** This Feature is not part of the Method: it was taken out so applications are built without it. Its full implementation is kept on the `bpmn-process-mode` branch (mde; Method 0.3.155, tools 0.3.224: this Feature, `method/verification/process-steps.mjs`, the schema's `processes`, `tools/src/cli/process-facts.mjs`, the engine's grants in `authorization.mjs`, `process-checks.test.js`) and on `bpmn-integration` (mdex: the runtime's process mode, `@omnibuilder/process-bpmn`, the vendored engine). To resume: revert the 0.3.157 change on the working branch, or merge `bpmn-process-mode`, and move this file back to `method/features/business-requirements/`.


# Executable workflow

## Purpose

A [Workflow](../../metamodel/requirements/behavior/workflow.md) the application runs, not only describes. In the requirements, each of its steps says who acts (a person, in a role; or the system), what runs, and where it waits, and its outcomes and alternatives are named. The architecture names the process engine. The design realizes it as a BPMN process, written by the designer (the AI) from the workflow as `design.json` is written from the requirements, and proven to realize it. The application's process engine runs it on its work items: each person's step a task in their work, each system step an operation of the application, each wait a business event.

A **preview**, on trial in this release (`status: preview`). A workflow without it is described and drawn, as before.

## Applicability

Applies to a workflow whose front matter says `executable: true`, and, through it, to the application's architecture, its capability's design, and its prototype. A workflow without it is unchanged.

## Impact on business-requirements

- **Say that it runs:** `executable: true` in the workflow's front matter. Its process is known by the workflow's file name (`track-claim.md` runs as `track-claim`).
- **Its Trigger names the business event that starts it** (a link to the event, as the capability's requirements declare it): what happens in the application that makes the process begin ("a claim is submitted").
- **Every row of Steps is one of three kinds**, by its Role:
  - **a person's step:** Role links the [Role](../../metamodel/requirements/model/role.md) whose members do it; Does links the use case they run (or the operation, `entity.md#operations`, when no more is involved). It becomes a task in the work of whoever holds the role.
  - **the system's step:** Role is `System`; Does links the entity operation the application runs (`[Claim — Verify coverage](../claim/claim.md#operations)`). It runs without anyone, as the operation's own authorization allows the process.
  - **a wait:** Step begins with **Waits** and names the business event it waits for, and the deadline if there is one (`**Waits** for Payment Confirmed, at most 30 days`); Role is who makes it happen, or blank. The event is one the requirements declare.
- **Outcomes** names each ending, one bullet each, with what is then true (`- **Settled** — the claim is paid and closed.`), as a use case's do. The Steps end in the first.
- **Exceptions / Alternate Paths** gives each alternative as a branch: `- **At <step>, <condition>** — what happens → <step>, or **<outcome>**.` A deadline passing is an alternative of its wait. Every outcome but the first is reached by one.
- **What the process reports:** a step after which the application should know something (to notify someone, to inform another system) says so, naming the business event (`reports Claim Assessed`); the event is one the requirements declare.
- Decisions are the alternatives' conditions, on what the steps found out (`the claim is covered`), never on how the system stores it.

## Impact on architecture

- **An Architecture Decision Record names the process engine:** on the MDE runtime, BPMN Server through `@omnibuilder/process-bpmn` (`MDE_PROCESSES=bpmn`); another stack names its own.
- **The engine is the application's component, not its owner:** it reaches the application only through its API, as a principal of its own whose grants the Authorization gives; it writes no business table; the application's work items are its tasks; its own state (instances, definitions, locks, timers) is in the application's database.
- **Its events:** a business event starts a process, completes its task, or wakes its wait (the design's subscriptions); a process reports a business event through the application's API. Between processes, messages stay in the engine.

## Impact on application-design

- **One process per executable workflow, in its capability's design:** `specs/design/capabilities/<capability>/processes/<key>.bpmn`, `<key>` the workflow's file name; and in the capability's `design.json`, `processes.<key>`: `{ "realizes": "<the workflow's path>", "title": "<its title>", "version": "1", "file": "processes/<key>.bpmn" }`.
- **Its version moves when it changes.** A deployed version never changes: a changed process is the next version (`"2"`), and running instances finish on the version they started with.
- **Each element is the workflow's**, named exactly as the step, wait, or outcome it realizes:

  | The workflow's | The process's |
  |---|---|
  | a person's step (a Role) | a `userTask`, `camunda:candidateGroups` the role's id |
  | the system's step (`System`) | a `serviceTask`, `implementation="<Entity>.<operation>"`, an operation the entity's design declares |
  | a **Waits** step | an `intermediateCatchEvent` with a `messageEventDefinition` whose message's `name` is the event's id |
  | a wait's deadline | a timer `boundaryEvent` on the step before it, or an `eventBasedGateway` between the wait and a timer (`timeDuration`, ISO 8601: `P30D`) leading to the alternative |
  | an alternative | an `exclusiveGateway` after the step it branches from: one `conditionExpression` per alternative on the process data the steps put there (`$(data.covered === true)`), and a `default` flow for the main path |
  | an outcome | an `endEvent` |
  | the trigger | the `startEvent` (the process is started by the design's subscription on the trigger's event, not by a message start event) |
  | what a step reports | an `intermediateThrowEvent` with a `messageEventDefinition` whose message's `name` is the event's id, after the step |

  Nothing beyond them: no script tasks, no scripts in listeners (a condition reads process data only), no element the workflow does not have.
- **Ids** are the steps' names in PascalCase (`AssessClaim`); flows are named by their ends.
- **No diagram interchange:** the process is written without `bpmndi:BPMNDiagram`; it is read by the engine and the checks, and drawn by a tool.
- **The design's other parts follow from it, written in the same change:**
  - a subscription that starts it: `on` the trigger's event, `do: { "process": { "start": "<key>" } }`;
  - a process with person's steps: a subscription `on` `work-item-completed`, `do: { "process": {} }` (a task is advanced when its work item is completed);
  - each wait: a subscription `on` the event it waits for, `do: { "process": { "message": "<event id>", "correlate": "subject" } }` (or the fact that names the process's subject);
  - each event a step reports: declared in `events` with `on: ["process:<key>"]` and `source: external`;
  - the work item type its work items are of, which `process` names the key, and the work-items Feature, applied by the capability.
- **The Authorization:** `mde authorization` grants the process engine's role (`processEngine`) what its process does: the operations of its system steps, and the work items, links and assignments of its people's steps.

## Impact on prototype

- On the MDE runtime, an application with a process sets `MDE_PROCESSES=bpmn` (@omnibuilder/process-bpmn): the runtime deploys each process of the design when it starts, at its version, runs it on the application's work items as its own principal (`processEngine`), and keeps its state in the application's database.

## Verify

- `processes-realize-workflows` [application-design · check] Is every executable workflow realized by a process in its capability's design, its file there?
  ```check
  Given the application has executable workflows
  Then every executable `workflow` must be realized by a designed process
  ```
- `processes-deploy` [application-design · check] Does every designed process parse as BPMN, with one executable process and a version?
  ```check
  Given the application has designed processes
  Then every designed process must deploy
  ```
- `processes-match-workflows` [application-design · check] Does every process realize its workflow: an element for each step and wait, of its kind, named as it is, and an end event for each outcome?
  ```check
  Given the application has designed processes
  Then every designed process must realize its workflow's steps, waits, and outcomes
  ```
- `processes-reference-design` [application-design · check] Does every process name only declared roles, operations, and events, and use no scripts?
  ```check
  Given the application has designed processes
  Then every designed process must name only declared roles, operations, and events
  ```
- `processes-complete` [application-design · check] Is every element reached from the start, does every path end, and has every exclusive gateway with several ways out a default?
  ```check
  Given the application has designed processes
  Then every designed process must be complete
  ```
- `processes-wired` [application-design · check] Is every process started, advanced, and woken by the design's subscriptions?
  ```check
  Given the application has designed processes
  Then every designed process must be wired to the design's subscriptions
  ```

## Audit

- Does the workflow say `executable: true` only when the application is meant to run it, and name the event that starts it?
- Is every step a person's (a role, the use case they run), the system's (`System`, the operation), or a wait (an event, a deadline when there is one), and nothing else?
- Are the outcomes named, every alternative branching from a step to a step or an outcome, every outcome reached, and every deadline given what happens when it passes?
- Is every event it waits for, starts on, or reports one the requirements declare?
- Does an ADR name the process engine, where its state is kept, and that it acts only through the application's API?
- Does each process read as its workflow, element for element, with nothing the workflow does not say?
- Are its conditions about what the steps found out, on the process data, and its deadlines the workflow's?
- Did a change to the process move its version?
