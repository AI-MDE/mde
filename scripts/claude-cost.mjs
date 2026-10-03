#!/usr/bin/env node
// claude-cost.mjs — standalone: show Claude Code CLI token usage between two points,
// read straight from its own transcript files (~/.claude/projects/<encoded-cwd>/*.jsonl).
// Sibling to codex-cost.mjs (same interface, same job, different tool's log format).
//
// Why this exists: same problem as Codex — "what did that stretch of work cost, in
// tokens" between two tasks, from a source you don't have to remember to invoke.
// Unlike Codex, Claude Code's own transcript already carries a clean, unambiguous
// per-call usage object straight from the Messages API response (input_tokens,
// cache_creation_input_tokens, cache_read_input_tokens, output_tokens) — no
// cumulative-vs-delta trap to get backwards (Codex's token_usage_record has one;
// see codex-cost.mjs's history). Claude Code may write the same assistant
// message more than once (for example text and tool_use rows with the same
// message.id and identical usage), so count each distinct message.id once.
//
// Tokens and turns only — no dollar figure, same reasoning as codex-cost.mjs: a
// per-model $/1M-token guess was tried there against real billing and was 3-6x off,
// so this tool doesn't repeat that mistake. Get dollars from the actual billing page.
//
// Usage:
//   node claude-cost.mjs                                   latest session in THIS project
//   node claude-cost.mjs --project <path-or-encoded-name>   a different project's sessions
//   node claude-cost.mjs "plan 01 eval"                      labeled: appends one log line too
//   node claude-cost.mjs --session <id-or-path>             a specific session (by uuid or path)
//   node claude-cost.mjs --since "2026-09-07T05:15:00Z"      only records at/after this
//   node claude-cost.mjs --until "2026-09-07T05:20:00Z"      only records at/before this
//   node claude-cost.mjs --list                              list this project's sessions
//   node claude-cost.mjs --log <file>                        override the log path
//   node claude-cost.mjs --no-log                            print only, skip the log line
//   node claude-cost.mjs --by-task                            break totals down per task —
//                                                              each `user` message with real
//                                                              text starts a new bucket
//
// "This project" = the cwd this script itself is run from, mapped to Claude Code's
// encoding (drive letter + path, "\" and "/" and ":" replaced by "-", lowercased).
//
// Exit: 0 ok · 2 bad args · 3 no session found.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const getOpt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const has = (n) => args.includes(n);

function usageAndExit(code) {
  console.error(`usage: node claude-cost.mjs ["<label>"] [--project <path-or-name>] [--session <id-or-path>]
                    [--since <ISO>] [--until <ISO>] [--list] [--log <file>] [--no-log] [--by-task]`);
  process.exit(code);
}
if (has('--help') || has('-h')) usageAndExit(0);

// Positional label: the one arg that isn't a flag and isn't a flag's value.
const VALUE_OPTS = ['--project', '--session', '--since', '--until', '--log'];
const label = args.find((a, i) => !a.startsWith('--') && !VALUE_OPTS.includes(args[i - 1])) || null;

// ---- resolve which project folder to read -----------------------------------
// Claude Code encodes a project's absolute path into its folder name: drive-letter-
// and-path, with \, /, and : all replaced by "-", lowercased. Given a raw path, derive
// the same encoding; given something that already looks encoded (or a bare project
// dir name), use it as-is.
function encodeProjectPath(p) {
  return p.replace(/^([A-Za-z]):/, '$1-').replace(/[\\/]/g, '-').toLowerCase();
}

const projectsRoot = path.join(os.homedir(), '.claude', 'projects');
if (!fs.existsSync(projectsRoot)) {
  console.error(`no Claude Code projects directory found at ${projectsRoot}`);
  process.exit(3);
}

