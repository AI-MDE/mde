# Method Features

A Feature brings together the required result, reusable design guidance, implementation obligations and acceptance checks for an engineering concern. Features are the source the [Targets](../targets/README.md) are compiled from.

## Compiled into Targets

A Feature's `impacts` lists the Targets it contributes to, by Target id (`api`, `web-ui`, `testing`, …), and it has one `## Impact on <target>` section for each. [`scripts/compile-targets.mjs`](../scripts/compile-targets.mjs) copies each *Impact on* section into its Target, the Checks into each impacted Target's verification view (a ```` ```check target=<id> ```` block only into that Target's), and the *Audit* into the audit view of the first Target the Feature impacts (see [Targets](../targets/README.md#where-a-target-comes-from)). *Rationale* and *Detail* compile nowhere: they hold the reasoning and fuller guidance, with examples, behind what compiles. A Feature with no `impacts` compiles nowhere. Change a Feature, then recompile; the Method contract test fails while a Target is out of date.

When one Target's id begins another's (`api`, `api-design`), put a Feature's *Impact on api* section before its *Impact on api-design*: the compiler takes the first section whose heading begins with the id.

## Ownership and authority

The current Meta-model defines concept meaning and structure. Application Specs record selected requirements and realization decisions. Architecture and Technology constrain techniques. Strategy controls activities, gates, rigor and explicit waivers. Work holds unresolved questions, execution findings and evidence.

A Feature may recommend implementation techniques without declaring them selected or already supported. Catalog membership and static markers do not prove implementation. Guidance must not invent business policy or silently replace resolved project choices.

## Definition format

- Frontmatter: semantic name, title, origin, relevant output concerns in `impacts`, and existing default metadata.
- Purpose: the required result and why it matters.
- Applicability: when the concern is relevant and the decisions it depends on.
- Impact sections: requirements and guidance for each relevant concern; `impacts` must match these sections.
- Checks: acceptance questions and evidence expectations. They describe what must be established, without claiming an automatic verifier exists.
- Optional detail: rationale, examples, alternatives and review guidance where useful.

Examples of source paths, tools and report locations must be resolved through the initiative manifest, current Meta-model and selected Design. `default: n/a` is retained historical metadata, not an instruction to activate every Feature. Detailed selection/scope metadata and the proposed unified Feature/Aspect representation remain subsequent decisions.

## Catalog boundaries

Folders support browsing and do not select execution scope. Product behavior, structural choices and engineering practices have different applicability. A Feature selected for a concern does not make every application entity or every layer applicable.

Object-attached concerns currently use the separate [Aspect catalog](../metamodel/aspects.json). This cleanup preserves that state while the proposed unification is discussed. Aspects do not belong to a Target or derive their vocabulary from Method Feature ownership.

## Verification

Checks require actual artifacts, execution or a recorded semantic review appropriate to the obligation. Missing, stale or unsupported evidence cannot count as passed. Strategy determines gate decisions and waivers. An independent trigger and guarded acceptance/release action still require executable implementation.

The obsolete collector predicates have been removed from Feature definitions. Their source remains recoverable in Git and the migration source map. Future verifier implementation must be based on current concepts and explicit checks, not assumed from renamed fields.

See [index](index.md) for all definitions and [cleanup record](../../work/current/feature-cleanup.md) for this revision.
