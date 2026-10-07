// A Gherkin `.feature` file, readable (the Workbench's feature reader; method feature
// readable-test-data):
//
//   - the feature, its Background folded, and each scenario as a card: its tags (a use case's tag
//     links to the use case; `@rule:` tags are marked as rules), its steps with the quoted values
//     picked out, and its data tables as tables;
//   - inline verification: a step that is not a phrase of the application's Test Vocabulary is
//     marked on the step (the same matcher as `mde verify`'s check); a known step names its phrase;
//   - the last results, when a Cucumber JSON report for the file exists (evidence/tests/*.json):
//     each scenario passed, failed or not run, and a failing step with its error.
//
// The source stays one click away.
import { scenarioResults } from "../../../cli/scenarios.mjs";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

type Step = { keyword: string; resolved: string; text: string; line: number; table: string[][]; doc: string | null };
type Block = { kind: string; name: string; line: number; tags: string[]; description: string[]; steps: Step[]; examples: string[][] };
export type Feature = { name: string; tags: string[]; description: string[]; background: Block | null; scenarios: Block[] };

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

/** The parts of a feature file that are read: the feature, its background, its scenarios (outlines with their examples). */
export function parseFeature(raw: string): Feature {
  const feature: Feature = { name: "", tags: [], description: [], background: null, scenarios: [] };
  let tags: string[] = [];
  let block: Block | null = null;
  let step: Step | null = null;
  let inExamples = false, doc: string[] | null = null, lastKeyword = "Given";
  raw.replace(/\r\n/g, "\n").split("\n").forEach((text, i) => {
    const line = i + 1, t = text.trim();
    if (doc) { if (t === '"""' || t === "```") { step!.doc = doc.join("\n"); doc = null; } else doc.push(text.replace(/^\s{0,6}/, "")); return; }
    if (!t || t.startsWith("#")) return;
    if (t.startsWith("@")) { tags.push(...t.split(/\s+/).filter((x) => x.startsWith("@"))); return; }
    const head = t.match(/^(Feature|Background|Scenario Outline|Scenario Template|Scenario|Example|Rule|Examples|Scenarios):\s*(.*)$/);
    if (head) {
      const [, kind, name] = head;
      step = null; inExamples = false;
      if (kind === "Feature") { feature.name = name; feature.tags = tags; block = null; }
      else if (kind === "Examples" || kind === "Scenarios") inExamples = true;
      else if (kind === "Rule") block = null;
      else {
        block = { kind: kind === "Example" ? "Scenario" : kind.replace("Template", "Outline"), name, line, tags, description: [], steps: [], examples: [] };
        if (kind === "Background") feature.background = block; else feature.scenarios.push(block);
      }
      tags = [];
      return;
    }
    const s = t.match(/^(Given|When|Then|And|But|\*)\s+(.*)$/);
    if (s && block && !inExamples) {
      const resolved = s[1] === "And" || s[1] === "But" || s[1] === "*" ? lastKeyword : s[1];
      lastKeyword = resolved;
      step = { keyword: s[1], resolved, text: s[2], line, table: [], doc: null };
      block.steps.push(step);
      return;
    }
    if (t.startsWith("|")) { if (inExamples && block) block.examples.push(cells(t)); else if (step) step.table.push(cells(t)); return; }
    if ((t === '"""' || t === "```") && step) { doc = []; return; }
    (block ? block.description : feature.description).push(t);
  });
  return feature;
}

export type StepResult = { status: string; error?: string };
export type ScenarioResult = { status: string; steps: Map<number, StepResult> };
/** The last results of one feature file, by scenario line, and when they were taken. */
export type FeatureResults = { at: Date | null; scenarios: Map<number, ScenarioResult> };

const RANK = ["passed", "skipped", "pending", "undefined", "ambiguous", "failed"];

/**
 * The results a Cucumber JSON report holds for a feature file (matched by its path ending in the
 * report's `uri`): each scenario's status, its background's steps included, and each step's
 * (cli/scenarios.mjs, which the Terms check reads too).
 */
export function resultsFromCucumber(report: unknown, featurePath: string, at: Date | null): FeatureResults | null {
  const scenarios = scenarioResults(report, featurePath) as Map<number, ScenarioResult> | null;
  return scenarios ? { at, scenarios } : null;
}

export type FeatureViewOptions = {
  /** The vocabulary phrase a step is (keyword after And/But are resolved, text), or null; absent when the application has no vocabulary. */
  phraseOf?: ((keyword: string, text: string) => string | null) | null;
  /** The last results for this file, if any. */
  results?: FeatureResults | null;
  /** A tag's link (a use case's file, a term's catalog entry), or null. */
  tagLink?: (tag: string) => string | null;
  /** What a tag stands for, on hover (a term's description), or null. */
  tagTitle?: (tag: string) => string | null;
};

const STATUS_LABEL: Record<string, string> = { passed: "Passed", failed: "Failed", skipped: "Skipped", pending: "Pending", undefined: "Not implemented", ambiguous: "Ambiguous", "not-run": "Not run" };

// A step's text, its quoted values picked out.
const stepText = (text: string) => esc(text).replace(/&quot;([^&]*?)&quot;/g, `<span class="feature-value">$1</span>`);

