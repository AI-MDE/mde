---
type: feature
id: use-case-catalogue
title: Use case catalogue
origin: mde
impacts:
  - business-requirements
default: n/a
---

# Use case catalogue

## Purpose

Capture capability-scoped use cases that drive business design, page specs, prototype behaviour,
interaction diagrams, implementation, and tests. A use case describes a coherent business
transaction, not merely an entity operation or a list of UI steps.

The authoritative model is `mde.specs/design/MDE_Use_Cases.md`. This feature states what the
method requires of a use case; that paper defines the behavioural meta-model it conforms to.

## Impact on business-requirements

A use case is **one Markdown file** under
`specs/requirements/capabilities/<slug>/use-cases/<slug>.md`, carrying **three layers**:

1. **Markdown prose** — the human explanation (goal, summary, derived flow narrative);
2. **OKF frontmatter** — identity, capability, traceability;
3. **a fenced ```usecase DSL block** — the precise, simulatable behaviour, validated against
   `mde-meta-model/schemas/use-case-dsl.schema.json`.

The DSL is the **source of truth for behaviour**. The prose explains it; it never contradicts it.
The DSL is AI-generated and AI-maintained — users review behaviour through the derived narrative,
diagrams, and simulation rather than by hand-editing YAML.

The DSL declares, in business terms: goal; actors (primary + supporting); trigger; `preceded-by`;
preconditions; input; typed context; steps; outcomes with postconditions; and conditions.

**Business analysis owns the whole use case** — behaviour *and* the operations/pages its steps
invoke, which are logical references (`employee-search`, `recommendAssignment`), not mechanics.
What does **not** belong: HTTP statuses, routes, table names, classes, source functions. A step
names *which* page or operation it invokes; how that resolves to a route or a component is design.

### The DSL, in one breath

- a **step** carries one or more **operations** that enrich a typed `context`, invokes another
  use case (`use:`), or **suspends until a business event** (`wait-for:`);
- `next` branches on side-effect-free **expressions** over context, each with a human **label**,
  routing to `to-step: <id>` or `outcome: <id>`;
- **business rules live inside the operations** — the use case never encodes domain policy in a
  branch. `result.authorizationRequired === true` is orchestration; `allocation + proposed > 100`
  is a business rule and belongs in the operation that produced the value.

### Where time passes, model the wait explicitly

Some transactions do not complete in one sitting. An obligation is raised now and resolved hours
or days later, often by a **different actor**. Model that pause as a step that suspends:

```yaml
  await-owner-response:
    sequence: 3
    narrative: The obligation waits until its owner opens it.
    wait-for:
      event: notification-owner-opens-obligation
      actor: client-relationship-owner       # usually NOT the primary actor
      carries: [ownerDecision]
      timeout: P3D                           # the business deadline, if there is one
    next:
      - when: context.ownerDecision === "acknowledged"
        label: The owner acknowledged the impact
        to-step: record-resolution
      - otherwise: true
        label: The deadline passed with no response
        outcome: escalated-unresolved
```

This applies particularly to **client-notification resolution**, which may occur long after the
obligation is created.

Why it must be explicit rather than glossed:

- **The use case otherwise claims something false.** Steps written back-to-back read as one
  uninterrupted sitting. A reader signing off the behaviour sees an immediacy the business cannot
  deliver.
- **The actor changes at the boundary.** The wait is usually there *because* someone else acts
  later; a step that silently switches actor mid-flow hides the handoff.
- **A test would drive straight through it.** With no declared suspension a scenario proceeds
  directly from raising the obligation to resolving it, proving a path the real system never takes
  in one transaction. The wait is where a test must stop, resume, or simulate elapsed time.
- **The deadline is business behaviour.** `timeout` and its expiry branch are a real outcome
  (escalation, lapse) — an unbounded wait with no expiry path is usually a modelling gap, not a
  business rule that happens to be missing.

A wait is **not** a mechanic: name the business event (`notification-owner-opens-obligation`), never
a queue, topic, poller, or webhook. How the resumption is delivered is design.

### A step is a unit of business interaction, not a function call

This is the rule that decides whether a use case reads as behaviour or as a call stack.

A **step** is what a business reader would name as *one thing that happens*: "the employee
prepares and submits a leave request." The several **operations** that realise it — open the
workspace, save a draft, submit — live **inside** that step, in `operations`.

```yaml
prepare-and-submit-request:
  sequence: 1
  narrative: The employee prepares and submits a leave request.
  operations:
    - action: load-page
      target: leave-request-workspace
      invokes: create-draft
      output: { context.leaveRequest: leaveRequest }
    - action: use-page                 # same page, still open
      target: leave-request-workspace
      invokes: submit
      output: { context.result: result }
  next:
    - when: context.result.status === "submitted"
      label: the request was submitted
      outcome: submitted-for-review
    - otherwise: true
      label: the employee cancelled before submitting
      outcome: draft-cancelled
