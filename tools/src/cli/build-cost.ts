// `mde cost`: what building an application cost, from the coding agent's own transcripts
// (specs/design/tools/build-cost.md). Claude Code keeps each session of a folder in
// ~/.claude/projects/<the folder, encoded>/: <session>.jsonl and <session>/subagents/*.jsonl.
// Every file is read, the main sessions and their subagents alike; each model call is counted once
// by its message id (a streamed message is written several times); the tokens are priced once, at
// the stated rates. The result is written to the project's evidence (evidence/cost/), so the figure
// survives the agent's own clean-up of old transcripts.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Dollars per million tokens. The rates the earlier comparisons used (work/current/fable-evaluation.md). */
export class CostRates {
  static readonly standard = new CostRates({ input: 5, output: 25, cacheRead: 0.5, cacheWrite5m: 6.25, cacheWrite1h: 10 });

  readonly perMillion: { input: number; output: number; cacheRead: number; cacheWrite5m: number; cacheWrite1h: number };

  constructor(perMillion: { input: number; output: number; cacheRead: number; cacheWrite5m: number; cacheWrite1h: number }) {
    this.perMillion = perMillion;
  }

  price(tokens: TokenCounts): number {
    const r = this.perMillion;
    return (tokens.input * r.input + tokens.output * r.output + tokens.cacheRead * r.cacheRead
      + tokens.cacheWrite5m * r.cacheWrite5m + tokens.cacheWrite1h * r.cacheWrite1h) / 1e6;
  }
}

/** Tokens by kind. */
export class TokenCounts {
  input = 0; output = 0; cacheRead = 0; cacheWrite5m = 0; cacheWrite1h = 0;

  static fromUsage(usage: any): TokenCounts {
    const t = new TokenCounts();
    t.input = usage?.input_tokens || 0;
    t.output = usage?.output_tokens || 0;
    t.cacheRead = usage?.cache_read_input_tokens || 0;
    const split = usage?.cache_creation;
    if (split && (split.ephemeral_5m_input_tokens != null || split.ephemeral_1h_input_tokens != null)) {
      t.cacheWrite5m = split.ephemeral_5m_input_tokens || 0;
      t.cacheWrite1h = split.ephemeral_1h_input_tokens || 0;
    } else {
      t.cacheWrite5m = usage?.cache_creation_input_tokens || 0;
    }
    return t;
  }

  add(other: TokenCounts): this {
    this.input += other.input; this.output += other.output; this.cacheRead += other.cacheRead;
    this.cacheWrite5m += other.cacheWrite5m; this.cacheWrite1h += other.cacheWrite1h;
    return this;
  }

  get total(): number { return this.input + this.output + this.cacheRead + this.cacheWrite5m + this.cacheWrite1h; }
}

/** One transcript file: its model calls (each once), the person's prompts, and its time span. */
export class Transcript {
  readonly calls = new Map<string, { tokens: TokenCounts; model: string }>();
  prompts = 0;
  first: string | null = null;
  last: string | null = null;

  readonly file: string;
  readonly kind: "session" | "subagent";
  readonly label: string;

  constructor(file: string, kind: "session" | "subagent", label: string) {
    this.file = file; this.kind = kind; this.label = label;
  }

  static read(file: string, kind: "session" | "subagent", label: string): Transcript {
    const t = new Transcript(file, kind, label);
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      let entry: any;
      try { entry = JSON.parse(line); } catch { continue; }
      t.take(entry);
    }
    return t;
  }

  private take(entry: any): void {
    if (entry.timestamp) {
      if (!this.first || entry.timestamp < this.first) this.first = entry.timestamp;
      if (!this.last || entry.timestamp > this.last) this.last = entry.timestamp;
    }
    if (entry.type === "assistant" && entry.message?.usage) {
      const id = entry.message.id || entry.requestId || entry.uuid;
      const tokens = TokenCounts.fromUsage(entry.message.usage);
      const seen = this.calls.get(id);
      // A streamed message is written once per content block; the last has the final output count.
      if (!seen || tokens.output >= seen.tokens.output) this.calls.set(id, { tokens, model: entry.message.model || "unknown" });
    }
    if (this.kind === "session" && Transcript.isPersonsPrompt(entry)) this.prompts++;
  }

  // A prompt the person typed: a user entry that is not a tool's result, not the harness's own
  // (meta, compaction summary, system reminder) and not an interruption notice.
  private static isPersonsPrompt(entry: any): boolean {
    if (entry.type !== "user" || entry.isMeta || entry.isCompactSummary || entry.toolUseResult) return false;
    const content = entry.message?.content;
    const text = typeof content === "string" ? content
      : Array.isArray(content) ? content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("") : "";
    if (Array.isArray(content) && content.some((c: any) => c.type === "tool_result")) return false;
    const own = text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").trim();
    // Not typed by the person: an interruption notice, a background task's notice, a slash command's echo or output.
    return own.length > 0 && !/^(\[Request interrupted|<task-notification>|<command-|<local-command-)/.test(own);
  }

  tokens(): TokenCounts {
    const sum = new TokenCounts();
    for (const call of this.calls.values()) sum.add(call.tokens);
    return sum;
  }

  models(): string[] { return [...new Set([...this.calls.values()].map((c) => c.model))].filter((m) => m !== "<synthetic>").sort(); }
}