const projectArg = getOpt('--project');
let projectDir;
if (projectArg) {
  const direct = path.join(projectsRoot, projectArg);
  if (fs.existsSync(direct)) {
    projectDir = direct;
  } else {
    const encoded = path.join(projectsRoot, encodeProjectPath(path.resolve(projectArg)));
    if (fs.existsSync(encoded)) projectDir = encoded;
  }
  if (!projectDir) { console.error(`no project folder matching "${projectArg}" under ${projectsRoot}`); process.exit(3); }
} else {
  // Default: the cwd this script is invoked from (case-insensitive folder match, since
  // Claude Code lowercases the encoding but Windows paths can carry mixed case).
  const encoded = encodeProjectPath(process.cwd());
  const entries = fs.readdirSync(projectsRoot, { withFileTypes: true }).filter((e) => e.isDirectory());
  const match = entries.find((e) => e.name.toLowerCase() === encoded);
  if (!match) {
    console.error(`no Claude Code project folder found for cwd ${process.cwd()} (looked for ${encoded} under ${projectsRoot}). Pass --project to name one explicitly, or --list to browse.`);
    process.exit(3);
  }
  projectDir = path.join(projectsRoot, match.name);
}

const files = fs.readdirSync(projectDir, { withFileTypes: true })
  .filter((e) => e.isFile() && e.name.endsWith('.jsonl'))
  .map((e) => path.join(projectDir, e.name))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);   // newest first

if (!files.length) { console.error(`no .jsonl session files under ${projectDir}`); process.exit(3); }

if (has('--list')) {
  console.log(`${path.basename(projectDir)}: ${files.length} session(s), newest first:\n`);
  for (const f of files.slice(0, 25)) {
    const mtime = fs.statSync(f).mtimeMs;
    console.log(`  ${new Date(mtime).toISOString()}  ${path.basename(f)}`);
  }
  process.exit(0);
}

// ---- pick the target session -------------------------------------------------
const sessionArg = getOpt('--session');
let target;
if (sessionArg) {
  if (fs.existsSync(sessionArg)) {
    target = sessionArg;
  } else {
    target = files.find((f) => f.includes(sessionArg));
    if (!target) { console.error(`no session matching "${sessionArg}" under ${projectDir}`); process.exit(3); }
  }
} else {
  target = files[0];   // newest
}

// ---- parse the window ----------------------------------------------------------
const since = getOpt('--since') ? new Date(getOpt('--since')) : null;
const until = getOpt('--until') ? new Date(getOpt('--until')) : null;
if (since && isNaN(since)) { console.error(`bad --since timestamp: ${getOpt('--since')}`); process.exit(2); }
if (until && isNaN(until)) { console.error(`bad --until timestamp: ${getOpt('--until')}`); process.exit(2); }

// ---- read the session, collect assistant-message usage in the window -----------
const text = fs.readFileSync(target, 'utf8');
const lines = text.split('\n').filter((l) => l.trim());

const turns = [];   // { timestamp, model, usage: {this message's own real usage} }
const seenAssistantMessageIds = new Set();
let duplicateAssistantUsageRecords = 0;
const taskStarts = [];   // { timestamp, prompt } — each real `user` text message
let modelAtClose = null;

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.filter((c) => c && c.type === 'text').map((c) => c.text || '').join('');
  }
  return '';
}

for (const line of lines) {
  let d;
  try { d = JSON.parse(line); } catch { continue; }
  const ts = d.timestamp ? new Date(d.timestamp) : null;

  if (d.type === 'user') {
    // Skip synthetic user turns (task-notification wrappers, tool results) — only a
    // real typed prompt should start a new task bucket.
    const t = textOf(d.message?.content).trim();
    if (t && !t.startsWith('<task-notification>') && !t.startsWith('<local-command')) {
      taskStarts.push({ timestamp: d.timestamp, prompt: t });
    }
    continue;
  }

  if (d.type !== 'assistant') continue;
  const usage = d.message?.usage;
  if (!usage) continue;
  if (ts && since && ts < since) continue;
  if (ts && until && ts > until) continue;
  const messageId = d.message?.id || d.uuid;
  if (seenAssistantMessageIds.has(messageId)) {
    duplicateAssistantUsageRecords++;
    continue;
  }
  seenAssistantMessageIds.add(messageId);
  const model = d.message?.model || null;
  if (model && (!until || !ts || ts <= until)) modelAtClose = model;
  turns.push({ timestamp: d.timestamp, model, usage, messageId });
}

if (!turns.length) {
  console.log(`session: ${path.basename(target)}`);
  if (label) console.log(`label:   ${label}`);
  console.log('\nno assistant usage records in the requested window.');
  process.exit(0);
}

const sum = (key) => turns.reduce((a, t) => a + (t.usage?.[key] || 0), 0);
const totals = {
  input: sum('input_tokens'),
  cacheCreate: sum('cache_creation_input_tokens'),
  cacheRead: sum('cache_read_input_tokens'),
  output: sum('output_tokens'),
  total: turns.reduce((a, t) => {
    const u = t.usage || {};
    return a + (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0)
      + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);
  }, 0),
};