```

**The page is where the actor works, and it stays open.** `load-page` takes them there;
`use-page` fires a further control on the page already open. The use case addresses the page and
the **control** (`invokes:`) — never the API calls the page makes internally, never its
field-level validation. That is the page's business (`page-spec`), and restating it here
duplicates the page's behaviour inside the orchestration.

The anti-pattern — one step per service call:

```yaml
# ❌ a call stack, not a business flow
capture-draft:      operations: [{ action: service, target: leave-request.prepare-draft }]
validate-details:   operations: [{ action: service, target: leave-request.review-details }]
check-eligibility:  operations: [{ action: service, target: leave-request.check-eligibility }]
submit:             operations: [{ action: service, target: leave-request.submit }]
```

Each is a mechanic, not a business step. `validate-details` is the page keeping Submit disabled;
`check-eligibility` is a **rule inside** the submit operation, surfacing as a result the next
branch reads.

**The tell:** a use case that declares actors but carries no page operation has modelled human
interaction as system calls. Where a person acts, the step targets the **page** they work in.

### …and the opposite error: all pages, no system

The rule above has a mirror image, and over-applying it is just as wrong. A page step captures what
the **actor** does. The **system behaviour between interactions** — submitting, checking
eligibility, notifying, deciding — is an `api` or `service` operation, and those are where entity
operations actually get invoked.

**The inverse tell:** a use case whose steps are **all pages, invoking no operations**, has
modelled the UI and left out the system. Every entity operation the transaction performs must be
invoked by some step — that is what `designOpCoverage` measures.

A well-formed step usually carries **both**: the actor acts on a page, and the operation their
choice triggers runs in the same step.

```yaml
# ✓ the actor acts, and the system responds
prepare-and-submit:
  operations:
    - action: load-page
      target: leave-request-workspace
      choice:
        - invokes: submit-request
        - invokes: cancel-draft
      output: { context.chosen: page.action }
    - action: api                      # what submitting actually does
      target: leave-request.submit
      condition: context.chosen === "submit-request"
      output: { context.result: response }
```

### Only operations the step GENUINELY executes

`operations` is an **execution sequence**, not an inventory of what the step is related to. Listing
an entity's whole CRUD and lifecycle surface — create, update, delete, approve, cancel — as though
one run performs them all is the third way a use case stops describing behaviour:

```yaml
# ❌ an inventory posing as a flow — no run does all of these
manage-request:
  operations:
    - { action: api, target: leave-request.create }
    - { action: api, target: leave-request.update }
    - { action: api, target: leave-request.cancel }
    - { action: api, target: leave-request.submit }
    - { action: api, target: leave-request.approve }
```

It reads as a transaction that creates, then edits, then cancels, then submits, then approves the
same record. No execution does that.

Two rules follow:

- **An operation belongs in a step only if that step's run performs it.** Operations the *use case*
  never performs do not appear at all; the entity's `## Operations` table is the inventory, and it
  is a different artifact for a reason.
- **Alternative operations attach to the CHOICE that causes them** — guarded by
  `condition: context.chosen === "<control>"`, as in the example above — never listed flat as if
  they ran one after another. If two operations can never both run, saying so is the whole point.

**Page-internal API behaviour stays in the page realization.** A page fetching reference data,
re-validating a field, or refreshing a list is the page's business (`page-spec`), not the use
case's. It appears in the use case only when the use case **orchestrates** it — when the result
routes a branch or the transaction depends on it. Otherwise the orchestration absorbs the page's
implementation and the two drift.

