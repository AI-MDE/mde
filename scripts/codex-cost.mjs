#!/usr/bin/env node
// codex-cost.mjs — standalone: show Codex CLI token usage between two points, read
// straight from its own rollout session files (~/.codex/sessions/**/*.jsonl).
//
// Why this exists: Codex's live stream never reports usage (run-tracked.mjs already
// treats every Codex call as unmeasured), but the CLI DOES write a token_usage_record
// per turn into its own rollout file. Nothing in MDE reads that today. This is a
// manual, standalone tool — not wired into the tracked-run pipeline — for checking
// "what did that stretch of work cost, in tokens" by eye, between two tasks.
//
// Tokens and model calls only — no dollar figure. A per-model $/1M-token estimate was tried
// and removed: on real billing data it was 3-6x the actual charged amount (billing
// credits are not a flat token-rate product), so it produced a precise-looking number
// that was simply wrong. Turns/tokens are ground truth straight from Codex's own log;
// trust those, and get dollars from the actual billing dashboard.
//
// Usage:
//   node codex-cost.mjs                                   latest session, whole thing
//   node codex-cost.mjs "plan 01 eval"                     labeled: appends one log line too
//   node codex-cost.mjs --session <id-or-path>             a specific session
//   node codex-cost.mjs --since "2026-09-07T05:15:00Z"      only records at/after this
//   node codex-cost.mjs --until "2026-09-07T05:20:00Z"      only records at/before this
//   node codex-cost.mjs --since <ts1> --until <ts2>         a window ("between tasks")
//   node codex-cost.mjs --list                              list recent sessions, no totals
//   node codex-cost.mjs --log <file>                        override the log path
//   node codex-cost.mjs --no-log                            print only, skip the log line
//   node codex-cost.mjs --by-task                            break totals down per task —
//                                                              each UserMessage (a prompt you
//                                                              sent) starts a new bucket, running
//                                                              until the next one
//
// "Between tasks" in practice: note the wall-clock time before you start a task and
// after it ends, then run with --since/--until for that window — this reads Codex's
// own record of what happened, so it works even for work done by hand in the CLI.
//
// A bare positional arg is the LABEL for this invocation ("my-msg") — it names what
// you just did, is printed, and is appended as one JSONL line to the log (default
// .mde/goal-loop/codex-cost.log.jsonl, override with --log) alongside the model that
// actually served the calls (read from the session's own turn_context, not guessed)
// and the same totals printed to the terminal. One line per invocation — a running
// journal you can grep or load, not just a one-off terminal print.
//
// Exit: 0 ok · 2 bad args · 3 no session found.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const getOpt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const has = (n) => args.includes(n);

function usageAndExit(code) {
  console.error(`usage: node codex-cost.mjs ["<label>"] [--session <id-or-path>] [--since <ISO>] [--until <ISO>]
                    [--list] [--log <file>] [--no-log] [--by-task]`);
  process.exit(code);
}
if (has('--help') || has('-h')) usageAndExit(0);

// Positional label: the one arg that isn't a flag and isn't a flag's value.
const VALUE_OPTS = ['--session', '--since', '--until', '--log'];
const label = args.find((a, i) => !a.startsWith('--') && !VALUE_OPTS.includes(args[i - 1])) || null;

const sessionsRoot = path.join(os.homedir(), '.codex', 'sessions');
if (!fs.existsSync(sessionsRoot)) {
  console.error(`no Codex sessions directory found at ${sessionsRoot}`);
  process.exit(3);
}

// ---- find rollout files, newest first --------------------------------------
function allRolloutFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.startsWith('rollout-') && e.name.endsWith('.jsonl')) out.push(p);
    }
  };
  walk(root);
  out.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return out;
}

const files = allRolloutFiles(sessionsRoot);
if (!files.length) { console.error('no rollout-*.jsonl files found under ' + sessionsRoot); process.exit(3); }

if (has('--list')) {
  console.log(`${files.length} session(s), newest first:\n`);
  for (const f of files.slice(0, 25)) {
    const mtime = fs.statSync(f).mtimeMs;
    console.log(`  ${new Date(mtime).toISOString()}  ${path.basename(f)}`);
  }
  process.exit(0);
}

