# Build: frontend

Building the user interface: pages, navigation, and interactions, following the UI design, the resolved Architecture, and the stack's UI profile. Part of the [Strategy](README.md).

**Targets:** [web UI](../targets/app/web-ui.md), [prototyping](../targets/app/prototyping.md).

## Control

Build against the Specs, in particular the [Pages](../metamodel/design/page.md) and use cases they serve. Every page action invokes a declared operation; the interface does not invent business policy or hide business logic. When a material decision would otherwise be made implicitly in code, surface it to the user. When the interface changes, update the user guide sections of the use cases it affects (see [Documentation](../metamodel/documentation.md)).

- **soft** — Build incrementally; a prototype may come first and drive the design.
- **strong** — Before building a page: its use cases and design have passed their controls, and the UI design is accepted.