### The actor's choice

Operations run in sequence, but a page usually presents **alternatives** — Save, Submit, Cancel —
and the actor takes one. That is a fork, and it has its own construct:

```yaml
operations:
  - action: load-page
    target: leave-request-workspace
    input: { employee: context.employee }
    choice:                              # exactly ONE is taken
      - invokes: save-draft
        output: { context.leaveRequest: leaveRequest }
      - invokes: submit
        output: { context.result: result }
      - invokes: cancel-draft
    output: { context.chosen: page.action }    # which option was taken
next:
  - when: context.chosen === "cancel-draft"
    label: the employee abandoned the request
    outcome: draft-cancelled
```

Do **not** express alternatives as guarded operations. A `cancel-draft` operation guarded by
`condition: context.leaveRequest.cancelled === true` tests the very thing the operation is meant to
cause, and the flag it reads is produced by nothing.

**The choice is a business fact.** That the employee *can* abandon the request is what makes
`draft-cancelled` an outcome that must be proven. Which button carries it, its label, and its
placement are page facts (`page-spec`). Every option names its **control**, so each stays joinable
to what the page declares it renders — and "was this choice ever exercised?" becomes a coverage
question. A Cancel no scenario ever selects is an untested path through a real business outcome.

### What the use case does NOT record about mechanics

A step's operation names the page and the control. It does **not** carry:

- **the entity operation** — derivable from the panel's declared `renders-operation` plus `invokes`;
- **the API path** — the HTTP contract is the generated `openapi.yaml` (code-first); a path written
  here duplicates generated output and drifts the moment a route changes;
- **an `interaction` restating `invokes`** — the control is already named;
- **a persistence sentence** — unverifiable prose, and the entity's `## Storage View` already owns
  what a row holds. What the use case legitimately says about state is `output:` (what enters
  context) and the outcome's `postconditions:` (what is guaranteed after).

Which leaves design with exactly one additive fact on a use case: **`test-layers`** on each
condition. Everything else design contributes is *resolution* — checking a reference points at
something real — not new content written into the file.

### Step identity and sequence

Every step has a **stable id** (`select-employee`) and a **sequence** number.

- The **id** is identity, and the **only join key**. Conditions, evidence, and coverage all join on
  it. Inserting or reordering steps never breaks a join.
- The **sequence** is the step's place in the readable narrative. It is **derived** from the graph —
  walk from the entry step, numbering each step reached, then continue the count through the
  remaining steps. Flat numbering; no sub-numbering.

Sequence is derived *and written down*, so the file reads as an ordered use case. Because it is
derived it is never hand-authored: a sequence contradicting the graph is an error, not a
preference. **Nothing ever joins on the sequence number.**

### Conditions — what must be proven

A use case's important outcomes are captured as **conditions** — the behavioural spine that design
realizes and testing proves. A condition states, in business language:

- a **semantic title** — e.g. *Assignment Exceeding Capacity Is Rejected*;
- a **situation** — the relevant starting condition;
- **one precise expected result** — the required ending condition.

```text
When this situation exists, this result must happen.
```

Conditions are declared in the DSL and attach to what they are about — most to the **step** they
exercise, **by step id** (`at-step: submit-recommendation`); those not about a single step (the
final transaction outcome, authorization at entry, traceability) attach to the use case itself.

```yaml
conditions:
  - title: Over-Capacity Allocation Requires Authorization
    at-step: submit-recommendation
    situation: the proposed allocation would exceed the employee's remaining capacity
    expect: the recommendation is held for authorization rather than accepted
```

A condition has **one** expected result: do not combine a valid case and its rejection in one
condition; they are separate conditions. A use case normally needs conditions for: successful
completion; important alternate outcomes; business-rule rejection; invalid or missing information;
authorization; and applicable state transitions — driven by **business importance and risk**, not
a fixed count.

