import { spawn, execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

// When this Workbench server is itself started from inside a Claude Code session (e.g. an
// agent's own dev-testing terminal, or a user running `npm start` from within Claude Code),
// CLAUDECODE=1 is set in the parent shell and inherited by every child process by default —
// including the `claude` CLI this file spawns. `claude` refuses to run nested under itself when
// it sees that variable, and depending on the exact invocation this can surface as an outright
// refusal OR as a silent hang with no output until the hard timeout kills it (the latter is what
// made this look like "no feedback at all" rather than a clear error). Stripping CLAUDECODE from
// just the spawned child's environment (not this process's own) fixes both cases without
// requiring the person running the Workbench to remember to unset anything themselves.
function cliEnv() {
  const env = { ...process.env };
  delete env.CLAUDECODE;
  return env;
}

// Business Rules prototype (designer/entity-designer.js's AI Rules tab): turns a plain-language
// rule statement into a method name, message, examples, and a JS implementation.
// Shells out to the Claude Code CLI (already authenticated on this machine) rather than
// calling the Anthropic API directly, so no API key needs to be configured here.
let claudeBin;
function resolveClaudeBin() {
  if (claudeBin !== undefined) return claudeBin;
  const finder = process.platform === "win32" ? "where" : "which";
  try {
    const raw = execFileSync(finder, ["claude"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    claudeBin = (process.platform === "win32"
      ? lines.find(l => l.toLowerCase().endsWith(".exe")) || lines.find(l => l.toLowerCase().endsWith(".cmd")) || lines[0]
      : lines[0]) || null;
  } catch { claudeBin = null; }
  return claudeBin;
}

function serviceUnavailable(message) { const e = new Error(message); e.status = 503; return e; }
function badRequest(message) { const e = new Error(message); e.status = 400; return e; }

// AI CLI calls are the one place this server shells out to a slow, occasionally-hanging external
// process with no built-in timeout of its own — a wedged `codex`/`claude` child otherwise sits
// forever with zero visibility (nothing logged, nothing to cancel). runCli() gives every call site
// three things: idle/ceiling timeouts, timestamped start/end/error logging to this process's
// own stderr (visible wherever `npm start`/main.js's console output is), and a registry of
// in-flight children keyed by requestId so an explicit cancel (see cancelAiRequest) can kill one
// on demand instead of waiting it out.
const RUNNING = new Map(); // requestId -> ChildProcess
// CLI calls are NOT bounded by a fixed wall-clock limit: an agent that reads files, searches,
// and runs tools can legitimately take several minutes, and a fixed 120s cut killed exactly those
// runs mid-work. Instead the stream is killed only after a stretch with no output at all (every
// stream-json / --json event resets the clock, so real activity keeps it alive), plus a generous
// absolute ceiling as a last-resort guard against a runaway process. Both are overridable.
const STREAM_IDLE_TIMEOUT_MS = Number(process.env.MDEX_AI_IDLE_TIMEOUT_MS) || 300_000;
const STREAM_MAX_DURATION_MS = Number(process.env.MDEX_AI_MAX_DURATION_MS) || 1_800_000;

export function cancelAiRequest(requestId) {
  const child = RUNNING.get(requestId);
  if (!child) return false;
  log(requestId, "cancel requested — killing child");
  child.mdexKillReason = "cancelled";
  child.kill();
  return true;
}

function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 120_000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms / 60_000)} minutes`;
}

function killMessage(label, reason, signal, { idleTimeoutMs, maxDurationMs }) {
  if (reason === "idle") return `${label} produced no output for ${formatDuration(idleTimeoutMs)} and was stopped.`;
  if (reason === "max") return `${label} exceeded its ${formatDuration(maxDurationMs)} time limit and was stopped.`;
  if (reason === "cancelled" || signal === "SIGTERM") return "The request was cancelled.";
  return `${label} was killed (${signal}).`;
}

function log(requestId, message) {
  console.error(`[ai ${new Date().toISOString()}] ${requestId} ${message}`);
}

// spawnFn: () => ChildProcess (stdio already ["pipe","pipe","pipe"]). onClose(code, out, err) must
// resolve/reject the caller's promise — kept as a callback rather than baking in a fixed
// "answer text" shape so codexPrint/claudePrint's different output handling (temp file vs stdout)
// both fit through the same timeout/logging/cancel machinery.
// Bounded like runCliStream (idle + absolute ceiling), not by a fixed wall clock: `claude --print`
// is silent until it finishes, but codex --json emits events as it works, and either may spend
// minutes on tool calls for a legitimate question.
function runCli({ requestId, bin, args, promptText, label, cwd, idleTimeoutMs = STREAM_IDLE_TIMEOUT_MS, maxDurationMs = STREAM_MAX_DURATION_MS }, onClose) {
  log(requestId, `spawning ${label}${cwd ? ` (cwd=${cwd})` : ""}: ${bin} ${args.join(" ")}`);
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"], env: cliEnv(), ...(cwd ? { cwd } : {}) });
    RUNNING.set(requestId, child);
    let out = "", err = "", settled = false;
    const stop = (reason, why) => {
      if (settled || child.mdexKillReason) return;
      log(requestId, `${why} — killing child`);
      child.mdexKillReason = reason;
      child.kill();
    };
    let idleTimer = setTimeout(() => stop("idle", `no output for ${idleTimeoutMs}ms`), idleTimeoutMs);
    const touch = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => stop("idle", `no output for ${idleTimeoutMs}ms`), idleTimeoutMs);
    };
    const maxTimer = setTimeout(() => stop("max", `exceeded ${maxDurationMs}ms`), maxDurationMs);
    const finish = (fn) => { if (settled) return; settled = true; clearTimeout(idleTimer); clearTimeout(maxTimer); RUNNING.delete(requestId); fn(); };
    child.stdout.on("data", c => { touch(); out += c; });
    child.stderr.on("data", c => { touch(); err += c; });
    child.on("error", (e) => finish(() => { log(requestId, `spawn error: ${e.message}`); reject(e); }));
    child.on("close", (code, signal) => finish(() => {
      const elapsed = Date.now() - startedAt;
      if (signal || child.mdexKillReason) {
        log(requestId, `killed (${child.mdexKillReason || signal}) after ${elapsed}ms`);
        return reject(new Error(killMessage(label, child.mdexKillReason, signal, { idleTimeoutMs, maxDurationMs })));
      }
      log(requestId, `closed with code ${code} after ${elapsed}ms`);
      try { onClose(code, out, err, resolve, reject); } catch (e) { reject(e); }
    }));
    child.stdin.write(promptText);
    child.stdin.end();
  });
}

// Streaming sibling of runCli: same timeout/logging/cancel/RUNNING machinery, but calls
// onLine(line) as each stdout line arrives (both CLIs' JSON-stream modes are one JSON object per
// line) instead of buffering everything until close. onClose(code, err, resolve, reject) still
// fires at the end so the caller can do final bookkeeping (e.g. resolve the session id) — by then
// every line has already been delivered to onLine, so onClose does not need to look at stdout.
export function runCliStream({ requestId, bin, args, promptText, label, cwd, env = cliEnv(), idleTimeoutMs = STREAM_IDLE_TIMEOUT_MS, maxDurationMs = STREAM_MAX_DURATION_MS }, onLine, onClose) {
  log(requestId, `spawning ${label} (stream)${cwd ? ` (cwd=${cwd})` : ""}: ${bin} ${args.join(" ")}`);
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"], env, ...(cwd ? { cwd } : {}) });
    RUNNING.set(requestId, child);
    let err = "", buffered = "", settled = false;
    const stop = (reason, why) => {
      if (settled || child.mdexKillReason) return;
      log(requestId, `${why} — killing child`);
      child.mdexKillReason = reason;
      child.kill();
    };
    let idleTimer = setTimeout(() => stop("idle", `no output for ${idleTimeoutMs}ms`), idleTimeoutMs);
    const touch = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => stop("idle", `no output for ${idleTimeoutMs}ms`), idleTimeoutMs);
    };
    const maxTimer = setTimeout(() => stop("max", `exceeded ${maxDurationMs}ms`), maxDurationMs);
    const finish = (fn) => { if (settled) return; settled = true; clearTimeout(idleTimer); clearTimeout(maxTimer); RUNNING.delete(requestId); fn(); };
    child.stdout.on("data", (chunk) => {
      touch();
      buffered += chunk;
      const lines = buffered.split("\n");
      buffered = lines.pop() ?? "";
      for (const line of lines) if (line.trim()) { try { onLine(line); } catch (e) { log(requestId, `onLine handler threw: ${e.message}`); } }
    });
    child.stderr.on("data", (c) => { touch(); err += c; });
    child.on("error", (e) => finish(() => { log(requestId, `spawn error: ${e.message}`); reject(e); }));
    child.on("close", (code, signal) => finish(() => {
      const elapsed = Date.now() - startedAt;
      if (buffered.trim()) { try { onLine(buffered); } catch (e) { log(requestId, `onLine handler threw: ${e.message}`); } }
      if (signal || child.mdexKillReason) {
        log(requestId, `killed (${child.mdexKillReason || signal}) after ${elapsed}ms`);
        return reject(new Error(killMessage(label, child.mdexKillReason, signal, { idleTimeoutMs, maxDurationMs })));
      }
      log(requestId, `closed with code ${code} after ${elapsed}ms`);
      try { onClose(code, err, resolve, reject); } catch (e) { reject(e); }
    }));
    child.stdin.write(promptText);
    child.stdin.end();
  });
}

// Codex CLI, alongside claudePrint above — same "shell out to the CLI already authenticated on
// this machine" reasoning, no API key configured here either. -s read-only rather than
// claudePrint's --dangerously-skip-permissions: this is a Q&A assistant, not a code-editing
// agent, so it should never be able to write files or run shell commands with side effects
// regardless of what a prompt asks. --output-last-message writes just the model's final answer
// to a temp file, sidestepping exec's own banner/session-id/token-count noise on stdout, which
// has no equivalent "just the answer" flag of its own.
let codexBin;
function resolveCodexBin() {
  if (codexBin !== undefined) return codexBin;
  const finder = process.platform === "win32" ? "where" : "which";
  try {
    const raw = execFileSync(finder, ["codex"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    codexBin = (process.platform === "win32"
      ? lines.find(l => l.toLowerCase().endsWith(".exe")) || lines.find(l => l.toLowerCase().endsWith(".cmd")) || lines[0]
      : lines[0]) || null;
  } catch { codexBin = null; }
  return codexBin;
}

// On Windows codex enforces -s read-only through its own sandbox. The "elevated" variant (which
// ~/.codex/config.toml may select via [windows] sandbox = "elevated") needs a helper setup that
// fails when spawned from a non-interactive server process ("helper_unknown_error: setup refresh
// had errors"), so every tool call — even reading a file — fails and codex answers blind. The
// "unelevated" sandbox still enforces read-only and works here. MDEX_CODEX_WINDOWS_SANDBOX
// overrides the choice; set it to "config" to keep whatever config.toml says.
function codexSandboxArgs() {
  if (process.platform !== "win32") return [];
  const choice = process.env.MDEX_CODEX_WINDOWS_SANDBOX || "unelevated";
  return choice === "config" ? [] : ["-c", `windows.sandbox="${choice}"`];
}

// sessionId is the codex "thread id" from a prior call's {"type":"thread.started",...} event.
// First call: `codex exec --json ...` (no -s here — resume doesn't accept -s, so the sandbox
// mode is fixed for the whole conversation at start time; read-only is still the right default
// for this Q&A assistant). Later calls: `codex exec resume <thread_id> ...`, which inherits the
// original session's sandbox and needs no -s of its own (confirmed via --help: -s is rejected).
// cwd is the application's own folder (see askAI/askAIStream), so the agent's relative paths —
// and what "this app" means to it — resolve against the app, not wherever the server was started.
export function codexPrint(promptText, sessionId, requestId = randomUUID(), cwd, model) {
  const bin = resolveCodexBin();
  if (!bin) throw serviceUnavailable("The codex CLI was not found on PATH.");
  const outFile = join(tmpdir(), `mdex-codex-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
  const args = sessionId
    ? ["exec", "resume", sessionId, ...codexSandboxArgs(), "--json", "--output-last-message", outFile]
    : ["exec", "-s", "workspace-write", ...codexSandboxArgs(), "--json", "--output-last-message", outFile];
  if (model) args.push("-m", model);
  args.push("-");
  return runCli({ requestId, bin, args, promptText, label: "codex", cwd }, (code, out, err, resolve, reject) => {
    if (code !== 0) { try { unlinkSync(outFile); } catch {} return reject(new Error(err.trim() || `codex CLI exited with code ${code}.`)); }
    const answer = readFileSync(outFile, "utf8");
    try { unlinkSync(outFile); } catch {}
    let threadId = sessionId || null;
    for (const line of out.split("\n")) {
      if (!line.trim()) continue;
      try {
        const event = JSON.parse(line);
        if (event.type === "thread.started" && event.thread_id) { threadId = event.thread_id; break; }
      } catch { /* not a JSON line (e.g. a warning) — ignore */ }
    }
    resolve({ answer, sessionId: threadId });
  });
}