const fmt = (n) => n.toLocaleString('en-US');

// ---- print ----------------------------------------------------------------
const windowStart = since ? since.toISOString() : turns[0].timestamp;
const windowEnd = until ? until.toISOString() : turns[turns.length - 1].timestamp;

console.log(`project:  ${path.basename(projectDir)}`);
console.log(`session:  ${path.basename(target)}`);
if (label) console.log(`label:    ${label}`);
console.log(`model:    ${modelAtClose || '?'}`);
console.log(`window:   ${windowStart}  ->  ${windowEnd}`);
console.log(`turns:    ${turns.length}\n`);
if (duplicateAssistantUsageRecords) {
  console.log(`  skipped duplicate assistant usage records: ${fmt(duplicateAssistantUsageRecords)}\n`);
}
console.log(`  input tokens (fresh)       ${fmt(totals.input)}`);
console.log(`  cache creation tokens      ${fmt(totals.cacheCreate)}`);
console.log(`  cache read tokens          ${fmt(totals.cacheRead)}`);
console.log(`  output tokens              ${fmt(totals.output)}`);
console.log(`  ----------------------------------------`);
console.log(`  total tokens               ${fmt(totals.total)}`);

// ---- per-model breakdown (a session can switch models mid-way) -------------
const modelsSeen = [...new Set(turns.map((t) => t.model).filter(Boolean))];
if (modelsSeen.length > 1) {
  console.log(`\n  by model:`);
  for (const m of modelsSeen) {
    const mTurns = turns.filter((t) => t.model === m);
    const mTotal = mTurns.reduce((a, t) => {
      const u = t.usage || {};
      return a + (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0)
        + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);
    }, 0);
    console.log(`    ${m.padEnd(20)} ${mTurns.length} turn(s)   ${fmt(mTotal)} tokens`);
  }
}

// ---- --by-task: bucket the same turns by which task (user prompt) they fell under ----
if (has('--by-task')) {
  const inWindow = taskStarts.filter((t) => {
    const ts = new Date(t.timestamp);
    return (!since || ts >= since) && (!until || ts <= until);
  });
  console.log(`\n  by task (${inWindow.length} task(s) in this window):\n`);
  if (!inWindow.length) {
    console.log('  no user-prompt boundaries found in this window.');
  } else {
    for (let i = 0; i < inWindow.length; i++) {
      const start = inWindow[i].timestamp;
      const end = i + 1 < inWindow.length ? inWindow[i + 1].timestamp : '9999';
      const bucket = turns.filter((t) => t.timestamp >= start && t.timestamp < end);
      const bTotal = bucket.reduce((a, t) => {
        const u = t.usage || {};
        return a + (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0)
          + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);
      }, 0);
      const bOutput = bucket.reduce((a, t) => a + (t.usage?.output_tokens || 0), 0);
      const promptShort = inWindow[i].prompt.replace(/\s+/g, ' ').slice(0, 70);
      console.log(`  [${i + 1}] "${promptShort}${inWindow[i].prompt.length > 70 ? '…' : ''}"`);
      console.log(`      turns: ${bucket.length}   output: ${fmt(bOutput)}   total: ${fmt(bTotal)}`);
    }
  }
}

// ---- log: one JSONL line per invocation ------------------------------------
if (!has('--no-log')) {
  const logPath = getOpt('--log')
    ? path.resolve(getOpt('--log'))
    : path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'claude-cost.log.jsonl');
  const row = {
    at: new Date().toISOString(),
    label,
    project: path.basename(projectDir),
    session: path.basename(target),
    model: modelAtClose,
    windowStart,
    windowEnd,
    turns: turns.length,
    duplicateAssistantUsageRecords,
    input: totals.input,
    cacheCreate: totals.cacheCreate,
    cacheRead: totals.cacheRead,
    output: totals.output,
    total: totals.total,
  };
  try {
    fs.appendFileSync(logPath, JSON.stringify(row) + '\n', 'utf8');
    console.log(`\n  logged -> ${logPath}`);
  } catch (e) {
    console.error(`\n  (could not write log at ${logPath}: ${e.message})`);
  }
}