**A condition is the claim; a scenario is its executable proof.** The condition states what must be
true; a test scenario supplies concrete data and observes whether it was. Conditions are declared
in the specification and are the **primary coverage denominator** — which is what lets the method
state an obligation *before* anyone writes a test for it. A condition must **not** restate a
threshold or formula: *"over-capacity"* names the situation the rule decides; it does not encode
what the limit is.

### What the use case must not contain

- **Business rules** — never referenced. Rules govern the *operations* a step invokes; the use case
  reaches them only transitively. Rule coverage comes from execution evidence, not a static ref.
- **Domain policy in a branch** — thresholds, formulas, date arithmetic (see the boundary above).
- **Application mechanics** — HTTP statuses, routes, table names, classes, source functions.
- **A `## Realization` section** — retired. The DSL carries the step's operation directly; design
  enriches it in place rather than restating it in a parallel section (see `use-case-realization`).

### Preceded By — the capability journey, derived not stored

A capability is usually a **journey** of several use cases in sequence (request → match → approve →
activate → complete). That journey is **not** a separate `workflow.md` artifact — storing the
sequence separately would duplicate what the use cases already imply and drift from them. Instead,
each use case declares its predecessor(s) in the DSL:

```yaml
preceded-by:
  - submit-staffing-request
```

- The ordering fact lives with the use case that owns it — "matching comes after a request exists"
  is a fact *about matching*, so it sits on the matching use case, not a distant file.
- Several predecessors are allowed (a use case reachable from more than one path); the journey is a
  **graph** (DAG), not only a straight line. Edges **must be acyclic** and every reference must
  **resolve** to a real use case **in the same capability**.
- **Do not restate** the predecessor's trigger or outcome — reference it. The journey is a
  **derived view** rendered by walking the edges.

`preceded-by` lives in the DSL (not a prose section) because it is checked against the
preconditions declared beside it: if A is preceded by B, some outcome of B should establish what
A's preconditions require. An edge whose endpoints share no referenced entity is almost always a
modeling error.

### The journey contract: a predecessor's postcondition must MATCH the successor's precondition

An edge is a **claim about state**: "after B, A is eligible." That claim is only verifiable if the
two ends are written in the same terms. So for every edge `A preceded-by B`, **each of A's
preconditions must be established by a postcondition of at least one of B's outcomes** — the same
expression over the same context key:

```yaml
# request-leave
outcomes:
  submitted-for-review:
    postconditions:
      - context.leaveRequest.status === "submitted"

# approve-leave-request
preceded-by: [request-leave]
preconditions:
  - context.leaveRequest.status === "submitted"
```

This is what makes the capability journey **mechanically verifiable** rather than a drawn arrow:
the edge now asserts something a checker can confirm, and a mismatch is a real defect — either the
predecessor does not actually leave the world in the state the successor needs, or the two use
cases describe the same state in different words (`status === "submitted"` vs
`status === "pending-approval"`), which is a modeling error that would otherwise surface only at
runtime.

**Not every outcome need satisfy it** — a use case has failure and cancellation outcomes that
deliberately do *not* enable the successor (a cancelled draft must not make approval eligible).
The requirement is that **at least one** outcome does: an edge no outcome enables is unreachable,
and that is precisely the defect worth catching.

A precondition that no predecessor establishes, or a use case with `preceded-by` and no
preconditions at all, means the ordering fact is asserted but never grounded — the journey renders
correctly and proves nothing.

### Business transaction coherence

The trigger, flow, and outcome must be causally connected:

```text
business condition or need
→ driving business object
→ actor action or decision
→ business state change
→ need resolved, reduced, deferred, rejected, or recorded
```

The driving business object introduced by the trigger remains visible through the main flow and
outcome. When the trigger is an immediate event with no durable object, the use case states that
explicitly.

The Business Goal states the business result. Creating or updating a record is normally the
mechanism or result, not the goal itself.

### Trigger discipline

A use case has one primary triggering business condition. A trigger joined with `or` is reviewed
for accidental combination of different transactions. If the alternatives require different
starting objects, actors, decisions, flows, or outcomes, split them into separate use cases.

### Actor participation

Every supporting actor must participate in the flow by supplying information, deciding,
approving, confirming, receiving, or being notified. A named actor with no interaction is removed
or the missing interaction is added.

