---
type: feature
id: use-case-realization
title: Use-case realization
origin: mde
impacts:
  - application-design
default: n/a
---

# Use-case realization

## Purpose

Resolve each use case's **logical** references to their concrete application mechanics — without
replacing or rewriting its behaviour. Business analysis defined the behaviour *and* which operation
or page each step invokes; design resolves those logical ids to routes, components, statuses, and
persistence effects, and declares each condition's test layers.

The use case is **one file** with the DSL as its single behavioural source of truth — not two
competing specifications.

## Impact on application-design

**There is no `## Realization` section.** It is retired. The old model kept a parallel prose
section keyed by step number, restating each step's operation, page, and rules; the DSL now carries
`action` and `target` on the step's own operations, so restating them created a second
source of truth that could drift — and a join keyed by a *number* that broke whenever a step was
inserted.

Design instead works in two places:

**1. Resolution — logical id → concrete artifact.** The DSL names a page by slug
(`employee-search`) and an API operation by its operation id (`recommendAssignment`). Design makes
those resolve:

- a `load-page`/`use-page` target resolves to a **page spec** under `specs/design/pages/`,
  and its `invokes:` control to an operation that page actually exposes;
- an `api` target resolves to a declared **entity operation** (`<entity>.<op>`);
- a `service` target resolves to an application/domain service method.

Design does **not** copy these back into the use case. Resolution means the referenced artifact
*exists and matches* — the trace is the reference itself, checked, not a restatement of it.

Concretely, design must **not** write onto a step's operation: the resolved `entity-operation`
(derivable from the panel's `renders-operation` plus `invokes`), the `api` path (the HTTP contract
is the generated `openapi.yaml`), an `interaction` restating `invokes`, or a `persists` sentence
(unverifiable prose; the entity's `## Storage View` owns what a row holds). Each is either
derivable or owned elsewhere, and writing it here recreates the two-sources-of-truth problem that
retired `## Realization`.

**2. Condition test layers.** Each condition declares the layers at which it must be proven
(business acceptance / API / UI / focused service or rule). This is the one genuinely additive
design fact about a use case, and it lives on the condition in the DSL:

```yaml
conditions:
  - id: over-capacity-requires-authorization      # stable join key — scenarios prove THIS
    title: Over-Capacity Allocation Requires Authorization   # business prose, freely editable
    at-step: submit-recommendation
    situation: the proposed allocation would exceed the employee's remaining capacity
    expect: the recommendation is held for authorization rather than accepted
    test-layers: [api, ui]                        # DESIGN-RESOLVED
```

### Design-resolved properties are MARKED, not moved

Design adds a small number of implementation-facing facts to the one use-case file
(`test-layers`, `expected-api-status`). Each is marked `# DESIGN-RESOLVED` where it appears, so a
business reader can see at a glance which properties are theirs and which design supplied — and so
a later reviewer does not mistake a design fact for a business commitment.

Marking is what makes **one evolving file** safe. The alternative — a second, design-flavoured copy
of the use case — duplicates the business flow, and the two drift the moment either is edited. The
DSL stays the single behavioural source of truth; design annotates it in place and never restates
the flow, the steps, or the conditions' meaning.

Design is *faithful*: it must not change the actor, intent, steps, or any condition's situation or
expected result. If design finds the behaviour must change, the **DSL is updated first**, through
the governed change process — design never quietly overrides business.

**Business rules are not named here.** The old realization carried a `rule:` uri per
reject-condition. That is gone: the use case never references rules (see `use-case-catalogue`) —
rules govern the *operation* a step invokes, and rule coverage comes from **execution evidence**
that the rule fired, not from a static claim. A reject-condition's test still asserts the
structured rule **concept-id** in the error response (per `api/business-rule-responses.md`); that
assertion lives in the test, and the evidence it produces is what proves the rule.

### Joins are by step id, never by number

Everything attaching to a step — a condition, an evidence record, a coverage entry — joins on the
step's **id**. Sequence numbers are narrative presentation only.

This is not stylistic. A number encodes *position*, so inserting a step renumbers everything after
it and every join keyed by number silently points elsewhere — nothing errors, the traces just
become wrong. An id encodes *identity*: it survives reordering, and a bad reference fails loudly.

### Coverage denominators come from the DSL

A business API operation exists because a **use-case step invokes it**; a rendered UI operation
exists because a **step needs user interaction**. An entity operation does not automatically
require a public endpoint or a UI control — it does when a step invokes it. Explicitly technical
operations (health, runtime management) are classified separately.

The denominator is read from the **DSL's steps**, not from a prose restatement of them. This is
what makes it sound: the operations table and the page inventory exist independently of any test,
so an operation nobody invokes stays visible in the denominator instead of quietly leaving it.

## Audit

Judge whether each use case's steps **resolve to real application artifacts**, or name logical ids
that nothing implements.

For a sample of use cases: does every operation's `target` resolve — a page target to a real page
spec (and its `invokes:` control to something that page exposes), an `api` target to a declared
entity operation, a `service` target to a real service method? Does every condition declare **test layers** appropriate to what it claims (a UI-visible
outcome tested only at the service layer is under-specified)? And is the design **faithful** — the
actor, intent, steps, and each condition's situation/expected result unchanged (a design that
silently alters behaviour rather than updating the DSL first is drift)?