/** A build's cost: every transcript of the project's folder, summed and priced. */
export class BuildCost {
  readonly project: string;
  readonly folder: string | null;
  readonly transcripts: Transcript[];
  readonly rates: CostRates;

  constructor(project: string, folder: string | null, transcripts: Transcript[], rates: CostRates) {
    this.project = project; this.folder = folder; this.transcripts = transcripts; this.rates = rates;
  }

  /** The transcripts of the project's folder; `transcriptsDir` names the agent's folder for it instead. */
  static of(project: string, options: { transcriptsDir?: string | null; rates?: CostRates } = {}): BuildCost {
    const rates = options.rates || CostRates.standard;
    const folder = options.transcriptsDir ? path.resolve(options.transcriptsDir) : BuildCost.claudeFolderFor(project);
    if (!folder || !fs.existsSync(folder)) return new BuildCost(project, folder, [], rates);
    const transcripts: Transcript[] = [];
    for (const name of fs.readdirSync(folder).filter((n) => n.endsWith(".jsonl")).sort()) {
      const session = name.slice(0, -".jsonl".length);
      transcripts.push(Transcript.read(path.join(folder, name), "session", session));
      const subagents = path.join(folder, session, "subagents");
      if (!fs.existsSync(subagents)) continue;
      for (const sub of fs.readdirSync(subagents).filter((n) => n.endsWith(".jsonl")).sort()) {
        transcripts.push(Transcript.read(path.join(subagents, sub), "subagent", BuildCost.subagentLabel(path.join(subagents, sub))));
      }
    }
    return new BuildCost(project, folder, transcripts, rates);
  }

  /** Claude Code's folder for a project: its path with every character but letters, digits and "-" made "-", the drive letter in either case. */
  static claudeFolderFor(project: string): string | null {
    const root = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude"), "projects");
    if (!fs.existsSync(root)) return null;
    const encoded = path.resolve(project).replace(/[^A-Za-z0-9-]/g, "-").toLowerCase();
    const match = fs.readdirSync(root).find((name) => name.toLowerCase() === encoded);
    return match ? path.join(root, match) : null;
  }