The primary actor must have the business authority needed to achieve the declared outcome. If
another actor must approve or confirm it, the flow and resulting status say so.

### Preconditions and entry consistency

Every object or condition required by the first substantive flow step is established by:

- the trigger;
- a precondition; or
- an explicit early retrieval or creation step.

Do not silently rely on an unstated request, demand, approval, availability view, or prior state.

### Main-flow discipline

The **primary flow** is the chain of **first branches** from the entry step — first match wins, and
that same ordering identifies the main line. No marker declares it; the expected case is written
first. Where correctness forces a narrow guard ahead of a broad one, evaluation order wins and the
narrative bends, because order determines behaviour.

The primary flow should normally terminate at the use case's successful outcome. A primary chain
ending at an exceptional outcome signals branches ordered against the grain of the story.

The main flow:

- follows the primary actor's business goal;
- carries the driving object through the transaction;
- names material system decisions and validations;
- identifies when supporting actors participate;
- states the commit or business decision;
- reconciles the result and materially impacted objects.

UI control details belong in Page Spec panels/actions unless they are necessary to explain the
business transaction.

### Alternate outcomes are branches, and are claimed by conditions

An important alternate outcome (a path that pursues the same business goal but ends differently) is
a **branch in the graph** — a `when` with its own label routing to another step or outcome — and
its importance is claimed by its **own condition** (situation + expected result). There is no
separate alternate-flow section: the graph carries the path, the condition carries the obligation.

Subsequent lifecycle operations such as cancel, complete, reopen, or revise normally become their
**own use cases** unless they are truly branches before the original transaction completes. The
per-object before/change/after state-change *table* is design mechanics, not business analysis —
the business use case states the outcome.

### Rules and lifecycle consistency

Every validation, decision, eligibility test, calculation, exception, approval requirement, and
state guard in the flow resolves to:

- a business rule; or
- an entity lifecycle operation/guard.

Every lifecycle action named in the use case resolves to a valid source state, operation, permitted
actor, guard, and resulting state. Important lifecycle operations should be exercised by at least
one use case or explicitly declared administrative/system-only.

### Open-question challenge

`Open Questions: None` is accepted only after checking unresolved decisions about:

- driving and result object boundaries;
- actor authority and approval;
- quantities and fulfilment;
- relationship cardinality;
- lifecycle ownership;
- exceptions and override authority;
- cancellation/reversal impact;
- concurrency and stale information where material.

Questions discovered in the use case are mirrored into the work's `work/current/questions.md` through
`open-questions-tracking`.

## Rationale

**Why the call-stack shape is damaging, not merely inelegant.** Written as one step per service
call, the use case has **no actor** — no page operation anywhere — so page coverage sees nothing
exercised, and the graph becomes the implementation rather than the behaviour.

**The mirror-image failure, in full.** A use case that is all pages and no system reads as though
pressing a button were the whole transaction:

```yaml
# ❌ the UI with the system left out
prepare-request:   operations: [{ action: load-page, target: leave-request-workspace, invokes: submit }]
                   # …and nothing else. What did submitting DO?
```

Nothing invokes `leave-request.submit`, so no entity operation is exercised, no rule ever fires,
and the branch that follows has no result to read. An app whose use cases invoke almost none of
its declared operations has specified its screens rather than its behaviour.

**Why the inventory anti-pattern produces false green.** `designOpCoverage` counts every listed
operation as invoked, so an operation nothing actually exercises reports as covered — the same
false green as a scenario claiming paths it never took. That is why the damage is measurable
rather than stylistic.

## Audit

Judge whether each use-case describes **the real business behaviour**, or is generic
"transaction" scaffolding that would fit any entity. There is no running app — read each
use-case's DSL and derived flow against the domain it claims to capture.

The tell of a fake flow is **abstract placeholder language**: steps like "the actor starts
the transaction", "selects or supplies the driving object", "the result object is created or
updated", "impacted objects are reconciled" — filler that names no concrete field, state, or
decision. A real flow names *what actually happens*: which fields change, which status
transitions (e.g. active → inactive), what the actor sees and confirms, what is recorded. Compare
use-cases across the app: if every flow reads as the same six generic sentences with only the
entity name swapped, they are template shells.