// ---- pick the target session -----------------------------------------------
const sessionArg = getOpt('--session');
let target;
if (sessionArg) {
  if (fs.existsSync(sessionArg)) {
    target = sessionArg;
  } else {
    target = files.find((f) => f.includes(sessionArg));
    if (!target) { console.error(`no session matching "${sessionArg}"`); process.exit(3); }
  }
} else {
  target = files[0];   // newest
}

// ---- parse the window --------------------------------------------------------
const since = getOpt('--since') ? new Date(getOpt('--since')) : null;
const until = getOpt('--until') ? new Date(getOpt('--until')) : null;
if (since && isNaN(since)) { console.error(`bad --since timestamp: ${getOpt('--since')}`); process.exit(2); }
if (until && isNaN(until)) { console.error(`bad --until timestamp: ${getOpt('--until')}`); process.exit(2); }

// ---- read the session, collect token_usage_record model calls in the window ---
const text = fs.readFileSync(target, 'utf8');
const lines = text.split('\n').filter((l) => l.trim());

let sessionMeta = null;
const turns = [];   // { timestamp, turnId, model, usage: {this record's own real usage} }
// The real model that served each turn (e.g. "gpt-5.6-sol") lives on turn_context,
// not session_meta (which only carries the provider, "openai"). Keep the LAST one
// seen at/before the window closes — a session can switch models mid-conversation.
let modelAtClose = null;
let modelSoFar = null;   // running "current model" as we scan, tags each turn below
// --by-task: each UserMessage event_msg starts a new task; its window runs until the
// next UserMessage (or end of session). Collected regardless of the flag — cheap, and
// keeps the parse loop in one pass.
const taskStarts = [];   // { timestamp, prompt }

for (const line of lines) {
  let d;
  try { d = JSON.parse(line); } catch { continue; }
  if (d.type === 'session_meta' && !sessionMeta) sessionMeta = d.payload;
  if (d.type === 'turn_context' && d.payload?.model) {
    modelSoFar = d.payload.model;
    const ts = new Date(d.timestamp);
    if (!until || ts <= until) modelAtClose = d.payload.model;
  }
  if (d.type === 'event_msg' && d.payload?.type === 'item_completed'
      && d.payload.item?.type === 'UserMessage') {
    const prompt = (d.payload.item.content || [])
      .filter((c) => c.type === 'text').map((c) => c.text || '').join('').trim();
    taskStarts.push({ timestamp: d.timestamp, prompt });
  }
  if (d.type !== 'token_usage_record') continue;
  const ts = new Date(d.timestamp);
  if (since && ts < since) continue;
  if (until && ts > until) continue;
  // `usage` is this record's OWN real per-call token count. `turn_token_usage` is NOT
  // a per-turn delta — it accumulates WITHIN a compaction window and resets on
  // compaction, so summing it across records inflates totals by orders of magnitude.
  // `usage` is what to sum.
  const u = d.payload?.usage || {};
  turns.push({
    timestamp: d.timestamp,
    turnId: d.payload?.turn_id || '',
    model: modelSoFar,   // whichever model's turn_context was last seen at this point
    usage: u,
  });
}

if (!turns.length) {
  console.log(`session: ${path.basename(target)}`);
  if (label) console.log(`label:   ${label}`);
  console.log(`model:   ${modelAtClose || sessionMeta?.model_provider || '?'}`);
  console.log('\nno token_usage_record entries in the requested window.');
  process.exit(0);
}

const sum = (key) => turns.reduce((a, t) => a + (t.usage?.[key] || 0), 0);
const totals = {
  input: sum('input_tokens'),
  cached: sum('cached_input_tokens'),
  cacheWrite: sum('cache_write_input_tokens'),
  output: sum('output_tokens'),
  reasoning: sum('reasoning_output_tokens'),
  total: sum('total_tokens'),
};

// ---- print ----------------------------------------------------------------
const model = modelAtClose || sessionMeta?.model_provider || '?';
const windowStart = since ? since.toISOString() : turns[0].timestamp;
const windowEnd = until ? until.toISOString() : turns[turns.length - 1].timestamp;

console.log(`session:  ${path.basename(target)}`);
if (label) console.log(`label:    ${label}`);
console.log(`model:    ${model}${sessionMeta?.cli_version ? `   cli: ${sessionMeta.cli_version}` : ''}`);
if (sessionMeta?.cwd) console.log(`cwd:      ${sessionMeta.cwd}`);
console.log(`window:   ${windowStart}  ->  ${windowEnd}`);
console.log(`calls:    ${turns.length}\n`);

