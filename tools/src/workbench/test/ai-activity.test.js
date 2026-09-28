// Background-activity feedback, stream timeouts, and model selection for AI Assist.
// Fixtures in test/fixtures are real captures: claude-stream.jsonl from
// `claude --print --output-format stream-json --include-partial-messages --verbose` (a ToolSearch +
// Read run) and codex-exec-stream.jsonl from `codex exec --json` (one command_execution).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import {
  parseClaudeActivity, parseCodexActivity, parseClaudeStreamLine, parseCodexStreamLine,
  describeToolCall, unwrapShellCommand, normalizeModel, parseCodexModelList, listModels,
  runCliStream, cancelAiRequest, askAIStream,
} from "../src/ai.js";
import { applyActivity, settleActivity, activityListHtml, toolCount } from "../public/workbench/components/ai-activity.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixtureLines = (name) => readFileSync(join(here, "fixtures", name), "utf8").split(/\r?\n/).filter((l) => l.trim());
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---- activity parsers against real captured streams -------------------------------------------

test("parseClaudeActivity: real claude stream yields start, each tool call with its input, completion", () => {
  const records = fixtureLines("claude-stream.jsonl").flatMap((line) => parseClaudeActivity(line, "C:\\mde\\mdex"));
  assert.equal(records[0].kind, "status");
  assert.match(records[0].label, /^Claude started \(claude-/);
  const tools = records.filter((r) => r.kind === "tool");
  // Each tool announced twice (name first, then full input) under the same id.
  assert.deepEqual(tools.map((t) => t.label), ["ToolSearch", "Load tool Read", "Read", "Read framework/method/bootstrap.md"]);
  assert.equal(new Set(tools.map((t) => t.id)).size, 2);
  const done = records.filter((r) => r.kind === "tool-done");
  assert.equal(done.length, 2);
  assert.ok(done.every((d) => d.error === false));
  assert.deepEqual(new Set(done.map((d) => d.id)), new Set(tools.map((t) => t.id)));
  const last = records[records.length - 1];
  assert.equal(last.kind, "done");
  assert.equal(last.error, false);
  assert.match(last.label, /^Done — 3 turns, \d+s$/);
});

test("parseClaudeActivity + reducer: real stream folds into two finished tool entries with descriptive labels", () => {
  let list = [];
  for (const line of fixtureLines("claude-stream.jsonl")) for (const r of parseClaudeActivity(line, "C:/mde/mdex")) list = applyActivity(list, r);
  const tools = list.filter((e) => e.kind === "tool");
  assert.deepEqual(tools.map((t) => [t.label, t.state]), [["Load tool Read", "done"], ["Read framework/method/bootstrap.md", "done"]]);
  assert.equal(list[list.length - 1].kind, "done");
});

test("real claude stream: answer text is still assembled alongside activity", () => {
  let answer = "";
  for (const line of fixtureLines("claude-stream.jsonl")) for (const d of parseClaudeStreamLine(line, Boolean(answer)).deltas) answer += d;
  assert.ok(answer.length > 40, "expected answer text from the fixture");
});

test("parseCodexActivity: real codex exec stream yields session start, the command run (unwrapped), completion", () => {
  const records = fixtureLines("codex-exec-stream.jsonl").flatMap((line) => parseCodexActivity(line, "C:/mde/mdex"));
  assert.deepEqual(records[0], { kind: "status", label: "Codex session started" });
  const tool = records.find((r) => r.kind === "tool");
  assert.ok(tool, "expected a command_execution tool record");
  assert.match(tool.label, /^Run Get-Content/);
  assert.doesNotMatch(tool.label, /powershell\.exe/i);
  const done = records.find((r) => r.kind === "tool-done");
  assert.equal(done.id, tool.id);
  assert.equal(done.error, false);
  assert.equal(records[records.length - 1].kind, "done");
});

test("real codex stream: agent_message text still parses as answer deltas", () => {
  const deltas = fixtureLines("codex-exec-stream.jsonl").map((l) => parseCodexStreamLine(l).delta).filter(Boolean);
  assert.ok(deltas.length >= 1);
});

// ---- parser edge cases ------------------------------------------------------------------------

test("parseClaudeActivity: failed tool_result is reported as an error; thinking and result error subtypes", () => {
  const failed = JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1", is_error: true }] } });
  assert.deepEqual(parseClaudeActivity(failed), [{ kind: "tool-done", id: "t1", error: true }]);
  const thinking = JSON.stringify({ type: "stream_event", event: { type: "content_block_start", content_block: { type: "thinking" } } });
  assert.deepEqual(parseClaudeActivity(thinking), [{ kind: "status", label: "Thinking…" }]);
  const maxTurns = JSON.stringify({ type: "result", subtype: "error_max_turns", duration_ms: 4200 });
  assert.deepEqual(parseClaudeActivity(maxTurns), [{ kind: "done", label: "Ended: error_max_turns, 4s", error: true }]);
  assert.deepEqual(parseClaudeActivity("not json"), []);
  assert.deepEqual(parseClaudeActivity(JSON.stringify({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "x" } } })), []);
});