Three tells specific to the DSL:

- **Branch labels that restate their expression** — *"status equals rejected"* rather than *"the
  recommendation was rejected"*. The label is what a business reader sees; a transliteration of the
  JavaScript means no one wrote the meaning down. Worse is a label that **contradicts** its
  expression — no validator can catch that, so it must be read.
- **Conditions that restate thresholds** — *"allocation above 100% is rejected"* embeds the rule in
  the claim. The condition names the situation; the rule owns the number.
- **A context whose values nothing produces** — a declared key no step's `output` ever writes is
  either dead or a step is missing.

Report each use-case as **concrete** (a builder could implement it without inventing the
behaviour) or **generic** (transaction boilerplate — sections filled, behaviour unspecified).
A use-case with all sections present but a placeholder flow is not a real requirement.

## Checks

- Does every use case carry a **parseable ```usecase DSL block** that validates against the
  use-case DSL schema — goal, actors, trigger, context, steps, outcomes, conditions?
  · evidence: the fenced ```usecase block per use-case file
  · when: static

Verification predicate (specification for a future collector; not executable):

```text
# dslValidity (app.useCaseDsl in model.mjs): every use-case file must carry a
```usecase block that
# PARSES and validates — structure (step = operations XOR use; page ops name a control;
# flat branch target; otherwise last), references (every to-step/outcome resolves; every
# condition's at-step names a real step; every context key referenced is declared), reachability.
#
# THIS GATE IS THE ANTI-VACUITY GUARD. Every downstream coverage figure (operations, pages,
# conditions, branches) takes its DENOMINATOR from this DSL. A file whose block is missing or
# unparseable yields zero steps and zero operations — and every one of those gates would then
# report COMPLETE because it found nothing uncovered. That is a false green, and it is worse than
# a red. An absent or broken DSL is a HARD FAILURE, never a use case with nothing to cover.
WHEN  $app.useCaseDsl.inScope IS "true"
THEN  $app.useCaseDsl.valid IS "true"
  ELSE "use-case DSL is missing or invalid — ${$app.useCaseDsl.invalidCount} of ${$app.useCaseDsl.total} use case(s): ${$app.useCaseDsl.errors}. Every use case must carry a parseable ```usecase block; coverage denominators are read from it, so an unreadable DSL would make every downstream gate blind-pass."
```
- Is each use case capability-scoped, with business goal, actor(s), one primary trigger, steps,
  outcomes, and **conditions** — expressed in business language, without HTTP/route/table
  mechanics?
  · evidence: use-case files under `capabilities/<slug>/use-cases/`
  · when: static + AI review
- Does every use case define **conditions**, each with a semantic title, a situation, and exactly
  **one** precise expected result — and does every important outcome (success, key alternates,
  business-rule rejection, invalid input, authorization, state transitions) have a condition,
  without combining opposite outcomes in one condition?
  · evidence: the DSL's `conditions` block
  · when: static + AI review
- Does each condition attach to exactly one node — a **step by id** (`at-step`) or the use case
  itself — with every `at-step` resolving to a declared step (no floating or duplicated
  conditions)?
  · evidence: `at-step` values vs. declared step ids
  · when: static

Verification predicate (specification for a future collector; not executable):

```text
# conditionAnchors (app.conditionAnchors): every condition's `at-step` must resolve to a step id
# DECLARED in the same use case's DSL. This is the join the whole test spine hangs on — a condition
# anchored to a step that doesn't exist is proven against nothing, and silently dropping it would
# shrink the coverage denominator (see dslValidity). Joins on step ID, never sequence number.
WHEN  $app.conditionAnchors.inScope IS "true"
THEN  $app.conditionAnchors.ok IS "true"
  ELSE "conditions are anchored to steps that do not exist — ${$app.conditionAnchors.danglingCount}: ${$app.conditionAnchors.dangling}. Every condition's at-step must name a declared step id in the same use case."
