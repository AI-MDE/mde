// The test bed: a full, real project (a frozen copy of the HR demo, C:\mde\ws\hr-testbed, or
// MDE_TESTBED) that the "real project" browser tests run against. Each test works on its own
// temporary copy, in a git repository of its own, so the test bed itself never changes.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { startTestServer } from "../support/test-server.js";

export const TESTBED = process.env.MDE_TESTBED || "C:/mde/ws/hr-testbed";
export const testbedAvailable = fs.existsSync(path.join(TESTBED, "mde.json"));

const SCRATCH = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", ".tmp");

export async function bootTestbed() {
  fs.mkdirSync(SCRATCH, { recursive: true });
  const dir = fs.mkdtempSync(path.join(SCRATCH, "testbed-"));
  fs.cpSync(TESTBED, dir, { recursive: true, filter: (src) => !/[\\/](node_modules|\.git)([\\/]|$)/.test(src) });
  const git = (args) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  git(["init", "-q"]); git(["config", "user.email", "test@example.com"]); git(["config", "user.name", "Test"]);
  git(["config", "commit.gpgsign", "false"]); git(["add", "-A"]); git(["commit", "-q", "-m", "test bed"]);
  const server = await startTestServer(dir);
  return {
    dir, server, baseUrl: server.baseUrl,
    async close() { await server.close(); fs.rmSync(dir, { recursive: true, force: true }); },
  };
}

// Every file and folder the tree shows, from /api/tree.
export async function treeEntries(baseUrl) {
  const { tree } = await (await fetch(`${baseUrl}/api/tree`)).json();
  const files = [], folders = [];
  const walk = (nodes, parent) => {
    for (const node of nodes || []) {
      const id = parent ? `${parent}/${node.name}` : node.name;
      if (!(node.leaf_file && (node.files || []).length === 1 && !(node.folders || []).length)) folders.push({ id, path: node.path || "" });
      for (const file of node.files || []) files.push(file.path);
      walk(node.folders, id);
    }
  };
  walk(tree, "");
  return { files: [...new Set(files)], folders };
}