const fmt = (n) => n.toLocaleString('en-US');
console.log(`  input tokens (fresh)   ${fmt(totals.input - totals.cached)}`);
console.log(`  input tokens (cached)  ${fmt(totals.cached)}`);
console.log(`  cache write tokens     ${fmt(totals.cacheWrite)}`);
console.log(`  output tokens          ${fmt(totals.output)}`);
console.log(`  reasoning tokens       ${fmt(totals.reasoning)}  (included in output)`);
console.log(`  non-cached + output    ${fmt(totals.input - totals.cached + totals.output)}`);
console.log(`  ----------------------------------------`);
console.log(`  total processed tokens ${fmt(totals.total)}  (includes cached input)`);

// ---- per-model breakdown (a session can switch models mid-way) -------------
const modelsSeen = [...new Set(turns.map((t) => t.model).filter(Boolean))];
if (modelsSeen.length > 1) {
  console.log(`\n  by model:`);
  for (const m of modelsSeen) {
    const mTurns = turns.filter((t) => t.model === m);
    const mTotal = mTurns.reduce((a, t) => a + (t.usage?.total_tokens || 0), 0);
    console.log(`    ${m.padEnd(16)} ${mTurns.length} call(s)   ${fmt(mTotal)} processed tokens`);
  }
}

// ---- --by-task: bucket the same calls by which task (UserMessage) they fell under ----
if (has('--by-task')) {
  const inWindow = taskStarts.filter((t) => {
    const ts = new Date(t.timestamp);
    return (!since || ts >= since) && (!until || ts <= until);
  });
  console.log(`\n  by task (${inWindow.length} task(s) in this window):\n`);
  if (!inWindow.length) {
    console.log('  no UserMessage boundaries found in this window.');
  } else {
    for (let i = 0; i < inWindow.length; i++) {
      const start = inWindow[i].timestamp;
      const end = i + 1 < inWindow.length ? inWindow[i + 1].timestamp : '9999';
      const bucket = turns.filter((t) => t.timestamp >= start && t.timestamp < end);
      const bsum = (key) => bucket.reduce((a, t) => a + (t.usage?.[key] || 0), 0);
      const bTotals = {
        input: bsum('input_tokens'), cached: bsum('cached_input_tokens'),
        output: bsum('output_tokens'), total: bsum('total_tokens'),
      };
      const promptShort = inWindow[i].prompt.replace(/\s+/g, ' ').slice(0, 70);
      console.log(`  [${i + 1}] "${promptShort}${inWindow[i].prompt.length > 70 ? '…' : ''}"`);
      console.log(`      calls: ${bucket.length}   fresh: ${fmt(bTotals.input - bTotals.cached)}   cached: ${fmt(bTotals.cached)}   output: ${fmt(bTotals.output)}   non-cached+output: ${fmt(bTotals.input - bTotals.cached + bTotals.output)}   processed: ${fmt(bTotals.total)}`);
    }
  }
}

// ---- log: one JSONL line per invocation ------------------------------------
// Silent by default (no --log needed) — every run appends unless --no-log is given.
// Log path is relative to THIS script's own folder, so it works from any cwd.
if (!has('--no-log')) {
  const logPath = getOpt('--log')
    ? path.resolve(getOpt('--log'))
    : path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'codex-cost.log.jsonl');
  const row = {
    at: new Date().toISOString(),
    label,
    session: path.basename(target),
    model,
    windowStart,
    windowEnd,
    turns: turns.length, // retained for compatibility with existing log consumers
    calls: turns.length,
    input: totals.input - totals.cached,
    cached: totals.cached,
    cacheWrite: totals.cacheWrite,
    output: totals.output,
    reasoning: totals.reasoning,
    nonCached: totals.input - totals.cached + totals.output,
    total: totals.total,
  };
  try {
    fs.appendFileSync(logPath, JSON.stringify(row) + '\n', 'utf8');
    console.log(`\n  logged -> ${logPath}`);
  } catch (e) {
    console.error(`\n  (could not write log at ${logPath}: ${e.message})`);
  }
}
