# Lessons from AI Hero for MDE

> Background reference from earlier MDE/MDEX work. Historical paths and workflow terminology may differ from the current product. See the [documentation index](README.md) for current guidance.

This note captures the main structural lessons MDE has taken from Matt Pocock's AI Hero approach. The goal is not to copy AI Hero, but to extract useful principles and adapt them to MDE's simpler model.

## 1. Commands and Skills Are Different Concepts

AI Hero distinguishes between user-invoked and model-invoked skills. MDE makes that distinction explicit by treating them as two separate concepts.

```text
Command = user-initiated intent
Skill   = AI-invoked capability
```

A **command** expresses what the user wants MDE to do, for example build, verify, review, or release.

A **skill** expresses a reusable capability the AI may invoke while performing work, for example testing, code review, domain modeling, architecture analysis, documentation, or debugging.

A command may cause the AI to use several skills. Skills may also be selected naturally by the AI when needed during ordinary work.

The important distinction is:

> Commands express user authority. Skills express AI capability.

This avoids having two kinds of skills with different invocation rules.

## 2. Chat Is Free-Form Input; Specs Are Structured Knowledge

The user should never be required to understand or maintain the MDE meta-model in order to provide knowledge.

The user is free to communicate naturally through chat: facts, ideas, questions, corrections, requirements, architectural thoughts, uncertainties, decisions, and rough observations.

The AI is responsible for understanding that input and determining what belongs in the application knowledge base.

```text
Chat
  |
  v
AI analysis
  - interpret
  - classify
  - relate
  - reconcile
  - trace
  |
  v
Specs
```

The AI, not the user, performs the classification.

It should also distinguish between different epistemic states. A tentative idea such as "maybe we should use Kafka" must not be treated the same as a confirmed decision such as "use Kafka for application events."

The resulting principle is:

> Chat preserves the user's input and intent. Specs preserve MDE's structured understanding of the application.

Traceability connects the structured knowledge back to its source when needed.

## 3. Chat, Work, and Specs Have Different Purposes

The newer MDE workflow does not require a formal plan before work begins. The user and AI may simply start discussing and working.

That creates three distinct information layers:

```text
CHAT
Raw human/AI interaction

WORK
A durable historical summary of what happened

SPECS
Durable current knowledge about the application
```

These should not be confused.

### Chat

Chat contains the detailed interaction between the developer and the AI. It may include exploration, rejected ideas, misunderstandings, alternatives, debugging attempts, corrections, and intermediate reasoning.

Most of this detail should not become normal application context.

### Specs

Specs represent what MDE currently understands to be true about the application: business knowledge, architecture, design, requirements, rules, entities, use cases, and other durable application facts.

Specs answer:

> What do we currently know about the application?

### Work

The `work/` folder provides the durable historical record of a completed piece of work. It is created from the conversation and the resulting changes rather than being required as an up-front plan.

A work record may capture items such as:

- original prompt or trigger;
- interpreted intent;
- important decisions;
- expected and actual impact;
- implementation changes;
- specification changes;
- verification performed;
- remaining or unresolved items.

Work answers:

> What happened, and what was the result?

The distinction can therefore be summarized as:

> Chat preserves the conversation. Specs preserve what we know. Work preserves what we did.

## Work Completion and Distillation

When a significant piece of work is complete, MDE should have a close-out workflow that examines the conversation, repository changes, specification changes, tests, and results.

The AI should distill that material into two outputs:

```text
Conversation + changes + verification
                |
                v
          AI distillation
           /           \
          v             v
       Specs           Work
   current truth   historical summary
```

Transient discussion remains available as history if needed, but it should not normally be loaded into future AI context.

A senior engineer or reviewer should be able to review the distilled work summary before the work is considered closed. If needed, they can drill back into the detailed conversation or implementation history.

This keeps the active knowledge base small and trustworthy without losing traceability.

## Resulting MDE Principle

The useful lesson from AI Hero is not a particular folder layout or workflow. It is the separation of reusable AI capability, durable context, and working interaction.

MDE adapts that into a simpler model:

```text
User
 |
 +--> Command ----> AI uses Skills
 |
 +--> Chat --------> AI Analysis --------> Specs
                         |
                         +---------------> Work
```

The user remains free to work conversationally. The AI carries the burden of classification, organization, traceability, and distillation.

That is the intended MDE direction: **low ceremony for the user, structured knowledge underneath.**
