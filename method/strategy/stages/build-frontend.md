# Frontend

Building the user interface: pages, navigation, and interactions, following the UI design, the resolved Architecture, and the stack's UI profile. A stage of the [Guided](../guided.md) and [Controlled](../controlled.md) Strategies.

**Targets:** [web UI](../../targets/app/web-ui.md).

## Control

Build against the Specs: generate the pages from the requirements (entities, use cases, roles, authorization) by the [UI conventions](../../architecture/ui.md#ui-conventions-the-pages-are-generated-not-designed); there are no page specifications. Every page action invokes a declared operation; the interface does not invent business policy or hide business logic. When a material decision would otherwise be made implicitly in code, surface it to the user. When the interface changes, update the user guide sections of the use cases it affects (see [Documentation](../../metamodel/documentation.md)).

Build incrementally; a prototype may come first and drive the design.

**A page is done only when it is proven.** Each page built in this stage, in every Strategy, comes with: its entry in the application's page inventory; a passing end-to-end scenario in a real browser that performs every operation the page offers, against the real backend and database, with a screenshot of each step; and its place in the [navigation diagram](../../metamodel/design/navigation-diagram.md). A page without them is not built, as far as the evidence shows ([Testing](testing.md)).

**Controlled:** before building a page, its use cases and design have passed their controls, and the UI design is accepted.
