import test from "node:test";
import assert from "node:assert/strict";
import { parseClaudeStreamLine, parseCodexStreamLine, extractJson, cancelAiRequest } from "../src/ai.js";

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

test("extractJson: parses a bare JSON object", () => {
  assert.deepEqual(extractJson('{"a": 1}'), { a: 1 });
});

test("extractJson: parses JSON wrapped in a fenced code block", () => {
  assert.deepEqual(extractJson('Here you go:\n```json\n{"a": 1}\n```\nDone.'), { a: 1 });
});

test("extractJson: parses a fenced block with no language tag", () => {
  assert.deepEqual(extractJson('```\n{"a": 1}\n```'), { a: 1 });
});

test("extractJson: throws a clear error for unparseable text", () => {
  assert.throws(() => extractJson("not json at all"), /Could not parse the AI response as JSON/);
});

test("cancelAiRequest: returns false for an unknown/already-finished requestId", () => {
  assert.equal(cancelAiRequest("does-not-exist"), false);
});
