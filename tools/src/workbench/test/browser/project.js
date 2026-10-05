// A project fixture written the Method's way — Markdown entity specs with states, transitions,
// references, and an Authorization table; a Markdown use case; seed data — and a Workbench booted
// on it. Files are written before the server starts, so nothing depends on live reload.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { makeTestApp, startTestServer } from "../support/test-server.js";

const entity = (title, { attributes, states, transitions, operations, authorization, relationships = "" }) => `---
type: entity
title: ${title}
---

# ${title}

## Attributes

| Attribute | Type | Required | Description |
|---|---|---|---|
${attributes}
${relationships ? `\n## Relationships\n\n${relationships}\n` : ""}
## Operations

${operations}
${states ? `\n## States\n\n${states}\n` : ""}${transitions ? `\n## Transitions\n\n${transitions}\n` : ""}${authorization ? `\n## Authorization\n\n${authorization}\n` : ""}`;

export const PROJECT_FILES = {
  "specs/requirements/entities/client.md": entity("Client", {
    attributes: "| id | UUID | Yes | Id |\n| name | string | Yes | Company name |\n| industry | enum | No | Energy, Retail, Finance |\n| status | enum | Yes | Active, Inactive |",
    relationships: "- Has zero or more [Project](project.md) records\n- Has zero or more [Contact](contact.md) records",
    operations: "- **Create** — add a client.\n- **Read** — view clients.\n- **Update** — change a client.\n- **Delete** — remove a client.\n- **Deactivate** — stop working with a client.",
    states: "- **Active** — a current client.\n- **Inactive** — no longer a client.",
    transitions: "- Active → Inactive: Deactivate",
  }),
  "specs/requirements/entities/project.md": entity("Project", {
    attributes: "| id | UUID | Yes | Id |\n| name | string | Yes | Project name |\n| client | Client ref | Yes | Who it is for |\n| status | enum | Yes | Planned, Active, Closed |\n| budget | number | No | Budget |\n| startDate | date | No | Start |",
    operations: "- **Create** — add a project.\n- **Read** — view projects.\n- **Update** — change a project.\n- **Start** — begin the work.\n- **Close** — finish the work.",
    states: "- **Planned** — not started.\n- **Active** — under way.\n- **Closed** — finished.",
    transitions: "- Planned → Active: Start\n- Active → Closed: Close",
    authorization: "| Operation | Manager | Viewer |\n|---|---|---|\n| Create | Yes | No |\n| Read | Yes | Yes |\n| Update | Yes | No |\n| Start | Yes | No |\n| Close | Yes | No |",
  }),
  "specs/requirements/entities/contact.md": entity("Contact", {
    attributes: "| id | UUID | Yes | Id |\n| firstName | string | Yes | First name |\n| lastName | string | Yes | Last name |\n| client | Client ref | Yes | Employer |\n| isPrimary | boolean | No | Main contact |",
    operations: "- **Create** — add a contact.\n- **Read** — view contacts.\n- **Update** — change a contact.\n- **Delete** — remove a contact.",
  }),
  "specs/requirements/use-cases/start-project.md": `---
type: use-case
title: Start Project
description: A manager starts a planned project.
---

# Start Project

## Goal

Begin the work on a [Project](../entities/project.md).

## Actors

- Manager

## Preconditions

- The project is Planned.

## Flow

1. The manager opens the planned project.
2. The manager starts it.

## Outcome

The project is Active.

## Invoked Entity Operations

- [Project](../entities/project.md) — Start
- [Client](../entities/client.md) — Read
`,
  "app/data/seed.json": JSON.stringify({
    _note: "Fictional data.",
    clients: [
      { id: "c1", name: "Acme", industry: "energy", status: "active" },
      { id: "c2", name: "Globex", industry: "retail", status: "active" },
    ],
    projects: [
      { id: "p1", name: "Website", clientId: "c1", status: "planned", budget: 1000, startDate: "2026-01-15" },
      { id: "p2", name: "Audit", clientId: "c2", status: "active", budget: 500 },
    ],
    contacts: [{ id: "k1", firstName: "Ada", lastName: "Lovelace", clientId: "c1", isPrimary: true }],
  }, null, 2),
};

// Boots a Workbench on a project: PROJECT_FILES (plus `files`, which may replace any of them; a
// null value removes one) written before the server starts. `navigation` and `application`
// extend workbench.json.
export async function bootProject({ files = {}, withGit = true, navigation = {}, application = {} } = {}) {
  const app = makeTestApp({ withGit: false });
  fs.rmSync(path.join(app.appDir, "data.json"), { force: true });
  fs.rmSync(path.join(app.appDir, "seed.json"), { force: true });
  for (const [rel, content] of Object.entries({ ...PROJECT_FILES, ...files })) {
    if (content === null) fs.rmSync(path.join(app.appDir, rel), { force: true });
    else app.write(rel, content);
  }
  app.write("workbench.json", JSON.stringify({
    type: "app-config",
    Application: {
      name: "Clients",
      ...application,
      specs: {
        entities: "specs/requirements/entities", useCases: "specs/requirements/use-cases",
        data: "app/data/data.json", seed: "app/data/seed.json", notes: "notes.jsonl",
        ...(application.specs || {}),
      },
    },
    navigation: { Specs: "specs", ...navigation },
  }, null, 2));
  if (withGit) initGit(app.appDir);
  const server = await startTestServer(app.appDir);
  return {
    app, server, baseUrl: server.baseUrl,
    async close() { await server.close(); app.cleanup(); },
  };
}

// Its own repository, committed, so a review or the Git panel has a baseline.
function initGit(cwd) {
  const git = (args) => execFileSync("git", args, { cwd, stdio: "ignore" });
  git(["init", "-q"]); git(["config", "user.email", "test@example.com"]); git(["config", "user.name", "Test"]);
  git(["config", "commit.gpgsign", "false"]); git(["add", "-A"]); git(["commit", "-q", "-m", "fixture"]);
}
