import test from "node:test";
import assert from "node:assert/strict";
import { parseClaudeStreamLine, parseCodexStreamLine, cancelAiRequest } from "../src/ai.js";

test("parseClaudeStreamLine: extracts a text_delta from a stream_event", () => {
  const line = JSON.stringify({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "Hello" } } });
  assert.deepEqual(parseClaudeStreamLine(line, false), { deltas: ["Hello"] });
});

test("parseClaudeStreamLine: ignores non-text-delta stream_events", () => {
  const line = JSON.stringify({ type: "stream_event", event: { type: "content_block_start", delta: {} } });
  assert.deepEqual(parseClaudeStreamLine(line, false), { deltas: [] });
});

test("parseClaudeStreamLine: uses the fully-buffered assistant message as a catch-up ONLY when no answer has streamed yet", () => {
  const line = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "Full answer" }] } });
  assert.deepEqual(parseClaudeStreamLine(line, false), { deltas: ["Full answer"] });
  // Once deltas have already arrived for this message, the same assistant catch-up line must be
  // ignored — otherwise the answer text would be duplicated.
  assert.deepEqual(parseClaudeStreamLine(line, true), { deltas: [] });
});

test("parseClaudeStreamLine: assistant message with multiple text blocks yields multiple deltas in order", () => {
  const line = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "Part 1. " }, { type: "text", text: "Part 2." }] } });
  assert.deepEqual(parseClaudeStreamLine(line, false), { deltas: ["Part 1. ", "Part 2."] });
});

test("parseClaudeStreamLine: ignores non-text content blocks (e.g. tool_use) inside an assistant message", () => {
  const line = JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", name: "Bash" }, { type: "text", text: "ok" }] } });
  assert.deepEqual(parseClaudeStreamLine(line, false), { deltas: ["ok"] });
});

test("parseClaudeStreamLine: ignores system/result lines and malformed JSON without throwing", () => {
  assert.deepEqual(parseClaudeStreamLine(JSON.stringify({ type: "system", subtype: "init" }), false), { deltas: [] });
  assert.deepEqual(parseClaudeStreamLine(JSON.stringify({ type: "result", subtype: "success" }), false), { deltas: [] });
  assert.deepEqual(parseClaudeStreamLine("not json at all {{{", false), { deltas: [] });
  assert.deepEqual(parseClaudeStreamLine("", false), { deltas: [] });
});

test("parseCodexStreamLine: extracts thread_id from thread.started", () => {
  assert.deepEqual(parseCodexStreamLine(JSON.stringify({ type: "thread.started", thread_id: "abc-123" })), { threadId: "abc-123" });
});

test("parseCodexStreamLine: extracts delta text from an item.agent_message", () => {
  assert.deepEqual(parseCodexStreamLine(JSON.stringify({ item: { type: "agent_message", text: "Hi" } })), { delta: "Hi" });
});

test("parseCodexStreamLine: extracts delta text from a delta.agent_message", () => {
  assert.deepEqual(parseCodexStreamLine(JSON.stringify({ delta: { type: "agent_message", text: " there" } })), { delta: " there" });
});

test("parseCodexStreamLine: ignores reasoning/command items and malformed JSON", () => {
  assert.deepEqual(parseCodexStreamLine(JSON.stringify({ item: { type: "reasoning", text: "thinking..." } })), {});
  assert.deepEqual(parseCodexStreamLine(JSON.stringify({ item: { type: "command_execution", command: "ls" } })), {});
  assert.deepEqual(parseCodexStreamLine("not json {{{"), {});
});

test("parseCodexStreamLine: a full realistic sequence reconstructs the answer with no duplication or loss", () => {
  const lines = [
    { type: "thread.started", thread_id: "t-1" },
    { item: { type: "agent_message", text: "The answer" } },
    { delta: { type: "agent_message", text: " is 42" } },
    { item: { type: "reasoning", text: "internal, ignored" } },
    { item: { type: "agent_message", text: "." } },
  ];
  let answer = "", threadId = null;
  for (const l of lines) {
    const { delta, threadId: t } = parseCodexStreamLine(JSON.stringify(l));
    if (t) threadId = t;
    if (delta) answer += delta;
  }
  assert.equal(threadId, "t-1");
  assert.equal(answer, "The answer is 42.");
});

test("cancelAiRequest: returns false for an unknown/already-finished requestId", () => {
  assert.equal(cancelAiRequest("does-not-exist"), false);
});

test("Designer mode works as the project's agent: it follows the Method and never sends the person to an editor", async () => {
  const { askAI } = await import("../src/ai.js");
  const designer = await askAI({ question: "Model a service request", mode: "designer", page: {}, history: [], aiAgentConfig: { mode: "demo" } });
  assert.match(designer.prompt, /bootstrap/);
  assert.match(designer.prompt, /Do the work yourself/);
  assert.doesNotMatch(designer.prompt, /Entity Designer >|name the specific page\/tab/);
  const user = await askAI({ question: "Where are my requests?", mode: "user", page: {}, history: [], aiAgentConfig: { mode: "demo" } });
  assert.match(user.prompt, /Do not change the application's Specs/);
});

test("parseUsageLine: token use from claude's result and codex's turn.completed", async () => {
  const { parseUsageLine } = await import("../src/ai.js");
  assert.deepEqual(parseUsageLine(JSON.stringify({ type: "result", subtype: "success", total_cost_usd: 0.0421, usage: { input_tokens: 12, cache_read_input_tokens: 9000, cache_creation_input_tokens: 1000, output_tokens: 456 } })),
    { input: 10012, cachedInput: 9000, output: 456, costUsd: 0.0421 });
  assert.deepEqual(parseUsageLine(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 8000, cached_input_tokens: 6000, output_tokens: 300 } })),
    { input: 8000, cachedInput: 6000, output: 300 });
  assert.equal(parseUsageLine(JSON.stringify({ type: "assistant", message: { content: [] } })), null);
  assert.equal(parseUsageLine("not json"), null);
});
