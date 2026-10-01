---
type: target
id: TARGET-PROTOTYPING
title: Prototyping Target Profile
applies_when:

---

# Prototyping Target Profile

## Purpose

**DEPRECATED — not active. Do not rely on it.** The "prototype" is no longer a distinct,
explicitly-requested thing: the user may never ask for a "prototype" and instead produce UI
directly. This target's `applies_when` is intentionally **empty**, so `verification activity` never
auto-selects it and it composes no behavior or checks. Its former facets now live on the
**web-ui** target — role/user switcher and annotations as **dev-only `.env`-gated** affordances;
**guided workflows** always (when a capability defines workflows); the **model-derived fake-API
pipeline**, **single-tier live page**, and **data-source switch** as the
fallback-until-real-API path — and on **testing**. The file is kept for history; do not add
dependencies on it, and do not treat its absence from a work as a gap.

## Outputs

The artifacts a work loading this target must produce. `perEach` is the **Scope Type** — the upstream concept each output is produced for (a business capability, entity, use case, business rule, role, page, integration; `—` = one per app). The verifier reads this to check the work's manifest produced each mandated output, one per scope instance.

| output | resolves | path | perEach | when |
| --- | --- | --- | --- | --- |
| fake-api | _(target-native)_ | tools/fake-api/ | — | prototype-in-scope |
| role-switcher | _(target-native)_ | src/web/src/components/ (dev header) | — | prototype-in-scope |

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features


## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