// Streaming sibling of codexPrint: `codex exec --json` already prints one JSONL event per line
// with no separate flag needed (unlike claude, there is no "--include-partial-messages" — codex's
// --json stream includes an "item.completed"/"agent_message" delta as the model writes, per
// `codex exec --json`'s documented event stream). onChunk(deltaText) is called for each piece of
// visible answer text as it arrives; the final resolved value is still { answer, sessionId } for
// callers that also want the assembled whole (askAIStream uses the accumulated text instead, in
// case an event shape isn't recognized and a chunk is missed).
// Parses one line of `codex exec --json` output into { delta, threadId } (either may be
// undefined/null when the line carries neither, e.g. a "reasoning" or "command" item, which this
// read-only Q&A assistant never expects to see used but should not crash on). Exported standalone
// so its behavior against real/representative codex event shapes is unit-testable without
// spawning a real codex process.
export function parseCodexStreamLine(line) {
  let event;
  try { event = JSON.parse(line); } catch { return {}; } // not a JSON line (e.g. a warning) — ignore
  if (event.type === "thread.started" && event.thread_id) return { threadId: event.thread_id };
  // codex exec --json's streaming delta shape for the agent's own visible reply text — other
  // item types (reasoning, command execution, etc.) are not relevant to this Q&A assistant,
  // which only ever runs read-only with no tool-use expected.
  const delta = event.item?.type === "agent_message" ? event.item.text
    : event.delta?.type === "agent_message" ? event.delta.text
    : null;
  return typeof delta === "string" && delta ? { delta } : {};
}

