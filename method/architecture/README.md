# Architecture

MDE does not prescribe an application architecture. The builder proposes one for each application, in the idiom of its stack, and the user confirms it ([Architecture stage](../strategy/stages/architecture.md)). What the Method does prescribe is the [MDE application contract](overview.md): the few things every application provides, whatever its architecture, because MDE's tools, the Workbench, the tests and the audit depend on them. The [UI conventions](ui.md) are part of it: how the pages are generated from the requirements, and the page vocabulary. [What MDE's tools read](formats.md) gives the exact formats `mde verify` and the acceptance probe read, with an example of each.

Technology choices are the [stacks](../stacks/README.md)': what MDE supports on each.

## Choosing it

A file here whose frontmatter has a `name` is offered by `mde init` and the setup wizard. There are two:

- [`mdex-application`](mdex-runtime.md), the default and preferred: an application on the MDE runtime. The framework is the architecture, and it names its stacks (`mde-runtime` on JSON files, `mde-runtime-postgres` on PostgreSQL), so only those are offered;
- [`multi-layered`](overview.md), with custom options: the [contract](overview.md), for an application on any stack, whose layers the builder proposes and the stack is chosen.

An application records its choice in `specs/architecture/overview.md`. A preset that names a `stack` in its front matter chooses it. The application's resolved Specs are authoritative; later edits here do not change an application's decisions.