```
- Does each use case declare **`preceded-by`** in its DSL — the use case(s) that precede it (empty
  for a journey start) — with every reference resolving to a real use case **in the same
  capability**, the edges **acyclic**, and no restated predecessor trigger/outcome?
  · evidence: DSL `preceded-by` refs resolve within the capability; the graph is a DAG
  · when: static + AI review

Verification predicate (specification for a future collector; not executable):

```text
# precededBy (app.precededBy in model.mjs): the capability journey is the graph of `preceded-by`
# edges declared in each use case's DSL. Mechanical gate: every predecessor ref RESOLVES to a real
# use case in the SAME capability, and the graph is ACYCLIC. A dangling ref (predecessor missing /
# in another capability) or a cycle (a journey that loops) is a modeling error the AI shouldn't
# have to catch. Vacuous until use cases exist (inScope guards it).
WHEN  $app.precededBy.inScope IS "true"
THEN  $app.precededBy.ok IS "true"
  ELSE "the preceded-by journey graph is broken — ${$app.precededBy.danglingCount} dangling predecessor ref(s) (${$app.precededBy.dangling}) and ${$app.precededBy.cycleCount} cycle(s) (${$app.precededBy.cycles}); every preceded-by ref must resolve to a use case in the same capability and the edges must be acyclic."
```
- Does a **preceded-by edge cohere** — does some outcome of the predecessor establish what this use
  case's preconditions require (at minimum, do the two refer to the same entities/states)?
  · evidence: predecessor's outcome postconditions vs. this use case's preconditions
  · when: AI review
- Does each **precondition** of a use case with `preceded-by` **match a postcondition** of at least
  one outcome of at least one declared predecessor — the same expression over the same context key
  — so the journey edge is a verifiable claim about state rather than a drawn arrow?
  · evidence: `precededByContract` — this use case's `preconditions` vs. each predecessor's
    `outcomes[].postconditions`
  · when: static
- Does a use case declaring `preceded-by` declare **preconditions at all**, and does each
  predecessor outcome that is meant to enable it carry **postconditions**? An edge between two use
  cases that state no pre/postconditions asserts an ordering nothing can check.
  · evidence: presence of `preconditions` / `outcomes[].postconditions` on both ends of each edge
  · when: static

Verification predicate (specification for a future collector; not executable):

```text
# precededByContract (app.precededByContract): the JOURNEY CONTRACT. For every edge `A preceded-by
# B`, each of A's preconditions must be established by a postcondition of at least ONE of B's
# outcomes (same expression, same context key). This is what turns the edge into a mechanically
# verifiable claim — "after B, A is eligible" — instead of a drawn arrow.
#
# NOT every outcome must satisfy it: failure/cancellation outcomes deliberately do not enable the
# successor. At least one must — an edge no outcome enables is unreachable.
#
# Also fails the ungrounded cases: an edge whose endpoints declare no preconditions/postconditions
# at all asserts an ordering nothing can check. Vacuous until use cases with edges exist.
WHEN  $app.precededByContract.inScope IS "true"
THEN  $app.precededByContract.ok IS "true"
  ELSE "the capability journey is not mechanically verifiable — ${$app.precededByContract.unmetCount} precondition(s) established by no predecessor outcome (${$app.precededByContract.unmet}) and ${$app.precededByContract.ungroundedCount} edge(s) with no pre/postconditions to check (${$app.precededByContract.ungrounded}). Make the predecessor's postcondition MATCH the successor's precondition — the same expression over the same context key — or the edge asserts an ordering nothing can confirm."
```
- Is the **derived `## Flow` consistent with the DSL** — sequence numbers matching a walk of the
  graph from the entry step along first branches, and each step's narrative matching its `action`?
  · evidence: `## Flow` narrative vs. the DSL graph
  · when: static
- Does **every branch carry a human label** that states the branch's meaning rather than
  transliterating its expression — and does the label agree with what the expression tests?
  · evidence: `next[].label` vs. `next[].when`
  · when: static (presence) + AI review (fidelity)
- Does the use case invoke the **system behaviour** its transaction performs — at least one
  `api`/`service` operation where something is submitted, decided, or recorded — rather than
  consisting only of page steps? A use case that is all pages and invokes no operation has
  modelled the UI and left out the system: no entity operation is exercised and no rule can fire.
  · evidence: operation `action` mix per use case; entity ops invoked vs. declared
  · when: static + AI review
