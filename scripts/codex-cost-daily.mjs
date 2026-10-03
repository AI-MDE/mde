#!/usr/bin/env node
// codex-cost-daily.mjs — report Codex CLI token usage across ALL sessions on one
// calendar day, read straight from ~/.codex/sessions/**/*.jsonl (sibling to
// codex-cost.mjs, which reports one session/window at a time; this rolls up a day).
//
// A "session" here is one rollout file. A rollout can stay active for days after
// its folder date, so records are assigned by their own timestamps. All rollout
// files are scanned to keep historical and long-running-session reports correct.
//
// Tokens and model calls only — no dollar figure. A per-model $/1M-token estimate was tried
// and removed: on real billing data it was 3-6x the actual charged amount (billing
// credits are not a flat token-rate product), so it produced a precise-looking number
// that was simply wrong. Turns/tokens are ground truth straight from Codex's own log;
// trust those, and get dollars from the actual billing dashboard.
//
// Usage:
//   node codex-cost-daily.mjs                        today (local date)
//   node codex-cost-daily.mjs 2026-09-06              a specific date (YYYY-MM-DD)
//   node codex-cost-daily.mjs --by-label              group by label logged via
//                                                      codex-cost.mjs's log, where a
//                                                      session's calls overlap a label's
//                                                      window (best-effort join)
//
// Exit: 0 ok (even with zero sessions — an empty day is a valid report) · 2 bad args.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const getOpt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const has = (n) => args.includes(n);

if (has('--help') || has('-h')) {
  console.error(`usage: node codex-cost-daily.mjs [YYYY-MM-DD] [--by-label]`);
  process.exit(0);
}

// ---- resolve the target date -----------------------------------------------
const dateArg = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
const now = dateArg ? new Date(dateArg + 'T00:00:00') : new Date();
if (isNaN(now)) { console.error(`bad date: ${dateArg}`); process.exit(2); }
const yyyy = String(now.getFullYear());
const mm = String(now.getMonth() + 1).padStart(2, '0');
const dd = String(now.getDate()).padStart(2, '0');
const dateLabel = `${yyyy}-${mm}-${dd}`;
const dayStart = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
const dayEnd = new Date(Number(yyyy), Number(mm) - 1, Number(dd) + 1);

const sessionsRoot = path.join(os.homedir(), '.codex', 'sessions');
const rolloutFiles = [];
const collectRollouts = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) collectRollouts(target);
    else if (entry.name.startsWith('rollout-') && entry.name.endsWith('.jsonl')) rolloutFiles.push(target);
  }
};

if (!fs.existsSync(sessionsRoot)) {
  console.log(`codex sessions for ${dateLabel}: none (no folder at ${sessionsRoot})`);
  process.exit(0);
}

collectRollouts(sessionsRoot);
const files = rolloutFiles
  .sort();   // filenames carry the timestamp — lexical sort is chronological

if (!files.length) {
  console.log(`codex sessions for ${dateLabel}: none`);
  process.exit(0);
}

// ---- parse each session file into one summary row --------------------------
function summarizeSession(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim());
  let sessionMeta = null;
  let firstTs = null, lastTs = null;
  const modelSeen = new Set();
  let modelSoFar = null;
  const sums = { input: 0, cached: 0, cacheWrite: 0, output: 0, reasoning: 0, total: 0 };
  let callCount = 0;

  for (const line of lines) {
    let d;
    try { d = JSON.parse(line); } catch { continue; }
    if (d.type === 'session_meta' && !sessionMeta) sessionMeta = d.payload;
    if (d.type === 'turn_context' && d.payload?.model) modelSoFar = d.payload.model;
    if (d.type !== 'token_usage_record') continue;
    const timestamp = new Date(d.timestamp);
    if (timestamp < dayStart || timestamp >= dayEnd) continue;
    if (modelSoFar) modelSeen.add(modelSoFar);
    // `usage` is this record's OWN real per-call token count. `turn_token_usage` is NOT
    // a per-turn delta — it accumulates WITHIN a compaction window and resets on
    // compaction, so summing it across records inflates totals by orders of magnitude.
    const t = d.payload?.usage || {};
    sums.input += t.input_tokens || 0;
    sums.cached += t.cached_input_tokens || 0;
    sums.cacheWrite += t.cache_write_input_tokens || 0;
    sums.output += t.output_tokens || 0;
    sums.reasoning += t.reasoning_output_tokens || 0;
    sums.total += t.total_tokens || 0;
    callCount += 1;
    if (!firstTs || d.timestamp < firstTs) firstTs = d.timestamp;
    if (!lastTs || d.timestamp > lastTs) lastTs = d.timestamp;
  }

  return {
    file: path.basename(file),
    cwd: sessionMeta?.cwd || null,
    models: [...modelSeen],
    firstTs, lastTs, callCount,
    input: sums.input - sums.cached,   // fresh only, matching codex-cost.mjs's convention
    cached: sums.cached,
    cacheWrite: sums.cacheWrite,
    output: sums.output,
    reasoning: sums.reasoning,
    total: sums.total,
  };
}

