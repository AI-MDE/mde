// agent-runner.mjs — the shared "spawn an AI agent, watch it work, read one
// verdict" machinery. Extracted from run-loop.mjs so both the goal loop and
// evaluate.mjs drive agents the same way instead of two drifting copies.
//
// What lives here is executor-level, not workflow: resolve the CLI, build the
// invocation, spawn it, stream its stream-json live as `agent │` lines, detect a
// usage limit, and parse the trailing `VERDICT:` line. The WORKFLOW (which phase
// runs when, what prompt it gets, what a verdict means) stays with each caller.

import { spawn, execFileSync } from 'node:child_process';

// ---- colour ----------------------------------------------------------------
// A caller passes its own palette in; default to plain so this module never
// assumes a TTY. `dim` prefixes agent output, keeping it visibly separate from
// the caller's own decision lines.
export const plainColors = { dim: '', reset: '' };

// ---- usage-limit detection -------------------------------------------------
// Usage/rate limits have no dedicated exit code; matched from the agent's output
// so a caller can pause cleanly rather than treat throttling as a real failure.
export const LIMIT_RE =
  /usage limit reached|(?:you'?ve )?hit your (?:usage )?limit|\b429\b.*\b(?:rate|quota|limit)|too many requests|quota (?:exceeded|exhausted)/i;

// ---- binary resolution -----------------------------------------------------
export function resolveBinary(name) {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  try {
    const raw = execFileSync(finder, [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (process.platform === 'win32') {
      return lines.find((l) => l.toLowerCase().endsWith('.exe'))
        || lines.find((l) => l.toLowerCase().endsWith('.cmd')) || lines[0] || null;
    }
    return lines[0] || null;
  } catch { return null; }
}

// ---- invocation ------------------------------------------------------------
// The prompt goes on STDIN, never as an argv arg — it begins with "-----" which
// the agent's flag parser would read as an unknown option. stream-json + verbose
// emits tool calls and text deltas as they happen, so the user watches live.
//
// `opts` (claude only) drives Agent-0 baseline forking, so the common context
// (method/boot/rules/goal) is loaded ONCE and each phase branches from it instead
// of cold-reloading:
//   - sessionId: create THIS call as a resumable session with a fixed id (Agent 0).
//   - resumeId : resume that session and `--fork-session` — inherit its context but
//                write to a NEW session id, so a phase never pollutes the baseline.
export function buildInvocation(agent, bin, prompt, opts = {}) {
  if (agent === 'claude') {
    const args = ['--dangerously-skip-permissions', '--print',
      '--output-format', 'stream-json', '--verbose', '--include-partial-messages'];
    if (opts.model) args.push('--model', opts.model);   // user's model choice (alias or full id)
    // Fork a phase off the warm baseline: inherit Agent 0's context, new session id.
    if (opts.resumeId) args.push('--resume', opts.resumeId, '--fork-session');
    // Establish the baseline itself as a resumable session at a known id.
    else if (opts.sessionId) args.push('--session-id', opts.sessionId);
    return { bin, args, stdin: prompt };
  }
  // codex: `exec -` reads the prompt from stdin. --model passes through when given.
  const cargs = ['exec', '--dangerously-bypass-approvals-and-sandbox'];
  if (opts.model) cargs.push('--model', opts.model);
  cargs.push('-');
  return { bin, args: cargs, stdin: prompt };
}

// ---- live rendering --------------------------------------------------------
// Turn the agent's stream-json into human lines, each tagged so it is visibly the
// AGENT talking, not the caller. claude emits one JSON event per line; we surface
// text and tool names, drop the envelope. A stateful buffer keeps partial lines
// (split across chunks) from producing half-prefixed output.
// Surface the most informative argument of a tool call so the reader sees WHAT the
// agent is doing, not just that it called "Read". claude's tool_use block carries
// an `input` object; pick the field that names the subject (file, command, pattern).
function toolArg(input) {
  if (!input || typeof input !== 'object') return '';
  const v = input.file_path || input.path || input.notebook_path
    || input.command || input.pattern || input.url || input.query || input.prompt;
  if (!v || typeof v !== 'string') return '';
  const one = v.replace(/\s+/g, ' ').trim();
  return one ? ` ${one.length > 100 ? one.slice(0, 100) + '…' : one}` : '';
}

export function makeStreamRenderer(C = plainColors, prefix = 'agent', onUsage = null, onTurn = null, onModel = null) {
  let buf = '';
  let turn = 0;
  const seenTurns = new Map();   // message id -> turn number (see de-dup below)
  let seenModel = null;
  const tag = (text) => text.split('\n').map((l) => `${C.dim}  ${prefix} │${C.reset} ${l}`).join('\n');
  const emit = (text) => { if (text) process.stdout.write(tag(text) + '\n'); };
  return (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
      const s = line.trim();
      if (!s) continue;
      if (s[0] !== '{') { emit(line); continue; }
      try {
        const ev = JSON.parse(s);
        const content = ev.message?.content;
        if (Array.isArray(content)) {
          for (const b of content) {
            if (b.type === 'text' && b.text) emit(b.text.trim());
            else if (b.type === 'tool_use') emit(`· ${b.name || 'tool'}${toolArg(b.input)}`);
          }
          // PER-TURN usage — the diagnosis the result event cannot give.
          //
          // The terminal `result` reports one total for the whole call. That confirms a phase
          // was expensive without saying WHY, and the two candidate causes imply opposite
          // fixes: many turns over a moderate context (cost grows with turns², so shorten the
          // session) versus few turns over a huge context (so trim what is loaded). One
          // aggregate number cannot separate them.
          //
          // Each assistant message carries its own usage, so the SERIES does separate them:
          // cacheRead climbing steadily with turn number while fresh input stays small is
          // turns²; cacheRead large and flat from the second turn is loading.
          // De-duplicate: a turn surfaces more than once in the stream (the message opens with
          // its usage, and the completed message repeats it). Counting both doubles the turn
          // count and flattens the growth curve — which would push a genuinely length-driven
          // run toward a LOAD verdict. Key on the message id and keep the LAST usage seen for
          // it, since the final figures are the settled ones.
          // Skip all-zero turns: a usage-limit or error message emits a turn envelope with no
          // real usage. Counted, they append flat zeros to the tail of the series, which drags
          // the first→last growth ratio down and flips a climbing (LENGTH-driven) run to a
          // LOAD verdict — the diagnosis inverted by its own error rows.
          // The model that ACTUALLY served the turn. Worth taking from the stream rather than
          // from the --model flag: without the flag the CLI uses its configured default, so a
          // ledger that records only what was requested cannot say what ran. costUsd is not
          // comparable across runs whose model differed, which is precisely what the ledger
          // exists to compare.
          if (ev.message?.model && !seenModel) { seenModel = ev.message.model; onModel?.(seenModel); }
          const mid = ev.message?.id;
          const mu = ev.message?.usage;
          const empty = mu && !mu.input_tokens && !mu.output_tokens
            && !mu.cache_read_input_tokens && !mu.cache_creation_input_tokens;
          if (mu && mid && !empty) {
            const u = {
              input: ev.message.usage.input_tokens ?? null,
              output: ev.message.usage.output_tokens ?? null,
              cacheRead: ev.message.usage.cache_read_input_tokens ?? null,
              cacheWrite: ev.message.usage.cache_creation_input_tokens ?? null,
            };
            if (seenTurns.has(mid)) onTurn?.({ turn: seenTurns.get(mid), ...u, revised: true });
            else { turn++; seenTurns.set(mid, turn); onTurn?.({ turn, ...u }); }
          }
        } else if (ev.type === 'result') {
          if (typeof ev.result === 'string') emit(ev.result.trim());
          // USAGE. The result event carries the only authoritative token counts in the
          // stream — everything else is inference. Capture them rather than discarding
          // the envelope: comparing a ceremony run against an execute run is otherwise
          // done with numbers read off a terminal, which mix fresh input with cache
          // reads and are not comparable between agents or runs.
          // An ABORTED call (usage limit, interrupt) emits a terminal result whose usage is all
          // zeros while `total_cost_usd` still carries the real spend. Taking it at face value
          // reported "in 0 · out 0 · cacheRead 0" for a run that cost $1.84 — the totals wiped,
          // the cost intact, which reads as a free run rather than a truncated one. Keep the
          // cost, and let the caller reconstruct the token counts from the per-turn series
          // (`tokensFromTurns`) when the terminal figures are empty.
          const u = ev.usage || {};
          const allZero = !u.input_tokens && !u.output_tokens
            && !u.cache_read_input_tokens && !u.cache_creation_input_tokens;
          if (ev.usage || ev.total_cost_usd != null) onUsage?.({
            input: allZero ? null : (u.input_tokens ?? null),
            output: allZero ? null : (u.output_tokens ?? null),
            cacheRead: allZero ? null : (u.cache_read_input_tokens ?? null),
            cacheWrite: allZero ? null : (u.cache_creation_input_tokens ?? null),
            costUsd: ev.total_cost_usd ?? null,
            durationMs: ev.duration_ms ?? null,
            truncated: allZero || undefined,
          });
        }
      } catch { emit(line); }
    }
  };
}

// ---- spawn + stream --------------------------------------------------------
// Spawn the agent and STREAM its output live, so the user watches it work — tool
// calls, file edits, text — rather than staring at a silent hang. Returns the
// captured text (for verdict parsing) once the child exits.
export function streamAgent(inv, { cwd, env, C = plainColors, prefix = 'agent' } = {}) {
  return new Promise((resolve) => {
    const proc = spawn(inv.bin, inv.args, {
      cwd, env,
      shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(inv.bin),
      stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    });
    let out = '';
    // claude's stream-json tags every event with the session id (the forked id when
    // launched with --fork-session). Capture the first one so a caller can RESUME
    // this exact session for a later phase (session-per-plan continuity).
    let sessionId = null;
    const captureSession = (t) => {
      if (sessionId) return;
      const m = t.match(/"session_id"\s*:\s*"([0-9a-f-]{36})"/i);
      if (m) sessionId = m[1];
    };
    // Usage lands here as the result event streams past; resolved to the caller so a
    // runner can total it per step instead of reading numbers off a terminal.
    let usage = null;
    // The per-turn series: what distinguishes a long conversation from a heavy load.
    // Keyed by turn number so a revised row REPLACES its earlier one rather than adding a
    // duplicate — the series must be one entry per turn for the growth curve to mean anything.
    const turnMap = new Map();
    // What the CLI actually served — not what was requested. Without --model the default is
    // used, and a cost figure is not comparable across runs whose model differed.
    let servedModel = null;
    const render = makeStreamRenderer(C, prefix, (u) => { usage = u; }, (t) => { turnMap.set(t.turn, t); }, (m) => { servedModel = m; });
    if (inv.stdin) proc.stdin.end(inv.stdin); else proc.stdin.end();
    proc.stdout.on('data', (c) => { const t = c.toString(); out += t; captureSession(t); render(t); });
    // stderr is NOT necessarily an error stream: codex writes its whole transcript
    // (the `exec …` / `succeeded in …` lines, reasoning) to stderr, while claude uses
    // it only for real diagnostics. Route it through the SAME renderer so codex output
    // reads as normal agent activity, not a wall of false ⚠ warnings.
    proc.stderr.on('data', (c) => { const t = c.toString(); out += t; captureSession(t); render(t); });
    proc.on('error', (e) => { console.error(`  spawn failed: ${e.message}`); resolve({ out, code: -1, sessionId, usage, turns: [...turnMap.values()], model: servedModel }); });
    proc.on('close', (code) => { process.stdout.write('\n'); resolve({ out, code, sessionId, usage, turns: [...turnMap.values()], model: servedModel }); });
  });
}

// ---- verdict parsing -------------------------------------------------------
// The agent ends its reply with exactly one `VERDICT: <token>` line. An
// unknown/absent verdict returns null so the caller can apply its own safe
// default — a malformed reply must never silently pass a gate.
export function parseVerdict(out, known) {
  // Match VERDICT anywhere, not just at a strict line start/end: the stream can
  // duplicate the final message (partial-message deltas + a final result block) and
  // wrap or pad the line, so `^…$` anchoring misses a verdict that is plainly there.
  // Take the LAST match — that is the agent's final answer if it restated it.
  const all = [...out.matchAll(/VERDICT:\s*([a-z][a-z-]*)/gi)];
  const v = all.length ? all[all.length - 1][1].toLowerCase() : null;
  return known.includes(v) ? v : null;
}

// The env an agent should inherit — the parent's, minus the markers that would
// make a nested `claude` think it is running inside Claude Code.
export function agentEnv() {
  const env = { ...process.env };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  return env;
}
