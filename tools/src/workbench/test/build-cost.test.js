// `mde cost` (src/cli/build-cost.ts; specs/design/tools/build-cost.md): a build's cost from the
// coding agent's transcripts, subagents included, each model call counted once, priced at the rates.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { BuildCost, CostRates } from "../../cli/build-cost.ts";

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "mde-cost-"));
const lines = (entries) => entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
const call = (id, usage, timestamp) => ({ type: "assistant", timestamp, message: { id, model: "claude-opus-5-5", usage } });
const prompt = (content, extra = {}) => ({ type: "user", timestamp: "2026-12-01T10:00:00Z", message: { role: "user", content }, ...extra });

function transcripts() {
  const dir = scratch();
  fs.writeFileSync(path.join(dir, "s1.jsonl"), lines([
    prompt("build the app"),
    // One message streamed twice: counted once, with its final output.
    call("m1", { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 1000, cache_creation: { ephemeral_5m_input_tokens: 200, ephemeral_1h_input_tokens: 0 } }, "2026-12-01T10:00:05Z"),
    call("m1", { input_tokens: 10, output_tokens: 400, cache_read_input_tokens: 1000, cache_creation: { ephemeral_5m_input_tokens: 200, ephemeral_1h_input_tokens: 0 } }, "2026-12-01T10:00:09Z"),
    prompt([{ type: "tool_result", tool_use_id: "t1", content: "ok" }]),
    prompt("<task-notification>\n<task-id>x</task-id>"),
    prompt("<command-name>/login</command-name>"),
    prompt("Caveat", { isMeta: true }),
    prompt("[Request interrupted by user]"),
    prompt([{ type: "text", text: "<system-reminder>only the harness</system-reminder>" }]),
    prompt("continue"),
    call("m2", { input_tokens: 0, output_tokens: 600, cache_read_input_tokens: 3000, cache_creation_input_tokens: 100 }, "2026-12-01T10:05:00Z"),
  ]));
  fs.mkdirSync(path.join(dir, "s1", "subagents"), { recursive: true });
  fs.writeFileSync(path.join(dir, "s1", "subagents", "agent-a.jsonl"), lines([
    prompt("the task the main session gave"),
    call("m3", { input_tokens: 0, output_tokens: 1000, cache_read_input_tokens: 0, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 1000 } }, "2026-12-01T10:02:00Z"),
  ]));
  fs.writeFileSync(path.join(dir, "s1", "subagents", "agent-a.meta.json"), JSON.stringify({ description: "Build the skeleton" }));
  return dir;
}

test("every transcript is read, subagents included, and each model call is counted once", () => {
  const cost = BuildCost.of(scratch(), { transcriptsDir: transcripts() });
  const j = cost.toJSON();
  assert.equal(j.total.calls, 3, "m1 streamed twice is one call");
  assert.deepEqual({ ...cost.tokens() }, { input: 10, output: 2000, cacheRead: 4000, cacheWrite5m: 300, cacheWrite1h: 1000 });
  assert.equal(j.subagents.count, 1);
  assert.equal(j.byTranscript.find((t) => t.kind === "subagent").label, "Build the skeleton", "a subagent is named by its description");
  assert.deepEqual(j.total.models, ["claude-opus-5-5"]);
});

test("only the person's own prompts are counted, in the main sessions", () => {
  const j = BuildCost.of(scratch(), { transcriptsDir: transcripts() }).toJSON();
  assert.equal(j.total.prompts, 2, "'build the app' and 'continue'; not tool results, notices, commands, meta, interruptions or reminders, nor a subagent's task");
});

test("the tokens are priced at the stated rates", () => {
  const cost = BuildCost.of(scratch(), { transcriptsDir: transcripts() });
  // input 10×5 + output 2000×25 + cache read 4000×0.5 + write 300×6.25 + write 1h 1000×10, per million.
  const expected = (10 * 5 + 2000 * 25 + 4000 * 0.5 + 300 * 6.25 + 1000 * 10) / 1e6;
  assert.ok(Math.abs(cost.cost() - expected) < 1e-9);
  assert.equal(CostRates.standard.perMillion.output, 25);
});

test("the report is written to the evidence, and a project with no transcripts has none", () => {
  const project = scratch();
  const file = BuildCost.of(project, { transcriptsDir: transcripts() }).write(path.join(project, "evidence"));
  assert.equal(file, path.join(project, "evidence", "cost", "cost.md"));
  assert.match(fs.readFileSync(file, "utf8"), /\| \*\*Cost\*\* \| \*\*\$0\.06\*\*/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(project, "evidence", "cost", "cost.json"), "utf8")).total.calls, 3);
  assert.equal(BuildCost.of(project, { transcriptsDir: path.join(project, "none") }).transcripts.length, 0);
});

test("the agent's folder for a project is its path encoded, the drive letter in either case", () => {
  const home = scratch();
  const project = path.join(home, "My App");
  const encoded = path.resolve(project).replace(/[^A-Za-z0-9-]/g, "-");
  fs.mkdirSync(path.join(home, "projects", encoded.toUpperCase()), { recursive: true });
  const before = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = home;
  try { assert.equal(BuildCost.claudeFolderFor(project), path.join(home, "projects", encoded.toUpperCase())); }
  finally { if (before === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = before; }
});