test("parseCodexActivity: non-zero exit code and failed status count as errors; mcp tool calls are labelled", () => {
  const cmd = (extra) => JSON.stringify({ type: "item.completed", item: { id: "c1", type: "command_execution", command: "bash -lc 'false'", ...extra } });
  assert.equal(parseCodexActivity(cmd({ exit_code: 1, status: "completed" }))[0].error, true);
  assert.equal(parseCodexActivity(cmd({ exit_code: 0, status: "failed" }))[0].error, true);
  assert.equal(parseCodexActivity(cmd({ exit_code: 0, status: "completed" }))[0].error, false);
  const mcp = JSON.stringify({ type: "item.started", item: { id: "m1", type: "mcp_tool_call", server: "docs", tool: "search", arguments: {} } });
  const [record] = parseCodexActivity(mcp);
  assert.equal(record.kind, "tool");
  assert.match(record.label, /docs/);
  assert.match(record.label, /search/);
  const message = JSON.stringify({ type: "item.completed", item: { id: "a1", type: "agent_message", text: "hi" } });
  assert.deepEqual(parseCodexActivity(message), []);
});

test("describeToolCall: paths are shown relative to the working directory, Windows or POSIX separators", () => {
  assert.equal(describeToolCall("Read", { file_path: "C:\\mde\\mdex\\app\\x.md" }, "C:\\mde\\mdex"), "Read app/x.md");
  assert.equal(describeToolCall("Read", { file_path: "c:/MDE/mdex/app/x.md" }, "C:/mde/mdex/"), "Read app/x.md");
  assert.equal(describeToolCall("Read", { file_path: "D:/elsewhere/y.md" }, "C:/mde/mdex"), "Read D:/elsewhere/y.md");
  assert.equal(describeToolCall("Grep", { pattern: "foo", path: "/repo/src" }, "/repo"), 'Search "foo" in src');
  assert.equal(describeToolCall("Mystery", { thing: "value" }), "Mystery: value");
  assert.equal(describeToolCall("Mystery", {}), "Mystery");
});

test("unwrapShellCommand: strips powershell / bash / cmd wrappers, leaves plain commands alone", () => {
  assert.equal(unwrapShellCommand(String.raw`"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -Command 'Get-Content -Raw x.md'`), "Get-Content -Raw x.md");
  assert.equal(unwrapShellCommand("bash -lc 'ls -la'"), "ls -la");
  assert.equal(unwrapShellCommand('/bin/bash -lc "rg foo"'), "rg foo");
  assert.equal(unwrapShellCommand("cmd.exe /c dir"), "dir");
  assert.equal(unwrapShellCommand("git status"), "git status");
  assert.equal(unwrapShellCommand(undefined), "");
});

// ---- client activity reducer ------------------------------------------------------------------

test("applyActivity: tool lifecycle, label refinement, duplicate status suppression, done settles running", () => {
  let list = [];
  list = applyActivity(list, { kind: "status", label: "Starting claude…" });
  list = applyActivity(list, { kind: "status", label: "Thinking…" });
  list = applyActivity(list, { kind: "status", label: "Thinking…" });
  assert.equal(list.length, 2, "consecutive identical status lines collapse");
  list = applyActivity(list, { kind: "tool", id: "a", label: "Read" });
  list = applyActivity(list, { kind: "tool", id: "a", label: "Read app/x.md" });
  list = applyActivity(list, { kind: "tool", id: "b", label: "Grep" });
  assert.deepEqual(list.filter((e) => e.kind === "tool").map((e) => [e.label, e.state]), [["Read app/x.md", "running"], ["Grep", "running"]]);
  list = applyActivity(list, { kind: "tool-done", id: "a", error: false });
  list = applyActivity(list, { kind: "tool-done", id: "zzz", label: "Orphan", error: true });
  assert.deepEqual(list.filter((e) => e.kind === "tool").map((e) => e.state), ["done", "running", "error"]);
  list = applyActivity(list, { kind: "done", label: "Done", error: false });
  assert.ok(list.every((e) => e.state !== "running"));
  assert.equal(toolCount(list), 3);
  assert.equal(applyActivity(list, null), list);
  assert.equal(applyActivity(list, { kind: "bogus" }), list);
});

test("applyActivity: never mutates its input list", () => {
  const list = Object.freeze([Object.freeze({ kind: "tool", id: "a", label: "Read", state: "running" })]);
  const next = applyActivity(list, { kind: "tool-done", id: "a", error: false });
  assert.equal(list[0].state, "running");
  assert.equal(next[0].state, "done");
});

