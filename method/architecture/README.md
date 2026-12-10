# Architecture

MDE does not prescribe an application architecture. The builder proposes one for each application, in the idiom of its stack, and the user confirms it ([Architecture stage](../strategy/stages/architecture.md)). What the Method does prescribe is the [MDE application contract](overview.md): the few things every application provides, whatever its architecture, because MDE's tools, the Workbench, the tests and the audit depend on them. The [UI conventions](ui.md) are part of it: how the pages are generated from the requirements, and the page vocabulary. [What MDE's tools read](formats.md) gives the exact formats `mde verify` and the acceptance probe read, with an example of each.

Technology choices are the [stacks](../stacks/README.md)': what MDE supports on each.

## Choosing it

A file here whose frontmatter has a `name` is offered by `mde init` and the setup wizard. There are two:

- [`mdex-application`](overview.md), the contract, for an application on any stack: the builder proposes its architecture, and the stack is chosen;
- [`mdex-runtime`](mdex-runtime.md), an application on the MDE runtime: the framework is the architecture, and it names its stack (`stack: mde-runtime`), so the stack isn't asked.

An application records its choice in `specs/architecture/overview.md`. A preset that names a `stack` in its front matter chooses it. The application's resolved Specs are authoritative; later edits here do not change an application's decisions.
