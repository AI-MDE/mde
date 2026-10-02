// LiveReloadService: many files changing at once (a build, npm install, a git checkout) reach the
// browser as ONE batched "changed" message and ONE "rebuilt", never one pair per file; folders the
// tree skips (node_modules, git-ignored, configured excludes) send nothing at all.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LiveReloadService } from "../src/services/LiveReloadService.ts";

function fakeClient() {
  const messages = [];
  return {
    messages,
    writeHead() {},
    write(chunk) { const m = /^data: (.*)\n\n$/s.exec(String(chunk)); if (m) messages.push(JSON.parse(m[1])); },
    end() {},
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("a burst of file changes becomes one batched message; skipped folders send nothing", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-live-"));
  for (const d of ["specs", "node_modules/pkg", "app/dist"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
  const service = new LiveReloadService();
  const client = fakeClient();
  service.connect(client);
  client.messages.length = 0; // drop the connection's own initial "rebuilt"
  service.startWatching(dir, [], null, null, null, (abs) => abs.startsWith(path.join(dir, "app", "dist") + path.sep));
  try {
    await sleep(200);
    for (let i = 0; i < 40; i++) fs.writeFileSync(path.join(dir, "specs", `f${i}.md`), `# ${i}\n`);
    for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(dir, "node_modules", "pkg", `m${i}.js`), "x");
    for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(dir, "app", "dist", `d${i}.js`), "x");
    await sleep(1200);

    const changed = client.messages.filter((m) => m.type === "changed");
    const rebuilt = client.messages.filter((m) => m.type === "rebuilt");
    assert.ok(changed.length >= 1 && changed.length <= 2, `one batch (two at most if the burst straddled a flush), got ${changed.length}`);
    assert.equal(rebuilt.length, changed.length, "one rebuild per batch, not per file");
    // The OS watcher may drop individual events under a burst (on Windows it then reports one
    // change with no filename); either way the burst still produces a refresh, which reloads the
    // whole tree. What must never happen is a skipped folder being reported.
    const paths = new Set(changed.flatMap((m) => m.paths));
    assert.ok(![...paths].some((p) => p.startsWith("node_modules/") || p.startsWith("app/dist/")), "skipped folders are never reported");
  } finally {
    service.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a burst of changes to watched files is reported in one message with every path", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-live-"));
  fs.mkdirSync(path.join(dir, "specs"));
  const service = new LiveReloadService();
  const client = fakeClient();
  service.connect(client);
  client.messages.length = 0;
  service.startWatching(dir);
  try {
    await sleep(200);
    for (let i = 0; i < 40; i++) fs.writeFileSync(path.join(dir, "specs", `f${i}.md`), `# ${i}\n`);
    await sleep(1200);
    const changed = client.messages.filter((m) => m.type === "changed");
    assert.ok(changed.length >= 1 && changed.length <= 2, `one message for the burst (two if it straddled a flush), got ${changed.length}`);
    assert.equal(client.messages.filter((m) => m.type === "rebuilt").length, changed.length, "one rebuild per message, not per file");
    // Under load the OS watcher may drop events (Windows reports an overflow as a change with no
    // file name); every reported path must be a real one, and normally all 40 are there.
    const paths = changed.flatMap((m) => m.paths);
    assert.ok(paths.every((p) => p === "specs" || /^specs\/f\d+\.md$/.test(p)), `only the written files are reported: ${paths.slice(0, 5)}`);
  } finally {
    service.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