Watch for the inverse gap too: an application page or endpoint that **no step invokes**. That is
either a missing use case or dead surface, and it is invisible unless someone looks from the
application back toward the specification.

Report each use case as **resolved** (every target resolves, conditions carry test layers,
faithful to the DSL) or **unresolved/drifted** (dangling targets, conditions with no layers, or
mechanics contradicting the behaviour).

## Checks

- Does every operation's **`target` resolve** to a real artifact — a page target to a page spec
  (with its `invokes:` control exposed by that page), an `api` target to a declared entity
  operation, a `service` target to a service method?
  · evidence: DSL operation `target`/`invokes` values vs. page specs / entity `## Operations`
  · when: static

Verification predicate (specification for a future collector; not executable):

```text
# stepTargets (app.stepTargets in model.mjs): every operation's `target` must resolve to a real
# artifact of the declared action — page slug -> page spec (and `invokes:` -> a control that page
# exposes), api target -> declared entity operation, service -> service method. A dangling target is a step that cannot be built, and (per the
# denominator rule) it must FAIL rather than be dropped: silently ignoring an unresolvable target
# would shrink both sides of every operation/page coverage figure at once and report clean.
WHEN  $app.stepTargets.inScope IS "true"
THEN  $app.stepTargets.ok IS "true"
  ELSE "use-case steps target artifacts that do not exist — ${$app.stepTargets.danglingCount} dangling: ${$app.stepTargets.dangling}. Every operation `target` must resolve to a page spec, a declared entity operation, or a service method."
```
- Does **every declared entity operation** get invoked by some use-case step (or is it explicitly
  classified as technical/administrative)?
  · evidence: entity `## Operations` vs. `api` operation targets across all use cases
  · when: static — gated by `designOpCoverage` in `entity-operations-and-access` (the entity owns
    the denominator)
- Does **every condition** declare the **test layers** at which it must be proven, appropriate to
  what it claims?
  · evidence: `test-layers` per condition in the DSL
  · when: static + AI review
- Is the design **faithful** — actor, intent, steps, and each condition's situation and expected
  result unchanged (any needed behaviour change made in the DSL first, through the governed change
  process)?
  · evidence: the DSL vs. the resolved application artifacts
  · when: AI review
- Does every **business API operation** and **user-facing page** trace back to a step that invokes
  it (no orphan endpoint or page; technical surfaces classified separately)?
  · evidence: routes / page specs ↔ step targets
  · when: static + AI review
  · when: static + AI review