// Activity = what the agent is doing while it isn't writing answer text (reading files, searching,
// running commands, calling MCP tools, thinking). Both CLIs spend most of a non-trivial run doing
// exactly this before any answer text appears, so without these events the UI can only show an
// idle timer. Each parser returns zero or more normalized activity records:
//   { kind: "status", label }                 — a transient state line (started, thinking…)
//   { kind: "tool", id, label }               — a tool call started (label may be refined later)
//   { kind: "tool-done", id, label?, error }  — that tool call finished (error: true if it failed)
//   { kind: "done", label, error }            — the run finished

// codex wraps each command in its shell invocation, e.g. `"C:\...\powershell.exe" -Command
// 'Get-Content -Raw x.md'` or `bash -lc 'ls'`; show just the command the model actually ran.
export function unwrapShellCommand(command) {
  const text = String(command ?? "");
  const match = text.match(/^\s*(?:"[^"]*(?:powershell|pwsh|bash|sh|cmd)(?:\.exe)?"|\S*(?:powershell|pwsh|bash|sh|cmd)(?:\.exe)?)\s+(?:-Command|-lc|-c|\/c)\s+([\s\S]+)$/i);
  if (!match) return text;
  const inner = match[1].trim();
  const quoted = inner.match(/^(['"])([\s\S]*)\1$/);
  return quoted ? quoted[2] : inner;
}

function truncate(text, max = 90) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function shortenPath(p, cwd) {
  const norm = (s) => String(s || "").replace(/\\/g, "/");
  const file = norm(p);
  const base = norm(cwd || process.cwd()).replace(/\/+$/, "");
  if (base && file.toLowerCase().startsWith(base.toLowerCase() + "/")) return file.slice(base.length + 1);
  return file;
}

// A short, human-readable line for one tool call, e.g. "Read mde/method/bootstrap.md".
export function describeToolCall(name, input = {}, cwd) {
  const i = input || {};
  switch (name) {
    case "Read": return `Read ${shortenPath(i.file_path, cwd)}`;
    case "Write": return `Write ${shortenPath(i.file_path, cwd)}`;
    case "Edit": case "MultiEdit": return `Edit ${shortenPath(i.file_path, cwd)}`;
    case "Grep": return `Search "${truncate(i.pattern, 50)}"${i.path ? ` in ${shortenPath(i.path, cwd)}` : ""}`;
    case "Glob": return `Find files ${truncate(i.pattern, 60)}`;
    case "Bash": case "PowerShell": return `Run ${truncate(i.command, 80)}`;
    case "WebFetch": return `Fetch ${truncate(i.url, 80)}`;
    case "WebSearch": return `Search web "${truncate(i.query, 60)}"`;
    case "ToolSearch": return `Load tool ${truncate(String(i.query || "").replace(/^select:/, ""), 60)}`;
    case "Agent": case "Task": return `Sub-agent: ${truncate(i.description || i.prompt, 70)}`;
    case "TodoWrite": return "Update plan";
    default: {
      const firstString = Object.values(i).find((v) => typeof v === "string");
      return firstString ? `${name}: ${truncate(firstString, 70)}` : String(name || "tool");
    }
  }
}

export function parseCodexActivity(line, cwd) {
  let event;
  try { event = JSON.parse(line); } catch { return []; }
  if (event.type === "thread.started") return [{ kind: "status", label: "Codex session started" }];
  if (event.type === "turn.started") return [{ kind: "status", label: "Thinking…" }];
  if (event.type === "turn.completed") return [{ kind: "done", label: "Done", error: false }];
  if (event.type === "turn.failed" || event.type === "error") {
    return [{ kind: "done", label: `Failed: ${truncate(event.error?.message || event.message || "error", 120)}`, error: true }];
  }
  const item = event.item;
  if (!item || (event.type !== "item.started" && event.type !== "item.completed")) return [];
  let label = null;
  if (item.type === "command_execution") label = `Run ${truncate(unwrapShellCommand(item.command), 80)}`;
  else if (item.type === "mcp_tool_call") label = item.arguments?.title ? truncate(item.arguments.title, 80) : `${item.server || "mcp"}.${item.tool || "tool"}`;
  else if (item.type === "file_change") label = `Edit ${(item.changes || []).map((c) => shortenPath(c.path, cwd)).join(", ") || "files"}`;
  else if (item.type === "web_search") label = `Search web "${truncate(item.query, 60)}"`;
  else if (item.type === "todo_list") label = "Update plan";
  else if (item.type === "reasoning") return event.type === "item.started" ? [{ kind: "status", label: "Reasoning…" }] : [];
  if (!label) return []; // agent_message / user_message carry answer text, not activity
  if (event.type === "item.started") return [{ kind: "tool", id: item.id, label }];
  const failed = item.status === "failed" || Boolean(item.error) || (typeof item.exit_code === "number" && item.exit_code !== 0);
  return [{ kind: "tool-done", id: item.id, label, error: failed }];
}

export function codexPrintStream(promptText, sessionId, requestId = randomUUID(), cwd, onChunk, onActivity = (_activity) => {}, model) {
  const bin = resolveCodexBin();
  if (!bin) throw serviceUnavailable("The codex CLI was not found on PATH.");
  const args = sessionId
    ? ["exec", "resume", sessionId, ...codexSandboxArgs(), "--json"]
    : ["exec", "-s", "workspace-write", ...codexSandboxArgs(), "--json"];
  if (model) args.push("-m", model);
  args.push("-");
  let threadId = sessionId || null;
  let answer = "";
  return runCliStream({ requestId, bin, args, promptText, label: "codex", cwd }, (line) => {
    const { delta, threadId: newThreadId } = parseCodexStreamLine(line);
    if (newThreadId) threadId = newThreadId;
    // codex emits each agent_message item whole; separate consecutive messages (e.g. "I'll read
    // the file." then the actual answer) instead of gluing them into one run-on sentence.
    if (delta) { const piece = answer ? "\n\n" + delta : delta; answer += piece; onChunk(piece); }
    for (const activity of parseCodexActivity(line, cwd)) onActivity(activity);
  }, (code, err, resolve, reject) => {
    if (code !== 0 && !answer) return reject(new Error(err.trim() || `codex CLI exited with code ${code}.`));
    resolve({ answer, sessionId: threadId });
  });
}

// Shared by every AI-CLI call site in this file — picks the print function for a client-chosen
// agent, defaulting to claude (the original, still the default everywhere but askAI's explicit
// picker below). Returns { answer, sessionId } uniformly so callers don't need to branch on agent.
function printWith(agent, promptText, sessionId, requestId, cwd, model) {
  return agent === "codex" ? codexPrint(promptText, sessionId, requestId, cwd, model) : claudePrint(promptText, sessionId, requestId, cwd, model);
}

function printStreamWith(agent, promptText, sessionId, requestId, cwd, onChunk, onActivity, model) {
  return agent === "codex"
    ? codexPrintStream(promptText, sessionId, requestId, cwd, onChunk, onActivity, model)
    : claudePrintStream(promptText, sessionId, requestId, cwd, onChunk, onActivity, model);
}

// Model names are passed straight to a CLI flag; accept only plain identifiers (e.g. "sonnet",
// "claude-opus-5-5", "gpt-5.1-codex") so a request can't smuggle extra arguments.
export function normalizeModel(model) {
  if (model == null || model === "") return undefined;
  const value = String(model).trim();
  if (!value) return undefined;
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\[\]-]{0,99}$/.test(value)) throw badRequest(`Invalid model name: ${value}`);
  return value;
}

// sessionId here is a client-generated UUID. First call: `--session-id <uuid>` fixes the
// conversation's id up front. Later calls: `--resume <uuid>` continues it. Untested against a
// live claude CLI from inside this sandboxed session (nested Claude Code is blocked here) —
// implemented from `claude --help`'s documented flags.
export function claudePrint(promptText, sessionId, requestId = randomUUID(), cwd, model) {
  const bin = resolveClaudeBin();
  if (!bin) throw serviceUnavailable("The claude CLI was not found on PATH.");
  const id = sessionId || randomUUID();
  const args = ["--print", "--dangerously-skip-permissions"];
  args.push(sessionId ? "--resume" : "--session-id", id);
  if (model) args.push("--model", model);
  return runCli({ requestId, bin, args, promptText, label: "claude", cwd }, (code, out, err, resolve, reject) => {
    if (code !== 0) return reject(new Error(err.trim() || `claude CLI exited with code ${code}.`));
    resolve({ answer: out, sessionId: id });
  });
}

// Streaming sibling of claudePrint. --output-format=stream-json prints one JSON event per line;
// --include-partial-messages additionally emits incremental deltas as the model writes, in the
// same shape the Anthropic Messages API's own streaming uses: a "stream_event" wrapper around a
// content_block_delta event carrying {delta: {type: "text_delta", text: "..."}}. onChunk(text) is
// called for each such delta. Untested against a live claude CLI from inside this sandboxed
// session (nested Claude Code is blocked here) — implemented from `claude --help`'s documented
// flags and the Messages API's documented streaming event shape.
// Parses one line of `claude --output-format=stream-json --include-partial-messages` output.
// hasAnswerSoFar tells it whether the caller has already accumulated any text for the CURRENT
// message — needed because a fully-buffered "assistant" message is only a catch-up fallback for
// whatever content arrived before this process attached (see below), and using it correctly
// requires knowing whether the delta stream already covered that text. Returns { deltas }, an
// array of zero or more text pieces the caller should append/emit, in order, so the two
// possible-multi-block cases (a multi-block "assistant" message) don't lose text. Exported
// standalone so its behavior against real/representative claude event shapes is unit-testable
// without spawning a real claude process.
export function parseClaudeStreamLine(line, hasAnswerSoFar) {
  let event;
  try { event = JSON.parse(line); } catch { return { deltas: [] }; } // not a JSON line — ignore
  // Two paths carry visible answer text: a partial delta (only present with
  // --include-partial-messages) and a fully-buffered non-streamed assistant message (the
  // fallback every --output-format=stream-json response includes regardless). Prefer the delta
  // when present; the full "assistant" message's text is used only as a catch-up for whatever
  // content arrived before this process attached, so text is never duplicated.
  const delta = event.type === "stream_event" && event.event?.type === "content_block_delta" && event.event.delta?.type === "text_delta"
    ? event.event.delta.text
    : null;
  if (typeof delta === "string" && delta) return { deltas: [delta] };
  if (!hasAnswerSoFar && event.type === "assistant" && Array.isArray(event.message?.content)) {
    // Only used when no delta arrived at all for this message (e.g. --include-partial-messages
    // produced nothing) — otherwise the delta stream already covered this text.
    const deltas = event.message.content
      .filter((block) => block.type === "text" && typeof block.text === "string" && block.text)
      .map((block) => block.text);
    return { deltas };
  }
  return { deltas: [] };
}

// Activity records (see parseCodexActivity above for the shape) from one line of claude's
// stream-json output. Tool calls appear three times in that stream: a content_block_start with
// just the tool name (sent the moment the model decides to call it — used so the UI shows the call
// immediately), the complete "assistant" message with the tool's full input (used to refine the
// label, e.g. which file), and a "user" message carrying the tool_result (the call finished).
export function parseClaudeActivity(line, cwd) {
  let event;
  try { event = JSON.parse(line); } catch { return []; }
  if (event.type === "system" && event.subtype === "init") return [{ kind: "status", label: `Claude started${event.model ? ` (${event.model})` : ""}` }];
  if (event.type === "stream_event" && event.event?.type === "content_block_start") {
    const block = event.event.content_block || {};
    if (block.type === "tool_use") return [{ kind: "tool", id: block.id, label: String(block.name || "tool") }];
    if (block.type === "thinking") return [{ kind: "status", label: "Thinking…" }];
    return [];
  }
  if (event.type === "assistant" && Array.isArray(event.message?.content)) {
    return event.message.content
      .filter((block) => block.type === "tool_use")
      .map((block) => ({ kind: "tool", id: block.id, label: describeToolCall(block.name, block.input, cwd) }));
  }
  if (event.type === "user" && Array.isArray(event.message?.content)) {
    return event.message.content
      .filter((block) => block.type === "tool_result")
      .map((block) => ({ kind: "tool-done", id: block.tool_use_id, error: Boolean(block.is_error) }));
  }
  if (event.type === "result") {
    const seconds = typeof event.duration_ms === "number" ? `, ${Math.round(event.duration_ms / 1000)}s` : "";
    return event.subtype === "success"
      ? [{ kind: "done", label: `Done${event.num_turns ? ` — ${event.num_turns} turn${event.num_turns === 1 ? "" : "s"}` : ""}${seconds}`, error: false }]
      : [{ kind: "done", label: `Ended: ${event.subtype || "error"}${seconds}`, error: true }];
  }
  return [];
}

function isClaudeTextBlockStart(line) {
  try {
    const event = JSON.parse(line);
    return event.type === "stream_event" && event.event?.type === "content_block_start" && event.event.content_block?.type === "text";
  } catch { return false; }
}

export function claudePrintStream(promptText, sessionId, requestId = randomUUID(), cwd, onChunk, onActivity = (_activity) => {}, model) {
  const bin = resolveClaudeBin();
  if (!bin) throw serviceUnavailable("The claude CLI was not found on PATH.");
  const id = sessionId || randomUUID();
  const args = ["--print", "--dangerously-skip-permissions", "--output-format", "stream-json", "--include-partial-messages", "--verbose"];
  args.push(sessionId ? "--resume" : "--session-id", id);
  if (model) args.push("--model", model);
  let answer = "";
  return runCliStream({ requestId, bin, args, promptText, label: "claude", cwd }, (line) => {
    // A run with tool use produces text in several separate assistant messages ("I'll read the
    // file." ... tool calls ... "The file says…"); separate them rather than gluing sentences.
    if (answer && !answer.endsWith("\n\n") && isClaudeTextBlockStart(line)) { answer += "\n\n"; onChunk("\n\n"); }
    const { deltas } = parseClaudeStreamLine(line, Boolean(answer));
    for (const delta of deltas) { answer += delta; onChunk(delta); }
    for (const activity of parseClaudeActivity(line, cwd)) onActivity(activity);
  }, (code, err, resolve, reject) => {
    if (code !== 0 && !answer) return reject(new Error(err.trim() || `claude CLI exited with code ${code}.`));
    resolve({ answer: answer.trim(), sessionId: id });
  });
}

export function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  try { return JSON.parse(candidate); } catch { throw new Error("Could not parse the AI response as JSON."); }
}

export async function interpretRuleWithAI({ entityName, statement, rule }) {
  const instructions = [
    `You interpret a plain-language business rule for the entity "${entityName}" into a precise, testable specification.`,
    `Respond with ONLY a JSON object (no prose, no markdown fences) with this shape:`,
    `{`,
    `  "interpretation": "one precise paragraph restating the rule unambiguously",`,
    `  "method": "camelCaseMethodName",`,
    `  "message": "the failure message a business user sees when the rule blocks them",`,
    `  "examples": [{"data": {"field": "value"}, "expected": "pass or fail", "description": "what this demonstrates"}],`,
    `  "implementation": "a self-contained JavaScript function 'function METHODNAME(ctx, data) { ... return {passed, message} }' implementing the rule"`,
    `}`,
    `Provide at least 2 examples (at least one pass, one fail). Keep the implementation self-contained and readable.`,
    ``,
    `Business rule statement: ${statement}`,
    ``,
    `Existing draft (may be partial): ${JSON.stringify(rule, null, 2)}`
  ].join("\n");
  const { answer: text } = await claudePrint(instructions);
  return { ...extractJson(text), _debug: { prompt: instructions, rawResponse: text } };
}

export async function testRuleWithAI({ entityName, rule }) {
  if (!rule.implementation && !rule.method) throw new Error("Interpret the rule before testing it.");
  const instructions = [
    `You are verifying a business rule's examples against its stated interpretation for the entity "${entityName}".`,
    `For each example, decide whether the described implementation would actually produce the example's expected outcome ("pass" or "fail"), given the rule's interpretation.`,
    `Respond with ONLY a JSON object (no prose, no markdown fences): {"results": [{"passed": boolean, "message": "short explanation"}]} — one entry per example, in order.`,
    ``,
    `Rule: ${JSON.stringify(rule, null, 2)}`
  ].join("\n");
  const { answer: text } = await claudePrint(instructions);
  return { ...extractJson(text), _debug: { prompt: instructions, rawResponse: text } };
}

// Global "AI assist" panel (designer/shell.js, embedded in a page's Property panel when one
// is open, or a floating drawer otherwise): a free-text Q&A helper available on every page.
// The person picks which of two roles they're asking as — this is plain conversational
// help, not a structured extraction task like the rule functions above, so the response is
// free text, not JSON.
const ASSIST_SYSTEM_PROMPTS = {
  // End-User: using the running application to get work done — entering data, searching,
  // running operations/use cases. Should never suggest editing the schema/model.
  user: [
    `You are an in-app assistant for someone USING the MDEX Workbench as an end user — entering and looking up records, running an entity's operations, working through use cases.`,
    `Help them get their task done: where to find something, what a field means, why an action might be unavailable (e.g. a rule blocking it), how to complete a workflow.`,
    `Do not suggest editing the entity model, rules, authorization, or other design-time configuration — if their question is really about changing how the application works rather than using it, say so and suggest they switch this assistant to Designer mode (or ask someone with design access).`,
  ].join(" "),
  // Designer: editing the application itself — entities, attributes, operations, rules,
  // states, authorization, roles, layouts. Should actively point at where to make changes.
  designer: [
    `You are an in-app assistant for someone DESIGNING the MDEX Workbench application — editing entities, attributes, operations, rules, states/transitions, authorization, roles, layouts, and use cases.`,
    `Help them make the change they're describing: name the specific page/tab to use (e.g. "Entity Designer > Rules tab", "Authorization page, By Entity"), what to fill in, and any constraints (e.g. a rule needs a message, a Conditional authorization cell needs a rule or expression).`,
    `Prefer expressing new behavior as data in the semantic model (entities/rules/operations) rather than suggesting custom code, consistent with this project's own approach: AI/tools manage knowledge, the runtime interprets it.`,
  ].join(" "),
};

// sessionId, when present, is a prior turn's CLI session/thread id (see codexPrint/claudePrint):
// the conversation already lives in that CLI session, so history doesn't need to be replayed as
// text again — only the system prompt, current page context, and the new question.
//
// aiAgentConfig (Application.ai_agent in app.json, see main.js): { mode: "demo"|"live", access:
// "none"|"app only"|"full" }. access "none" refuses before ever constructing a prompt or
// resolving a CLI binary. mode "demo" builds the exact same prompt a live call would send, but
// returns it as the answer instead of spawning anything — "show the prompt only" (notes.txt).
//
// The CLI always runs with the application's folder (appConfigDir) as its working directory,
// whatever the access level: the assistant is asked about this app, so that is where its
// relative paths must resolve. (It used to inherit the server's cwd unless access was
// "app only", which meant e.g. framework/workbench when started from there.) "app only" also
// tells the agent to stay inside that folder; "full" lets it look beyond it.
function assistWorkingDirectory(appConfigDir) {
  return appConfigDir || undefined;
}

function workspaceInstruction(access, cwd) {
  if (!cwd) return "";
  return access === "app only"
    ? `Your working directory is this application's folder (${cwd}). Only read files inside it.`
    : `Your working directory is this application's folder (${cwd}); resolve "this app", relative paths, and file references against it.`;
}
function buildAskInstructions({ question, mode, page, history, sessionId, workspace = "" }) {
  const systemPrompt = ASSIST_SYSTEM_PROMPTS[mode] || ASSIST_SYSTEM_PROMPTS.user;
  const contextLines = Object.entries(page).filter(([, v]) => v).map(([k, v]) => `- ${k}: ${v}`);
  return [
    systemPrompt,
    workspace,
    `Answer helpfully and concisely, in plain text (no markdown fences).`,
    contextLines.length ? `They are currently on this page:\n${contextLines.join("\n")}` : `No specific page context was provided.`,
    (!sessionId && history.length) ? `Recent conversation (oldest first):\n${history.map(m => `${m.role === "user" ? "Person" : "Assistant"}: ${m.text}`).join("\n")}` : ``,
    ``,
    `Question: ${question}`
  ].filter(Boolean).join("\n\n");
}

export async function askAI({ question, mode, page, history, agent, sessionId, model, requestId = randomUUID(), aiAgentConfig, appConfigDir }) {
  const access = aiAgentConfig?.access ?? "full";
  if (access === "none") throw serviceUnavailable("AI Assist is disabled for this application.");
  const resolvedModel = normalizeModel(model);
  const cwd = assistWorkingDirectory(appConfigDir);
  const instructions = buildAskInstructions({ question, mode, page, history, sessionId, workspace: workspaceInstruction(access, cwd) });
  const resolvedAgent = agent === "codex" ? "codex" : "claude";
  if (aiAgentConfig?.mode === "demo") {
    return { answer: "[Demo mode] AI is not actually called — this is the prompt that would have been sent:", prompt: instructions, agent: resolvedAgent, model: resolvedModel ?? null, sessionId: null, demo: true };
  }
  const { answer, sessionId: nextSessionId } = await printWith(resolvedAgent, instructions, sessionId, requestId, cwd, resolvedModel);
  return { answer: answer.trim(), prompt: instructions, agent: resolvedAgent, model: resolvedModel ?? null, sessionId: nextSessionId };
}

// Streaming sibling of askAI: identical prompt-building and demo-mode short-circuit, but calls
// onChunk(text) with each piece of answer text as the CLI produces it (see
// claudePrintStream/codexPrintStream) instead of resolving once with the whole answer. Demo mode
// still returns synchronously with no CLI spawned — there is nothing to stream in that case, so
// the caller receives the same shape askAI's demo branch returns, not a chunk callback.
//
// onActivity(record) receives what the agent is doing in the background — tool calls starting and
// finishing, thinking, start/finish status (see parseClaudeActivity/parseCodexActivity) — so the UI
// can show progress while no answer text is arriving. model, when given, overrides the CLI's
// configured default model.
export async function askAIStream({ question, mode, page, history, agent, sessionId, model, requestId = randomUUID(), aiAgentConfig, appConfigDir }, onChunk, onActivity = (_activity) => {}) {
  const access = aiAgentConfig?.access ?? "full";
  if (access === "none") throw serviceUnavailable("AI Assist is disabled for this application.");
  const resolvedModel = normalizeModel(model);
  const cwd = assistWorkingDirectory(appConfigDir);
  const instructions = buildAskInstructions({ question, mode, page, history, sessionId, workspace: workspaceInstruction(access, cwd) });
  const resolvedAgent = agent === "codex" ? "codex" : "claude";
  if (aiAgentConfig?.mode === "demo") {
    return { answer: "[Demo mode] AI is not actually called — this is the prompt that would have been sent:", prompt: instructions, agent: resolvedAgent, model: resolvedModel ?? null, sessionId: null, demo: true };
  }
  onActivity({ kind: "status", label: `Starting ${resolvedAgent}${resolvedModel ? ` (${resolvedModel})` : ""}…` });
  const { answer, sessionId: nextSessionId } = await printStreamWith(resolvedAgent, instructions, sessionId, requestId, cwd, onChunk, onActivity, resolvedModel);
  return { answer: answer.trim(), prompt: instructions, agent: resolvedAgent, model: resolvedModel ?? null, sessionId: nextSessionId };
}

// Models the AI Assist picker offers per agent. The claude CLI has no list command, so it gets its
// documented aliases (which always track the newest model of each tier) plus current full ids.
// codex does: its app-server answers a JSON-RPC model/list; that takes a few seconds to spawn, so
// the result is cached per process. Any failure yields an empty list — the picker still lets the
// person type a model name or keep the CLI's configured default.
const CLAUDE_MODELS = [
  { id: "opus", label: "Opus (latest)" },
  { id: "sonnet", label: "Sonnet (latest)" },
  { id: "haiku", label: "Haiku (latest)" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
  { id: "claude-sonnet-5", label: "Claude Sonnet 5" },
  { id: "claude-fable-5-1", label: "Claude Fable 5.1" },
  { id: "claude-haiku-4-5-20251001", label: "Claude Haiku 4.5" },
];
let codexModelsCache = null;

export function parseCodexModelList(response) {
  const data = response?.result?.data;
  if (!Array.isArray(data)) return [];
  return data
    .filter((m) => m && !m.hidden && typeof (m.model || m.id) === "string")
    .map((m) => ({ id: m.model || m.id, label: m.displayName || m.model || m.id, description: m.description || "", isDefault: Boolean(m.isDefault) }));
}

function fetchCodexModels(timeoutMs = 20_000) {
  const bin = resolveCodexBin();
  if (!bin) return Promise.resolve([]);
  return new Promise((resolve) => {
    let child;
    try { child = spawn(bin, ["app-server"], { env: cliEnv(), windowsHide: true }); } catch { return resolve([]); }
    let buf = "";
    let settled = false;
    const finish = (models) => { if (settled) return; settled = true; clearTimeout(timer); try { child.kill(); } catch {} resolve(models); };
    const timer = setTimeout(() => finish([]), timeoutMs);
    child.on("error", () => finish([]));
    child.on("close", () => finish([]));
    child.stdout.on("data", (chunk) => {
      buf += chunk;
      let n;
      while ((n = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, n).trim();
        buf = buf.slice(n + 1);
        let message;
        try { message = JSON.parse(line); } catch { continue; }
        if (message.id === 1) child.stdin.write(JSON.stringify({ id: 2, method: "model/list", params: {} }) + "\n");
        else if (message.id === 2) finish(parseCodexModelList(message));
      }
    });
    child.stdin.write(JSON.stringify({ id: 1, method: "initialize", params: { clientInfo: { name: "mdex-workbench", title: "MDEX Workbench", version: "1" }, capabilities: { experimentalApi: true } } }) + "\n");
  });
}

export async function listModels(agent) {
  if (agent !== "codex") return CLAUDE_MODELS;
  if (!codexModelsCache) {
    codexModelsCache = fetchCodexModels().then((models) => { if (!models.length) codexModelsCache = null; return models; });
  }
  return codexModelsCache;
}
