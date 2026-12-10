// Fixtures for the core browser tests: a project with nested folders, documents that link to each
// other (relative paths, anchors, a parent folder), a folder with a README and one with a view,
// and every kind of file the viewer shows; and the real multi-project Workbench server
// (main.ts's startWorkbench) for the project selector, with its own registry folder.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { makeTestApp, startTestServer } from "../support/test-server.js";

// A 1x1 PNG.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

export const CORE_FILES = {
  "specs/requirements/overview.md": `# Overview

The application's requirements, in three parts.

## Scope

What it covers. See the [Glossary](glossary.md), its [Order term](glossary.md#order),
the [screens](../design/screens.md), and [a deep page](../design/deep/nested/leaf.md).

## Actors

Who uses it. [Back to scope](#scope).

## Rules

How it behaves. External: [example](https://example.com/).
`,
  "specs/requirements/glossary.md": "# Glossary\n\n## Customer\n\nSomeone who buys.\n\n## Order\n\nA request to buy.\n",
  "specs/design/screens.md": "# Screens\n\nThe screens of the application.\n",
  "specs/design/deep/nested/leaf.md": "# Leaf\n\nA page three folders down.\n",
  "specs/design/deep/README.md": "# Deep designs\n\nThis folder's README.\n",
  "work/README.md": "# Work\n\nWhat is being done.\n",
  "work/current/status.md": "# Status\n\nIn progress.\n",
  "notes/plain.txt": "plain text line one\nline two\n",
  "notes/records.jsonl": '{"at":"2026-01-02T03:04:05Z","who":"ann","what":"opened"}\n{"who":"bob","what":"closed","extra":1}\n',
  "notes/data.json": JSON.stringify({ name: "settings", values: [1, 2, 3] }, null, 2),
  "notes/page.html": "<!doctype html><html><body><h1 id='hello'>Hello page</h1></body></html>",
  "views/notes-view.md": "# Notes overview\n\nThe notes folder's own view.\n",
};

export const CORE_NAVIGATION = { Specs: "specs", Work: "work", Notes: "notes", Assets: "assets" };

function initGit(cwd) {
  const git = (args) => execFileSync("git", args, { cwd, stdio: "ignore" });
  git(["init", "-q"]); git(["config", "user.email", "test@example.com"]); git(["config", "user.name", "Test"]);
  git(["config", "commit.gpgsign", "false"]); git(["add", "-A"]); git(["commit", "-q", "-m", "first version"]);
}

// Writes the core project into a fresh test app: CORE_FILES (plus `files`; null removes one), an
// image and a binary file, and workbench.json with the navigation and the notes folder's view.
export function writeCoreProject({ files = {}, navigation = CORE_NAVIGATION, withGit = true, name = "Core" } = {}) {
  const app = makeTestApp({ withGit: false });
  for (const [rel, content] of Object.entries({ ...CORE_FILES, ...files })) {
    if (content === null) fs.rmSync(path.join(app.appDir, rel), { force: true });
    else app.write(rel, content);
  }
  app.write("assets/pixel.png", PNG);
  app.write("assets/blob.bin", Buffer.from([0, 1, 2, 3, 255]));
  app.write("workbench.json", JSON.stringify({
    type: "app-config",
    Application: { name, specs: { entities: "specs/requirements/entities", data: "data.json", seed: "seed.json", notes: "notes.jsonl" } },
    navigation,
    views: { notes: "views/notes-view.md" },
  }, null, 2));
  if (withGit) initGit(app.appDir);
  return app;
}

export async function bootCore(options = {}) {
  const app = writeCoreProject(options);
  // Changed files (file watching and live refresh) is off by default: a test of it turns it on, in a
  // configuration of its own (a dot file: not in the tree).
  const env = {};
  if (options.changedFiles) {
    const file = path.join(app.appDir, ".workbench.config.json");
    fs.writeFileSync(file, JSON.stringify({ plugins: { changedFiles: true } }));
    env.MDE_WORKBENCH_CONFIG = file;
  }
  const server = await startTestServer(app.appDir, env);
  return {
    app, server, baseUrl: server.baseUrl,
    async close() { await server.close(); app.cleanup(); },
  };
}

// The real multi-project server (registry, picker, per-request project) on a free port, with a
// registry folder of its own. `projects` are written first; the first one is the launch default
// unless `noDefault`. Every project is registered.
export async function bootMultiProject({ count = 2, noDefault = false } = {}) {
  const registry = fs.mkdtempSync(path.join(os.tmpdir(), "mde-registry-"));
  process.env.MDEX_REGISTRY_DIR = registry;
  const apps = Array.from({ length: count }, (_, i) => writeCoreProject({
    name: `Project ${String.fromCharCode(65 + i)}`,
    withGit: false,
    files: { [`specs/requirements/only-in-${String.fromCharCode(97 + i)}.md`]: `# Only in project ${String.fromCharCode(65 + i)}\n` },
  }));
  const { registerProject } = await import("../../src/server/registry.ts");
  for (const app of apps) registerProject(path.join(app.appDir, "mde.json"));
  const { startWorkbench } = await import("../../src/server/main.ts");
  const running = await startWorkbench({ port: "0", host: "127.0.0.1", ...(noDefault ? {} : { app: path.join(apps[0].appDir, "mde.json") }) });
  const { port } = running.server.address();
  return {
    apps, baseUrl: `http://127.0.0.1:${port}`, registry,
    folderUrl: (app) => `http://127.0.0.1:${port}/?folder=${encodeURIComponent(app.appDir.replace(/\\/g, "/"))}`,
    async close() {
      await running.close();
      for (const app of apps) app.cleanup();
      fs.rmSync(registry, { recursive: true, force: true });
      delete process.env.MDEX_REGISTRY_DIR;
    },
  };
}
