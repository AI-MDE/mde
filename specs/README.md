# MDE's own specifications

What MDE's tools must do and how they are built, in the Method's layers. Durable decisions live
here; `work/` holds only the current work's state (what is being done, its status, its questions),
as the Method's [Current Work](../method/metamodel/work/progress/current-work.md#location) says.
A change to the tools starts here: the spec is written or updated with the change, in the same
version.

| Layer | What | Specs |
|---|---|---|
| Requirements | what the Workbench must let its users do | [Workbench extensibility](requirements/workbench/extensibility.md), [Workbench customization](requirements/workbench/customization.md) |
| Architecture | how the Workbench is divided and the rules between the parts | [Workbench: core and components](architecture/workbench.md) |
| Design | each part's model, contracts and behaviour | [Page blocks](design/workbench/page-blocks.md), [Event model](design/workbench/event-model.md), [Customizer](design/workbench/customizer.md), [Settings](design/workbench/settings.md), [Diagrams](design/workbench/diagrams.md) |

Earlier decisions written before these specs existed are in `work/current/` (proposals and
reviews) and `tools/CHANGELOG.md`; they move here as their area is worked on.
