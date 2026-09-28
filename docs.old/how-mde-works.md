# How MDE Works

MDE has three major parts: the shipped **Method**, the **App setup**, and incremental **Plan execution**.

```mermaid
flowchart TD
    subgraph METHOD["A. METHOD — SHIPPED"]
        direction LR
        MF["Method Features"] -->|assembled into| T["Targets<br/>Output definitions<br/>Build instructions<br/>Checks"]
    end

    subgraph SETUP["B. APP — SETUP"]
        S["App Specs<br/>What the app requires"]
        DT["Desired Targets"]
        S --> DT
    end

    subgraph PLAN["C. PLAN — EXECUTION"]
        I["Plan Intent<br/>What must change"] --> D["Plan Analysis"]
        A["Current App<br/>What already exists"] --> D
        D --> SC["Derived Scope"]
        SC --> AT["Affected Targets"]
        AT --> O["Required Outputs<br/>Create · Modify · Delete"]
        O --> B["Build using<br/>Target Instructions"]
        B --> APP["Built App Increment"]
        APP --> V["Verification<br/>Run Target Checks"]
        V --> E["Evidence and Manifest"]
        E --> TR["Trace<br/>Intent · Specs · Targets<br/>Outputs · Checks · Evidence"]
    end

    T --> DT
    S --> D
    DT --> D
    T --> AT
```

## A. Method — Shipped with MDE

1. The Method contains reusable **Method Features**.

2. Method Features are assembled into complete **Targets**. Once incorporated, the Method Features disappear from the execution model.

3. Each Target defines:

   - the type of output it can produce;
   - the instructions AI follows to build that output;
   - the checks MDE runs to validate it.

The Method therefore provides a ready-to-use set of production contracts for outputs such as database schemas, business logic, APIs, pages, access control, tests, and documentation.

## B. App — Setup

1. During setup, the App selects and configures its desired **Targets** from those supplied by the Method.

2. **App Specs** describe what the application requires for those Targets.

3. Together, the desired Targets and App Specs establish what the completed App is expected to contain.

This setup defines the destination. It does not require the entire App to be produced at once.

## C. Plan — Execution

1. Development proceeds incrementally through **Plans**.

2. Each Plan begins with one or more prose **Intents** describing what must change.

3. During Plan Analysis, AI evaluates:

   - the Plan Intent;
   - the App Specs;
   - the desired Targets;
   - the current App.

4. From these inputs, AI derives:

   - the Plan scope;
   - the affected Targets;
   - the specific outputs to create, modify, or delete.

5. AI builds the required outputs using the instructions contained in the affected Targets.

6. After the build, MDE performs **Verification** by running the checks defined by each affected Target.

7. Verification confirms that the built result:

   - contains every required output;
   - conforms to the Target instructions and App Specs;
   - is consistent across related outputs;
   - satisfies the applicable checks;
   - has evidence supporting the result.

8. Verification must occur after the build because producing an output does not prove that the output is complete or correct. AI-generated changes may omit requirements, interpret intent incorrectly, or create inconsistencies between artifacts. Tests alone may confirm runtime behavior without proving structural conformance or complete coverage of the Plan scope.

9. MDE records the outputs, verification results, and supporting evidence in the Plan manifest.

10. The verified outputs become the next increment of the App.

## Verification After the Build

Build and verification are deliberately separate activities:

- **Build** produces the required outputs using the Target instructions.
- **Verification** independently evaluates the completed outputs using the Target checks.

This separation prevents “the build completed” from being treated as proof that the Plan was fulfilled. Verification answers a different question:

> **Did the completed build produce everything the Plan required, in the form required by the App Specs and Targets?**

Verification may include tests, but it is broader than testing. It also checks completeness, structural conformance, cross-output consistency, and coverage of the derived Plan scope.

## Trace

MDE maintains an end-to-end **Trace** for every Plan:

```text
Plan Intent → App Specs → Derived Scope → Affected Targets
            → Required Outputs → Built Artifacts → Checks → Evidence
```

Trace records why each output exists, which requirement and Target produced it, how it was verified, and what evidence supports the result.

Trace enables MDE to:

- prove that the Plan Intent was implemented;
- identify App Specs affected by a change;
- verify that every scoped Target produced its required outputs;
- connect failed checks to the responsible outputs and requirements;
- assess the impact of future Plans;
- explain what changed and why.

The Plan manifest records the execution result, while Trace preserves the relationships among intent, specifications, Targets, outputs, checks, and evidence.

## In Summary

> **The Method supplies the Targets. App setup defines the desired Targets and requirements. Plans determine and build the required outputs. Verification proves the build is complete and conformant, while Trace connects every result back to its intent and specifications.**