function tableHtml(rows: string[][], cls = "feature-table") {
  if (!rows.length) return "";
  const [head, ...body] = rows;
  return `<div class="json-table-wrap"><table class="${cls}"><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c === "" ? `<span class="json-null">—</span>` : esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function stepsHtml(steps: Step[], o: FeatureViewOptions, results: ScenarioResult | undefined) {
  return `<ol class="feature-steps">${steps.map((s) => {
    const phrase = o.phraseOf ? o.phraseOf(s.resolved, s.text) : undefined;
    const r = results?.steps.get(s.line);
    const classes = ["feature-step", phrase === null ? "feature-unknown" : "", r ? `feature-${r.status}` : ""].filter(Boolean).join(" ");
    const title = phrase ? ` title="Vocabulary phrase ${esc(phrase)}"` : "";
    return `<li class="${classes}" data-line="${s.line}"${title}><span class="feature-keyword">${esc(s.keyword)}</span> ${stepText(s.text)}`
      + (phrase === null ? ` <span class="feature-flag" title="Scenarios are written only in the application's Test Vocabulary (specs/design/test-vocabulary.json)">not a vocabulary phrase</span>` : "")
      + tableHtml(s.table)
      + (s.doc !== null ? `<pre class="feature-doc">${esc(s.doc)}</pre>` : "")
      + (r?.status === "failed" && r.error ? `<pre class="feature-error">${esc(r.error.split("\n").slice(0, 12).join("\n"))}</pre>` : "")
      + `</li>`;
  }).join("")}</ol>`;
}

function tagsHtml(tags: string[], o: FeatureViewOptions) {
  if (!tags.length) return "";
  return `<span class="feature-tags">${tags.map((t) => {
    const name = t.slice(1);
    const rule = name.startsWith("rule:"), term = name.startsWith("term:");
    const href = o.tagLink?.(name) ?? null;
    const label = rule ? `rule: ${name.slice(5).replace(/-/g, " ")}` : term ? `term: ${name.slice(5)}` : name;
    const title = o.tagTitle?.(name);
    const chip = `<span class="feature-tag${rule ? " feature-tag-rule" : term ? " feature-tag-term" : ""}" title="${esc(title ? `${t}: ${title}` : t)}">${esc(label)}</span>`;
    return href ? `<a class="feature-tag-link" href="${esc(href)}">${chip}</a>` : chip;
  }).join("")}</span>`;
}

/** A feature file as a readable page, with its last results and its source folded below. */
export function renderFeature(raw: string, o: FeatureViewOptions = {}): string {
  const f = parseFeature(raw);
  const results = o.results ?? null;
  const statusOf = (b: Block) => (results ? results.scenarios.get(b.line)?.status ?? "not-run" : null);
  const counts = new Map<string, number>();
  for (const s of f.scenarios) { const st = statusOf(s); if (st) counts.set(st, (counts.get(st) || 0) + 1); }
  const unknown = o.phraseOf ? [f.background, ...f.scenarios].filter(Boolean).flatMap((b) => b!.steps).filter((s) => o.phraseOf!(s.resolved, s.text) === null).length : 0;
  const summary = [
    `${f.scenarios.length} scenario${f.scenarios.length === 1 ? "" : "s"}`,
    results
      ? [...counts].sort((a, b) => RANK.indexOf(b[0]) - RANK.indexOf(a[0])).map(([st, n]) => `<span class="feature-count feature-${st}">${n} ${esc(STATUS_LABEL[st]?.toLowerCase() || st)}</span>`).join(" ")
        + (results.at ? ` <span class="feature-when">last run ${esc(results.at.toLocaleString())}</span>` : "")
      : `<span class="feature-when">no results yet: the tests have not been run, or their report was not kept</span>`,
    o.phraseOf ? (unknown ? `<span class="feature-count feature-failed">${unknown === 1 ? "1 step is not a vocabulary phrase" : `${unknown} steps are not vocabulary phrases`}</span>` : `<span class="feature-count feature-passed">every step a vocabulary phrase</span>`) : "",
  ].filter(Boolean).join(" · ");
  const background = f.background ? `<details class="feature-background"><summary>Background · ${f.background.steps.length} steps${f.background.name ? ` · ${esc(f.background.name)}` : ""}</summary>${stepsHtml(f.background.steps, o, undefined)}</details>` : "";
  const scenarios = f.scenarios.map((s) => {
    const st = statusOf(s);
    const r = results?.scenarios.get(s.line);
    return `<article class="feature-scenario${st ? ` feature-${st}` : ""}" id="scenario-${s.line}">
      <header><h2>${st ? `<span class="feature-status feature-${st}" title="${esc(STATUS_LABEL[st] || st)}">${esc(STATUS_LABEL[st] || st)}</span> ` : ""}${esc(s.name || s.kind)}</h2>${tagsHtml(s.tags, o)}</header>
      ${s.description.length ? `<p class="feature-description">${esc(s.description.join(" "))}</p>` : ""}
      ${stepsHtml(s.steps, o, r)}
      ${s.examples.length ? `<h3>Examples</h3>${tableHtml(s.examples)}` : ""}
    </article>`;
  }).join("");
  return `<section class="feature-view">
    <h1>${esc(f.name || "Feature")}</h1>${tagsHtml(f.tags, o)}
    ${f.description.length ? `<p class="feature-description">${esc(f.description.join(" "))}</p>` : ""}
    <p class="feature-summary">${summary}</p>
    ${background}${scenarios}
    <details class="json-source"><summary>Feature source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}