const rows = files.map(summarizeSession).filter((r) => r.callCount > 0);

const fmt = (n) => n.toLocaleString('en-US');

console.log(`Codex sessions — ${dateLabel}`);
console.log(`${rows.length} session(s) with recorded usage (${files.length} rollout files scanned)\n`);

if (!rows.length) process.exit(0);

// ---- per-session table -------------------------------------------------------
const timeOnly = (iso) => {
  if (!iso) return '?';
  const date = new Date(iso), pad = value => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};
const localDateLabel = (iso) => {
  const date = new Date(iso), pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
for (const r of rows) {
  const dur = r.firstTs && r.lastTs
    ? Math.max(0, Math.round((new Date(r.lastTs) - new Date(r.firstTs)) / 60000))
    : null;
  console.log(`  ${timeOnly(r.firstTs)}–${timeOnly(r.lastTs)}  (${dur != null ? dur + 'm' : '?'})  ${r.models.join(',') || '?'}`);
  if (r.cwd) console.log(`    cwd:   ${r.cwd}`);
  console.log(`    calls: ${r.callCount}   fresh: ${fmt(r.input)}   cached: ${fmt(r.cached)}   out: ${fmt(r.output)}   non-cached+out: ${fmt(r.input + r.output)}   processed: ${fmt(r.total)}`);
  console.log(`    file:  ${r.file}`);
  console.log();
}

// ---- grand total --------------------------------------------------------------
const grand = rows.reduce((a, r) => ({
  input: a.input + r.input, cached: a.cached + r.cached, cacheWrite: a.cacheWrite + r.cacheWrite,
  output: a.output + r.output, reasoning: a.reasoning + r.reasoning, total: a.total + r.total,
  calls: a.calls + r.callCount,
}), { input: 0, cached: 0, cacheWrite: 0, output: 0, reasoning: 0, total: 0, calls: 0 });

console.log(`  ---------------------------------------------------------------`);
console.log(`  TOTAL   sessions: ${rows.length}   model calls: ${grand.calls}`);
console.log(`  fresh input:  ${fmt(grand.input)}`);
console.log(`  cached input: ${fmt(grand.cached)}`);
console.log(`  output:       ${fmt(grand.output)}  (reasoning: ${fmt(grand.reasoning)})`);
console.log(`  non-cached + output:    ${fmt(grand.input + grand.output)}`);
console.log(`  total processed tokens: ${fmt(grand.total)}  (includes cached input)`);

// ---- optional: group by label from codex-cost.mjs's log --------------------
if (has('--by-label')) {
  const logPath = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'codex-cost.log.jsonl');
  if (!fs.existsSync(logPath)) {
    console.log(`\n  --by-label: no log at ${logPath} (run codex-cost.mjs with a label first)`);
  } else {
    const logLines = fs.readFileSync(logPath, 'utf8').split('\n').filter((l) => l.trim());
    const today = logLines
      .map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .filter((r) => r && r.at && localDateLabel(r.at) === dateLabel);
    console.log(`\n  labeled entries logged today (${today.length}):`);
    for (const r of today) {
      console.log(`    ${r.at.slice(11, 19)}  "${r.label || '(no label)'}"  ${fmt(r.nonCached ?? ((r.input || 0) + (r.output || 0)))} non-cached+output / ${fmt(r.total)} processed`);
    }
  }
}