test("settleActivity: anything still running after an abnormal end is marked as stopped", () => {
  const settled = settleActivity([{ kind: "tool", id: "a", label: "Read", state: "running" }, { kind: "tool", id: "b", label: "Grep", state: "done" }]);
  assert.deepEqual(settled.map((e) => e.state), ["error", "done"]);
});

test("activityListHtml: escapes labels, limits to the most recent entries with an earlier-steps count", () => {
  assert.equal(activityListHtml([], escapeHtml), "");
  const list = Array.from({ length: 12 }, (_, i) => ({ kind: "tool", id: String(i), label: `step <${i}>`, state: i === 11 ? "running" : "done" }));
  const html = activityListHtml(list, escapeHtml, { limit: 8 });
  assert.match(html, /… 4 earlier steps/);
  assert.equal((html.match(/class="ai-activity-item/g) || []).length, 8);
  assert.match(html, /step &lt;11&gt;/);
  assert.doesNotMatch(html, /step <11>/);
  assert.match(html, /is-running/);
  const full = activityListHtml(list, escapeHtml);
  assert.equal((full.match(/class="ai-activity-item/g) || []).length, 12);
});

// ---- model selection --------------------------------------------------------------------------

test("normalizeModel: accepts plain model ids, rejects anything that could become extra CLI arguments", () => {
  assert.equal(normalizeModel(undefined), undefined);
  assert.equal(normalizeModel(""), undefined);
  assert.equal(normalizeModel("  "), undefined);
  for (const ok of ["sonnet", "opus", "claude-opus-5-5", "gpt-6-luna", "gpt-5.1-codex", "claude-sonnet-5[1m]", "org:model"]) assert.equal(normalizeModel(ok), ok);
  for (const bad of ["--dangerously-skip-permissions", "-m", "a b", "x;rm -rf", "$(id)", "a\"b", "a".repeat(101)]) {
    assert.throws(() => normalizeModel(bad), (e) => e.status === 400, bad);
  }
});

test("parseCodexModelList: maps app-server model/list, drops hidden models, keeps the default flag", () => {
  const response = { id: 2, result: { data: [
    { id: "gpt-a", model: "gpt-a", displayName: "GPT A", description: "big", hidden: false, isDefault: true },
    { id: "gpt-b", model: "gpt-b", displayName: "GPT B", hidden: true },
    { id: "gpt-c", model: "gpt-c", hidden: false },
  ] } };
  assert.deepEqual(parseCodexModelList(response), [
    { id: "gpt-a", label: "GPT A", description: "big", isDefault: true },
    { id: "gpt-c", label: "gpt-c", description: "", isDefault: false },
  ]);
  assert.deepEqual(parseCodexModelList({ error: { message: "nope" } }), []);
  assert.deepEqual(parseCodexModelList(null), []);
});

test("listModels: claude returns its alias list without spawning anything", async () => {
  const models = await listModels("claude");
  assert.ok(models.some((m) => m.id === "sonnet"));
  assert.ok(models.some((m) => m.id === "opus"));
  assert.ok(models.every((m) => normalizeModel(m.id) === m.id), "every offered model must pass validation");
});

test("askAIStream: invalid model is rejected before anything is spawned; demo mode echoes the model", async () => {
  const base = { question: "q", mode: "user", page: {}, history: [], agent: "claude", aiAgentConfig: { mode: "demo" } };
  await assert.rejects(askAIStream({ ...base, model: "--evil" }, () => {}), (e) => e.status === 400);
  const demo = await askAIStream({ ...base, model: "sonnet" }, () => {});
  assert.equal(demo.demo, true);
  assert.equal(demo.model, "sonnet");
  const noModel = await askAIStream(base, () => {});
  assert.equal(noModel.model, null);
});

test("askAIStream: the prompt names the app folder as the working directory, for every access level", async () => {
  const base = { question: "q", mode: "user", page: {}, history: [], appConfigDir: "C:/apps/demo" };
  const full = await askAIStream({ ...base, aiAgentConfig: { mode: "demo", access: "full" } }, () => {});
  assert.match(full.prompt, /Your working directory is this application's folder \(C:\/apps\/demo\); resolve "this app"/);
  const defaultAccess = await askAIStream({ ...base, aiAgentConfig: { mode: "demo" } }, () => {});
  assert.match(defaultAccess.prompt, /working directory is this application's folder \(C:\/apps\/demo\)/);
  const appOnly = await askAIStream({ ...base, aiAgentConfig: { mode: "demo", access: "app only" } }, () => {});
  assert.match(appOnly.prompt, /\(C:\/apps\/demo\)\. Only read files inside it\./);
  const noDir = await askAIStream({ ...base, appConfigDir: undefined, aiAgentConfig: { mode: "demo" } }, () => {});
  assert.doesNotMatch(noDir.prompt, /working directory/);
});

test("askAIStream: access none refuses regardless of model", async () => {
  await assert.rejects(
    askAIStream({ question: "q", mode: "user", page: {}, history: [], model: "sonnet", aiAgentConfig: { access: "none" } }, () => {}),
    (e) => e.status === 503,
  );
});

// ---- runCliStream timeouts: a busy agent is never killed, a silent one is -------------------------

// A fake CLI: node running a tiny script. It reads stdin (the prompt) and then behaves per script.
function fakeCli(script) { return { bin: process.execPath, args: ["-e", script] }; }

test("runCliStream: output keeps the process alive past the idle timeout; lines are delivered as they arrive", async () => {
  const lines = [];
  // Emits a line every 250ms for ~2.5s total; the 1s idle timeout (comfortably above node's own
  // startup time) would kill it long before the end if activity didn't reset the clock.
  const { bin, args } = fakeCli("let n=0;const t=setInterval(()=>{console.log(JSON.stringify({n:n++}));if(n===10){clearInterval(t);}},250);process.stdin.resume();");
  const result = await runCliStream({ requestId: randomUUID(), bin, args, promptText: "hi", label: "fake", idleTimeoutMs: 1000, maxDurationMs: 10_000, env: process.env },
    (line) => lines.push(JSON.parse(line).n),
    (code, err, resolve, reject) => (code === 0 ? resolve("ok") : reject(new Error(`exit ${code}`))));
  assert.equal(result, "ok");
  assert.deepEqual(lines, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("runCliStream: stderr output also counts as activity", async () => {
  const { bin, args } = fakeCli("let n=0;const t=setInterval(()=>{process.stderr.write('working\\n');if(++n===8){clearInterval(t);}},250);process.stdin.resume();");
  const result = await runCliStream({ requestId: randomUUID(), bin, args, promptText: "", label: "fake", idleTimeoutMs: 1000, maxDurationMs: 10_000, env: process.env },
    () => {}, (code, err, resolve) => resolve(err.split("\n").filter(Boolean).length));
  assert.equal(result, 8);
});

test("runCliStream: a silent process is stopped after the idle timeout with a clear message", async () => {
  const { bin, args } = fakeCli("setTimeout(()=>{},60000);process.stdin.resume();");
  const started = Date.now();
  await assert.rejects(
    runCliStream({ requestId: randomUUID(), bin, args, promptText: "", label: "fake", idleTimeoutMs: 300, maxDurationMs: 10_000, env: process.env }, () => {}, (c, e, resolve) => resolve()),
    /^Error: fake produced no output for 300ms and was stopped\.$/,
  );
  assert.ok(Date.now() - started < 5000);
});

test("runCliStream: the absolute ceiling stops even a chatty process", async () => {
  const { bin, args } = fakeCli("setInterval(()=>console.log('{}'),30);process.stdin.resume();");
  await assert.rejects(
    runCliStream({ requestId: randomUUID(), bin, args, promptText: "", label: "fake", idleTimeoutMs: 5_000, maxDurationMs: 400, env: process.env }, () => {}, (c, e, resolve) => resolve()),
    /fake exceeded its 400ms time limit and was stopped/,
  );
});

test("runCliStream: cancelAiRequest stops a running stream and reports cancellation", async () => {
  const requestId = randomUUID();
  const { bin, args } = fakeCli("setInterval(()=>console.log('{}'),50);process.stdin.resume();");
  let firstLine;
  const gotLine = new Promise((r) => { firstLine = r; });
  const run = runCliStream({ requestId, bin, args, promptText: "", label: "fake", idleTimeoutMs: 5_000, maxDurationMs: 10_000, env: process.env }, () => firstLine(), (c, e, resolve) => resolve());
  await gotLine;
  assert.equal(cancelAiRequest(requestId), true);
  await assert.rejects(run, /The request was cancelled\./);
  assert.equal(cancelAiRequest(requestId), false, "no longer registered once finished");
});

test("runCliStream: a trailing line without newline is still delivered", async () => {
  const lines = [];
  const { bin, args } = fakeCli("process.stdout.write('{\"a\":1}\\n{\"b\":2}');process.stdin.resume();process.stdin.on('end',()=>{});setTimeout(()=>process.exit(0),50);");
  await runCliStream({ requestId: randomUUID(), bin, args, promptText: "", label: "fake", idleTimeoutMs: 5_000, maxDurationMs: 10_000, env: process.env },
    (line) => lines.push(line), (c, e, resolve) => resolve());
  assert.deepEqual(lines, ['{"a":1}', '{"b":2}']);
});
