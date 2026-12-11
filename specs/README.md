# MDE's own specifications

What MDE's tools must do and how they are built, in the Method's layers. Durable decisions live
here; `work/` holds only the current work's state (what is being done, its status, its questions),
as the Method's [Current Work](../method/metamodel/work/progress/current-work.md#location) says.
A change to the tools starts here: the spec is written or updated with the change, in the same
version.

| Layer | What | Specs |
|---|---|---|
| Requirements | what the Workbench must let its users do | [Workbench extensibility](requirements/workbench/extensibility.md), [Workbench customization](requirements/workbench/customization.md) |
| Architecture | how the Workbench is divided and the rules between the parts; how applications are built | [Workbench: core and components](architecture/workbench.md), [Framework first](architecture/framework-first.md), [How agents get their instructions](architecture/agent-sequence-flow.md) |
| Design | each part's model, contracts and behaviour | [Page blocks](design/workbench/page-blocks.md), [Project switcher](design/workbench/project-switcher.md), [Event model](design/workbench/event-model.md), [Customizer](design/workbench/customizer.md), [Settings](design/workbench/settings.md), [Diagrams](design/workbench/diagrams.md), [Build cost](design/tools/build-cost.md), [Pages by convention](design/framework/pages-by-convention.md), [Runtime schemas and /meta](design/framework/runtime-schemas.md), [Share component](design/framework/share-component.md), [Goals and Strategy, proposed](design/method/goals-and-strategy.md), [`mde prepare`, proposed](design/tools/prepare.md), [`mde check-app` and use-case stories, proposed](design/tools/check-app.md) |

Earlier decisions written before these specs existed are in `work/current/` (proposals and
reviews) and `tools/CHANGELOG.md`; they move here as their area is worked on.
