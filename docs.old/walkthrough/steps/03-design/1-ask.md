## Objective

Select the implementation stack and design direction.

## Background

We need to tell MDE the technology choices and instruct it to build an application design.

This also illustrates that the user can ask the AI questions before starting the plan.

## User Input / AI Command

```input
Show me my technology implementation options
```

## Feedback

The tabs below show various feedback that you can view.

=== "AI Response"
```text
I have all four. Here are your technology implementation options — the MDE starter stacks that turn the HR Business Specs into a running application. The stack is recorded as independent axes (frontend / backend / data-source / persistence / testing / docs) in specs/application/tech-stack.md, and is chosen at mde evaluate for the first design/build plan, then recorded as a resolved decision.

The four starter stacks
Axis	Node (node-express-react-postgres)	.NET (dotnet-react-sqlserver)	Python (python-fastapi-react-postgres)	Custom
Backend	Express + TypeScript (Node ≥20, ESM)	ASP.NET Core + C#	FastAPI + Python	You define
Frontend	React + TypeScript + Vite	React + TS + Vite	React + TS + Vite	You define
Persistence	PostgreSQL + SQL migrations	SQL Server + SQL migrations	PostgreSQL + SQL migrations	You define
API tests	Mocha/Chai/Supertest (or node:test)	xUnit + ASP.NET TestHost	Pytest + HTTPX	You define
UI tests	Playwright + Cucumber + Axe	Playwright + TS	Playwright (+ Cucumber)	You define
Docs	Markdown + Mermaid + MkDocs	same	same	same
Shared across all stacks (the parts that make MDE work the same regardless of language):

data-source axis — one React frontend serves both the prototype (model-derived fake JSON API) and production (real /api/<cap>), resolved per capability. Aligns with the single-tier prototyping decision ([[mockup-tier-retired-single-tier-prototyping]]).
Standard root operations — every stack must expose the same command names (install, start, build, test, migrate, seed, db:reset) so mde go's verification can run them. Node uses package.json scripts; .NET/Python use committed runner scripts.
Real persistence, no fakes — repository tests run against a real schema (RULE-CORE-004).
How to read them against this project
The Node stack is the most fully specified (it has explicit bootstrap outputs, a bootstrap-status.json gate artifact, env/db conventions) and is used_by_commands: mde start and mde go — the others are mde start-only in their frontmatter. If you want the smoothest first build, Node is the path of least resistance.
.NET / SQL Server fits if your consulting org is a Microsoft shop.
Python / FastAPI fits if the team leans Python/data.
Custom (templates/stack/custom-stack.template.md) if none of the above match — you declare each axis yourself.
Important: choosing a stack is a build decision, not something to set now in the abstract
Per the method, the stack is confirmed and recorded during mde evaluate of the first plan that does design or build work — and it gets stamped as a resolved discussion.md decision in that plan. Our current plan 001-hr-management-ba is BA-only (Non-goal 1.12 explicitly excludes design/source), so it correctly recorded no stack.

So the next step isn't "pick a stack" in isolation — it's to start the design/build plan where the stack choice lives. Want me to:

mde start a design/implementation plan (e.g. "design & build the Employee Records capability") and bring the stack choice into its evaluate — I'd recommend Node unless you tell me otherwise; or
Just tell me which stack you favor and I'll record the rationale so it's ready when that plan is evaluated.
Which capability do you want to implement first, and which stack should I assume?

```
```text
Read 4 files (ctrl+o to expand)

● MDE provides three pre-built stack templates plus a custom option. All share the same target structure (server, web
  UI, persistence, API testing, UI testing, documentation, docs site):

  Option 1: Node + Express + React + PostgreSQL

  ┌───────────┬──────────────────────────────┐
  │   Layer   │          Technology          │
  ├───────────┼──────────────────────────────┤
  │ Server    │ Express + TypeScript on Node │
  ├───────────┼──────────────────────────────┤
  │ Web UI    │ React + TypeScript + Vite    │
  ├───────────┼──────────────────────────────┤
  │ Database  │ PostgreSQL + SQL migrations  │
  ├───────────┼──────────────────────────────┤
  │ API Tests │ Mocha + Chai + Supertest     │
  ├───────────┼──────────────────────────────┤
  │ UI Tests  │ Playwright + Cucumber + Axe  │
  ├───────────┼──────────────────────────────┤
  │ Docs      │ Markdown + Mermaid + MkDocs  │
  └───────────┴──────────────────────────────┘

  Best fit if you want a single-language stack (TypeScript end-to-end). Most detailed template — includes project
  layout, npm scripts, tsconfig, environment, bootstrap artifacts, and runtime verification.

  Option 2: .NET + React + SQL Server

  ┌───────────┬───────────────────────────────┐
  │   Layer   │          Technology           │
  ├───────────┼───────────────────────────────┤
  │ Server    │ ASP.NET Core + C#             │
  ├───────────┼───────────────────────────────┤
  │ Web UI    │ React + TypeScript + Vite     │
  ├───────────┼───────────────────────────────┤
  │ Database  │ SQL Server + SQL migrations   │
  ├───────────┼───────────────────────────────┤
  │ API Tests │ xUnit + ASP.NET Core TestHost │
  ├───────────┼───────────────────────────────┤
  │ UI Tests  │ Playwright + TypeScript       │
  ├───────────┼───────────────────────────────┤
  │ Docs      │ Markdown + Mermaid + MkDocs   │
  └───────────┴───────────────────────────────┘

  Best fit for enterprise/.NET shops or Windows-first environments.

  Option 3: Python + FastAPI + React + PostgreSQL

  ┌───────────┬─────────────────────────────┐
  │   Layer   │         Technology          │
  ├───────────┼─────────────────────────────┤
  │ Server    │ FastAPI + Python            │
  ├───────────┼─────────────────────────────┤
  │ Web UI    │ React + TypeScript + Vite   │
  ├───────────┼─────────────────────────────┤
  │ Database  │ PostgreSQL + SQL migrations │
  ├───────────┼─────────────────────────────┤
  │ API Tests │ Pytest + HTTPX              │
  ├───────────┼─────────────────────────────┤
  │ UI Tests  │ Playwright + TypeScript     │
  ├───────────┼─────────────────────────────┤
  │ Docs      │ Markdown + Mermaid + MkDocs │
  └───────────┴─────────────────────────────┘

  Best fit for Python-oriented teams or when you want FastAPI's auto-generated OpenAPI docs.

  Option 4: Custom Stack

  Define your own targets, technologies, and rules. Use this if your stack doesn't match the above (e.g., Go,
  Java/Spring, Angular, MongoDB, etc.).

  ---
  To select a stack, start a new plan: mde start "Application design for the HR system" and specify the stack
  during intake. The stack choice gets recorded in specs/application/tech-stack.md and drives all downstream target
  rules.
```

