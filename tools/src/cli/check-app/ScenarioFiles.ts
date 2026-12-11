// The scenarios a story plays (mde specs/design/tools/check-app.md, "The scenario"): one per use case, written by the
// agent, in specs/design/scenarios/<use-case>.md: front matter naming the use case and its actor, then a table, one row
// per step: the use case's flow step it plays, the operation (Entity.operation), the record it acts on (its label as
// people know it, or `created` for the one a step before made), and the values entered (`attribute: value; …`; a
// reference by its record's label; `refused: <rule id>` for a refusal the use case expects).
import fs from "node:fs";
import path from "node:path";

export type ScenarioStep = { step: number; entity: string; operation: string; record: string | null; values: Record<string, string>; refused: string | null };
export type Scenario = { file: string; useCase: string; actor: string; title: string | null; steps: ScenarioStep[]; problems: string[] };

export class ScenarioFiles {
  readonly dir: string;

  constructor(specsDir: string) {
    this.dir = path.join(specsDir, "design", "scenarios");
  }

  all(): Scenario[] {
    if (!fs.existsSync(this.dir)) return [];
    return fs.readdirSync(this.dir).filter((f) => f.endsWith(".md")).sort().map((f) => ScenarioFiles.parse(path.join(this.dir, f)));
  }

  static parse(file: string): Scenario {
    const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const said = (k: string) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1].trim() ?? "";
    const problems: string[] = [];
    const rows = text.split("\n").filter((l) => /^\s*\|/.test(l)).map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
    const head = (rows[0] ?? []).map((h) => h.toLowerCase());
    const col = (row: string[], name: string) => row[head.indexOf(name)] ?? "";
    const steps: ScenarioStep[] = [];
    for (const row of rows.slice(2)) {
      const [entity, operation] = col(row, "operation").replace(/`/g, "").split(".");
      if (!entity || !operation) { problems.push(`a step names no operation (Entity.operation): | ${row.join(" | ")} |`); continue; }
      const values: Record<string, string> = {};
      let refused: string | null = null;
      for (const pair of col(row, "values").split(";").map((p) => p.trim()).filter(Boolean)) {
        const at = pair.indexOf(":");
        if (at < 0) { problems.push(`a value is \`attribute: value\`: ${pair}`); continue; }
        const key = pair.slice(0, at).trim(), value = pair.slice(at + 1).trim();
        if (key === "refused") refused = value; else values[key] = value;
      }
      const record = col(row, "record").replace(/`/g, "").trim();
      steps.push({ step: Number(col(row, "step")) || steps.length + 1, entity, operation, record: record || null, values, refused });
    }
    if (!said("useCase")) problems.push("the front matter names no `useCase`");
    if (!said("actor")) problems.push("the front matter names no `actor` (a role)");
    if (!steps.length) problems.push("no steps: a table `| Step | Operation | Record | Values |`");
    return { file, useCase: said("useCase"), actor: said("actor"), title: text.match(/^# (.+)$/m)?.[1].trim() ?? null, steps, problems };
  }
}