  private static subagentLabel(file: string): string {
    try {
      const meta = JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, ".meta.json"), "utf8"));
      return meta.description || meta.agentType || path.basename(file, ".jsonl");
    } catch { return path.basename(file, ".jsonl"); }
  }

  tokens(of: Transcript[] = this.transcripts): TokenCounts {
    const sum = new TokenCounts();
    for (const t of of) sum.add(t.tokens());
    return sum;
  }

  cost(of: Transcript[] = this.transcripts): number { return this.rates.price(this.tokens(of)); }
  calls(of: Transcript[] = this.transcripts): number { return of.reduce((n, t) => n + t.calls.size, 0); }
  get sessions(): Transcript[] { return this.transcripts.filter((t) => t.kind === "session"); }
  get subagents(): Transcript[] { return this.transcripts.filter((t) => t.kind === "subagent"); }
  get prompts(): number { return this.sessions.reduce((n, t) => n + t.prompts, 0); }
  get models(): string[] { return [...new Set(this.transcripts.flatMap((t) => t.models()))].sort(); }

  /** The span from the first entry to the last, and the time actually worked (gaps over 15 minutes left out). */
  time(): { span: number; worked: number } {
    const stamps = this.transcripts.flatMap((t) => [t.first, t.last]).filter(Boolean).map((s) => Date.parse(s as string)).sort((a, b) => a - b);
    if (!stamps.length) return { span: 0, worked: 0 };
    const all = this.transcripts.flatMap((t) => BuildCost.stampsOf(t.file)).sort((a, b) => a - b);
    let worked = 0;
    for (let i = 1; i < all.length; i++) worked += Math.min(all[i] - all[i - 1], 15 * 60_000);
    return { span: stamps[stamps.length - 1] - stamps[0], worked };
  }

  private static stampsOf(file: string): number[] {
    const out: number[] = [];
    for (const m of fs.readFileSync(file, "utf8").matchAll(/"timestamp":"([^"]+)"/g)) { const t = Date.parse(m[1]); if (!Number.isNaN(t)) out.push(t); }
    return out;
  }

  toJSON() {
    const r = (t: Transcript) => ({ kind: t.kind, label: t.label, file: path.basename(t.file), calls: t.calls.size, prompts: t.prompts, models: t.models(), tokens: { ...t.tokens() }, cost: round(this.rates.price(t.tokens())), first: t.first, last: t.last });
    const time = this.time();
    return {
      project: this.project, transcripts: this.folder, rates: this.rates.perMillion,
      total: { cost: round(this.cost()), calls: this.calls(), prompts: this.prompts, models: this.models, tokens: { ...this.tokens() }, spanMinutes: Math.round(time.span / 60_000), workedMinutes: Math.round(time.worked / 60_000) },
      sessions: { cost: round(this.cost(this.sessions)), calls: this.calls(this.sessions) },
      subagents: { cost: round(this.cost(this.subagents)), calls: this.calls(this.subagents), count: this.subagents.length },
      byTranscript: this.transcripts.map(r),
    };
  }

  markdown(): string {
    const j = this.toJSON();
    const t = j.total.tokens;
    const m = (n: number) => (n / 1e6).toFixed(2) + " M";
    const rates = this.rates.perMillion;
    const rows = j.byTranscript.map((x) => `| ${x.kind} | ${x.label.replace(/\|/g, "/")} | ${x.calls} | ${x.prompts || ""} | ${m(x.tokens.output)} | ${m(x.tokens.cacheRead)} | $${x.cost.toFixed(2)} |`);
    return [
      "# Build cost", "",
      `From the coding agent's transcripts in \`${this.folder}\`, read ${new Date().toISOString().slice(0, 10)} by \`mde cost\`. Each model call counted once by its message id; subagents included.`, "",
      "| | |", "|---|---|",
      `| **Cost** | **$${j.total.cost.toFixed(2)}** (sessions $${j.sessions.cost.toFixed(2)}, ${j.subagents.count} subagents $${j.subagents.cost.toFixed(2)}) |`,
      `| Model calls | ${j.total.calls} |`,
      `| Prompts by the person | ${j.total.prompts} |`,
      `| Models | ${j.total.models.join(", ") || "none"} |`,
      `| Time | ${j.total.workedMinutes} min worked (gaps over 15 min left out), over ${j.total.spanMinutes} min |`,
      `| Tokens | input ${m(t.input)}, output ${m(t.output)}, cache read ${m(t.cacheRead)}, cache write ${m(t.cacheWrite5m)} (5 min) and ${m(t.cacheWrite1h)} (1 h) |`,
      `| Rates, $ per million | input ${rates.input}, output ${rates.output}, cache read ${rates.cacheRead}, cache write ${rates.cacheWrite5m} (5 min), ${rates.cacheWrite1h} (1 h) |`,
      "", "## By transcript", "",
      "| Kind | Session or subagent | Calls | Prompts | Output | Cache read | Cost |", "|---|---|---|---|---|---|---|",
      ...rows, "",
    ].join("\n");
  }

  /** Writes evidence/cost/cost.md and cost.json; returns the .md's path. */
  write(evidenceDir: string): string {
    const dir = path.join(evidenceDir, "cost");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "cost.json"), JSON.stringify(this.toJSON(), null, 2) + "\n");
    const file = path.join(dir, "cost.md");
    fs.writeFileSync(file, this.markdown());
    return file;
  }
}

function round(n: number): number { return Math.round(n * 100) / 100; }