- Are **business rules absent** from the use case — no rule referenced, and no domain policy
  (thresholds, formulas, arithmetic over domain magnitudes) encoded in any branch expression?
  · evidence: branch `when` expressions + the absence of rule refs
  · when: AI review
- Is every use case associated with a capability rather than left unscoped?
  · evidence: use-case location / frontmatter
  · when: static
- Does the flow begin from the business condition and driving object established by the
  trigger/preconditions, and does the outcome reconcile that condition?
  · evidence: trigger + preconditions + steps + outcomes
  · when: AI review
- Is the Business Goal a business result rather than merely `create/update/delete/change status`
  on a record?
  · evidence: goal vs. the entity operations the steps invoke
  · when: AI review
- Does every supporting actor have an explicit participation in a step, approval, confirmation,
  notification, or decision — i.e. does each declared actor attach to at least one step where a
  human acts (a step with a `load-page`/`use-page` operation, or a `use:` step whose child use
  case they act in)? A declared
  actor attached to no step is a named participant who never participates.
  · evidence: `actors` vs. steps carrying `load-page`/`use-page` operations
  · when: static + AI review
- Does each alternate branch pursue the same transaction rather than introduce an unrelated
  or later lifecycle goal?
  · evidence: branch targets + outcomes
  · when: AI review
- Do lifecycle actions and business decisions resolve to declared entity operations?
  · evidence: step `operation.target` vs. entity `## Operations`
  · when: static + AI review
- Are application mechanics (HTTP statuses, routes, table names, classes, source functions)
  **absent** from the use case — deferred to design rather than stated here?
  · evidence: use-case body vs. the mechanics that belong in design
  · when: AI review
- Does each step list **only operations its run genuinely executes** — rather than an inventory of
  an entity's CRUD/lifecycle surface listed as though one execution performed them all (which makes
  `designOpCoverage` count operations nothing exercises as covered)?
  · evidence: a step's `operations` vs. what one run of that step performs
  · when: static + AI review
- Are **alternative** operations attached to the `choice` that causes them (guarded by
  `condition: context.chosen === "<control>"`), rather than listed flat as a sequence?
  · evidence: mutually exclusive operations vs. their `condition` guards
  · when: static + AI review
- Is **page-internal API behaviour** (reference-data fetches, field re-validation, list refreshes)
  left to the page realization, appearing in the use case only where the use case actually
  orchestrates it — its result routing a branch or the transaction depending on it?
  · evidence: `api` operations in a step vs. the page spec's own behaviour
  · when: AI review
- Where the transaction **continues later or under another actor** — an obligation resolved hours
  or days after it is raised, an approval that sits until someone opens it — does the use case
  model the pause as a `wait-for` step, rather than running the two sides together as one
  uninterrupted sitting?
  · evidence: steps spanning a change of actor or an elapsed-time boundary vs. `wait-for` presence
  · when: AI review
- Does each `wait-for` name a **business event** (not a queue/topic/webhook/poller), declare the
  context it `carries`, and — where a business deadline exists — route the `timeout` expiry to its
  own outcome rather than waiting unbounded?
  · evidence: `wait-for.event` wording, `carries`, and a `next` branch for the expiry
  · when: static + AI review

Verification predicate (specification for a future collector; not executable):

```text
# A wait-for must name a BUSINESS event, not a delivery mechanic. The resumption channel (queue,
# topic, webhook, poller, cron, subscription) is design; naming it here leaks mechanics into
# business analysis and pins the specification to one implementation.
EVERY $t IN $scope.trace WHERE $t.type IS "source"  AND  $t.path MATCHES "specs/requirements/.*/use-cases/.*\.md$"
THEN  $t.content NOT MATCHES "(?is)wait-for:\s*\n\s*event:\s*[^\n]*(queue|topic|webhook|kafka|sqs|sns|rabbit|poll|cron|subscri)"
  ELSE "a `wait-for` names a delivery mechanic (queue/topic/webhook/poller/cron) as its event — that is design, not business behaviour; name the business event that resumes the transaction (e.g. `notification-owner-opens-obligation`) and let design choose how it is delivered"
```
