# MDE Product Summary

MDE is an **AI-facilitated software engineering framework** for building, integrating, enhancing, and supporting software systems.

MDE provides a shared knowledge structure, engineering methods, strategies, workflows, and verification guidance that help people and AI work together with greater continuity, understanding, and engineering discipline.

The user works primarily with an AI agent, but MDE is not invisible. Teams need to understand the basic MDE model, how project knowledge is organized, how work is structured, and how the AI uses the framework. The AI handles much of the mechanics of applying the method, while people provide intent, judgment, correction, and important decisions.

> **The team understands and directs the framework. The AI helps apply it.**

## Value

MDE gives AI-assisted software development a durable engineering context around the code.

It helps a team preserve and evolve its understanding of the application, connect intent to implementation, understand the impact of change, make architecture and engineering decisions visible, apply appropriate methods and standards, and verify that work satisfies its intended purpose.

This reduces dependence on isolated conversations, individual memory, tickets, and source-code archaeology. It gives developers, reviewers, architects, team leads, and AI agents a shared basis for understanding what the system does, what is changing, why it is changing, what else may be affected, and how the result was verified.

The objective is AI-assisted engineering that is more coherent, explainable, repeatable, reviewable, and governable without giving up the speed and flexibility of AI-assisted development.

## Three ways of working with MDE

MDE supports progressively deeper engagement with the framework.

### Set up

The user can ask the AI to set up MDE for a project. MDE provides setup instructions that allow the AI to establish the framework, understand the project context, recommend suitable defaults, and configure an appropriate level of rigor.

### Use

This is the normal mode. The user works with the AI toward an engineering objective such as building a new application, integrating systems, enhancing an application, or supporting and maintaining an existing application.

MDE provides the AI with instructions and reusable methods for approaching that work. The user remains aware of the knowledge base and work structure, guides intent, reviews important knowledge and decisions, and remains in control.

### Extend

Advanced teams can extend MDE itself for different organizations, applications, technologies, targets, and ways of working. They can add or adapt strategies, workflows and their verification targets, standards, architecture guidance, domain patterns, and other reusable methods.

This allows an organization to progressively teach its AI agents how that organization wants software engineering to be performed.

## Adjustable rigor

MDE is a suggestive framework, not a rigid methodology. The team chooses the level of discipline appropriate to the work by choosing a [Strategy](operating-concepts.md#strategy--how-mde-orchestrates-the-work):

- **Prototype** — show the application before building it: diagrams, sample data, and pages on the MDE runtime, with the lightest touch.
- **Guided** — build with momentum: gaps stay visible, controls are advisory, and the work is verified when the user asks and before a release.
- **Controlled** — build with rigor: choices confirmed, every stage verified as it completes, and releases proven by the Evidence.

These are ways of applying the same framework, not separate products. A project owns its copy of the Method, so a team can make particular controls lighter or stronger, or write a Strategy of its own, such as one with the governance, standards, and approvals an enterprise requires.

## Proof, not claims

Whatever the Strategy, MDE separates three kinds of checking:

- **Verify** — what MDE does by script: `mde verify` builds the application, runs its tests, and measures how much of the specifications is built and tested, on one Evidence page.
- **Audit** — what a second AI agent, one that did not build the work, judges: the concerns no script can settle.
- **Review** — what people decide: their feedback and approvals, in the Workbench.

The result is a statement a reviewer can check, such as "87 of 87 operations tested, 15 of 15 use cases", rather than an assurance that the work is done.

## Adaptive by design

MDE is not only configurable; it is adaptive.

The knowledge base evolves as the application and the team's understanding of it evolve. The methods can also evolve as the AI observes how the team actually works.

If the AI notices recurring behavior, preferences, constraints, or changes in working style that indicate the current strategy, workflow, verification level, or other method guidance no longer fits well, it should suggest an adaptation.

Meaningful method changes are proposed rather than silently imposed. The AI explains the reason for the proposed adjustment and obtains agreement when the change materially affects the way the team works, governance, verification, architecture, or standards.

This creates a continuing learning cycle:

```text
Work -> Learn -> Suggest Adaptation -> Confirm -> Improve the Method -> Continue
```

MDE therefore learns at multiple levels: the application, the way the team works, and the reusable framework itself.

## Human, AI, and MDE

The relationship can be summarized as:

> **Human — provides intent, understanding, judgment, correction, and important decisions.**  
> **AI — facilitates and performs much of the engineering work.**  
> **MDE — provides the shared knowledge structure, methods, and engineering guidance.**

MDE does not attempt to make engineering methodology disappear. It makes the method AI-facilitated, adaptable, and easier to apply consistently.

## The Workbench

The [MDE Workbench](workbench.md) is the visual companion to the framework. A team can do its engineering through its AI agent, commands, repository, and existing development environment; the Workbench provides a richer way to navigate and understand the same knowledge and work, useful particularly for exploration, review, impact understanding, history, and governance.

It shows the Evidence as a dashboard, item by item, each with its count and its report. It is also where an application runs before it is built: a prototype runs on the MDE runtime in the Workbench, against sample data, and its generated pages start from the Workbench's App view.

The Workbench enhances the framework; it does not own it.

## Core positioning

MDE helps AI agents become better software engineering partners while keeping people engaged with the engineering model and in control of consequential decisions.

The team learns the framework. The AI helps operate it. The framework adapts as both the application and the team's way of working evolve.
