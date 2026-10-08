# Testing

Proving that the application behaves as the Specs say, and keeping the proof as evidence. What good tests and evidence look like (running them, scenarios, UI tests, captured output, reports, coverage) is in its Targets. A stage of the [Guided](../guided.md) and [Controlled](../controlled.md) Strategies.

**Targets:** [testing](../../targets/app/testing.md), [evidence](../../targets/app/evidence.md).

## Control

Test while building; a commit may precede formal verification, but no stage that builds is complete until its tests exist and pass. Before a release, run the complete suite. Never delete, skip, or weaken a test to get a pass.

**What every application built in this stage must prove, in every Strategy.** These are not chosen by risk, and a manual check or a smoke test does not stand in for any of them:

- **Every operation through the API.** Every entity operation, use case, and business rule in scope has a passing scenario in the [Test Vocabulary](../../metamodel/design/test-vocabulary.md), tagged with what it proves, and every guard rule a scenario that is refused.
- **Every page operation in the browser, with screenshots.** When the application has a user interface, every operation a page offers is performed by a passing end-to-end scenario in a real browser, against the real backend and database, and every use case with a screen is walked through its main flow. Every step leaves a screenshot, and the suite's report shows them ([end-to-end tests](../../targets/app/testing.md)). A page, or a page operation, that no passing browser scenario performed is untested, whatever else proves it.
- **Every write checked in the database.** When the application has a database, every entity's create, update, and delete is followed, in a passing scenario, by a check of what was stored, read from the database itself (a vocabulary phrase marked `"checks": "storage"`), not only from the API's answer.
- **The page inventory.** The application reports every page it generated, with the entities, operations, and use cases each covers (`evidence/built/inventory.json`).
- **Code exercised, measured.** Backend and frontend runs are instrumented, and the share of code they exercised is reported against the project's threshold (80% unless the project sets another).
- **The diagrams the Method requires,** delivered and current, the architecture, interaction, and navigation diagrams included.

`mde verify` measures each of these; anything short of it keeps the Evidence from passing, and a page or database left untested fails it. Beyond this baseline, test what the risk calls for.

**Controlled:** every acceptance condition in scope is also proven by an executed scenario, and the stage is verified as it completes.
