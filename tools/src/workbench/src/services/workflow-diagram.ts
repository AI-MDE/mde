// A workflow's diagram, drawn from its Steps table when the spec is shown (method/metamodel/
// requirements/workflow.md): one lane per role, the steps left to right in order, each step's
// state as a chip. Nothing is stored, so the picture cannot drift from the spec, and an AI reading
// the specs never reads it. Every item links to what the table links: a lane to its role, a step
// to the use case or operation it does, a chip to the lifecycle. The lanes, tasks, and sequence
// map one-to-one onto BPMN, which a later realization may generate from the same table.
//
//   | Step | Role | Does | Reaches |
//   |---|---|---|---|
//   | Log the request | [Dispatcher](../../../roles/dispatcher.md) | [Log a service request](../use-cases/log-service-request.md) | [Submitted](../../../diagrams/state-service-request.md) |

type Link = { text: string; href: string | null };
type Step = { label: string; role: Link; does: Link[]; reaches: Link | null };

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (cell: string) => cell.replace(LINK, "$1").replace(/[`*]/g, "").trim();
const links = (cell: string): Link[] => [...cell.matchAll(LINK)].map((m) => ({ text: m[1].replace(/[`*]/g, "").trim(), href: m[2] }));
const firstLink = (cell: string): Link => links(cell)[0] ?? { text: plain(cell), href: null };
const fit = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

function section(markdown: string, heading: string): string | null {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join("\n");
}

/** The workflow's steps, from the first table under `## Steps`; [] when there is no table. */
export function workflowSteps(markdown: string): Step[] {
  const rows = (section(markdown, "Steps") || "").split("\n").filter((l) => /^\s*\|/.test(l));
  if (rows.length < 3) return [];
  const split = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const header = split(rows[0]).map((h) => h.toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const [iStep, iRole, iDoes, iReaches] = [col("step"), col("role", "roles", "lane"), col("does", "use case", "use cases", "operation"), col("reaches", "state", "result")];
  if (iStep < 0 || iRole < 0) return [];
  return rows.slice(2).map(split).filter((c) => plain(c[iStep] || "")).map((c) => ({
    label: plain(c[iStep]),
    role: firstLink(c[iRole] || ""),
    does: iDoes >= 0 ? links(c[iDoes] || "") : [],
    reaches: iReaches >= 0 && plain(c[iReaches] || "") ? firstLink(c[iReaches]) : null,
  }));
}

const LANE_LABEL = 130, COL = 186, BOX = 164, LANE_H = 128, TOP = 8;

/** The workflow's swimlane SVG, or null when its spec has no Steps table. */
export function workflowSvg(markdown: string): string | null {
  const steps = workflowSteps(markdown);
  if (!steps.length) return null;
  const lanes: Link[] = [];
  const laneOf = (role: Link) => {
    let i = lanes.findIndex((l) => l.text.toLowerCase() === role.text.toLowerCase());
    if (i < 0) { lanes.push(role); i = lanes.length - 1; }
    return i;
  };
  const placed = steps.map((s, i) => ({ ...s, lane: laneOf(s.role), x: LANE_LABEL + 12 + i * COL }));
  const width = LANE_LABEL + 24 + steps.length * COL;
  const height = TOP + lanes.length * LANE_H + 8;
  const a = (href: string | null, title: string, body: string) => (href ? `<a href="${esc(href)}"><title>${esc(title)}</title>${body}</a>` : body);
  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="Segoe UI, Helvetica, Arial, sans-serif" role="img">`,
    `<defs><marker id="wf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#5b6b7f"/></marker></defs>`,
    `<rect width="${width}" height="${height}" fill="#f6f8fb"/>`,
  ];
  lanes.forEach((lane, i) => {
    const y = TOP + i * LANE_H;
    out.push(`<rect x="8" y="${y}" width="${width - 16}" height="${LANE_H}" fill="${i % 2 ? "#ffffff" : "#eef2f7"}"/>`);
    out.push(a(lane.href, `Role: ${lane.text}`, `<text x="20" y="${y + LANE_H / 2 + 5}" font-size="14" font-weight="600" fill="#33475b">${esc(fit(lane.text, 15))}</text>`));
  });
  out.push(`<line x1="${LANE_LABEL}" y1="${TOP}" x2="${LANE_LABEL}" y2="${TOP + lanes.length * LANE_H}" stroke="#d5dee8"/>`);
  const boxY = (lane: number) => TOP + lane * LANE_H + 14;
  const BOX_H = LANE_H - 28;
  placed.forEach((s, i) => {
    const y = boxY(s.lane), cx = s.x + BOX / 2;
    const primary = s.does[0] ?? null;
    out.push(a(primary?.href ?? null, primary ? primary.text : s.label,
      `<rect x="${s.x}" y="${y}" width="${BOX}" height="${BOX_H}" rx="10" fill="#ffffff" stroke="#9fb3c8" stroke-width="1.5"/>`
      + `<text x="${cx}" y="${y + 22}" font-size="14" font-weight="600" fill="#1f2d3d" text-anchor="middle">${esc(fit(s.label, 20))}</text>`));
    s.does.slice(0, 2).forEach((d, j) => out.push(a(d.href, d.text, `<text x="${cx}" y="${y + 41 + j * 15}" font-size="11.5" fill="#2f6aa3" text-anchor="middle">${esc(fit(d.text, 26))}</text>`)));
    if (s.does.length > 2) out.push(`<text x="${cx}" y="${y + 71}" font-size="11" fill="#6b7c8f" text-anchor="middle">+${s.does.length - 2} more</text>`);
    if (s.reaches) {
      const w = Math.min(BOX - 16, 24 + s.reaches.text.length * 6.5);
      out.push(a(s.reaches.href, `State: ${s.reaches.text}`, `<rect x="${cx - w / 2}" y="${y + BOX_H - 24}" width="${w}" height="18" rx="9" fill="#e3effb"/><text x="${cx}" y="${y + BOX_H - 11}" font-size="11" font-weight="600" fill="#2f6aa3" text-anchor="middle">${esc(fit(s.reaches.text, 22))}</text>`));
    }
    const next = placed[i + 1];
    if (!next) return;
    const fromX = s.x + BOX, toX = next.x - 4, midX = fromX + (next.x - fromX) / 2;
    const fromY = y + BOX_H / 2, toY = boxY(next.lane) + BOX_H / 2;
    out.push(`<path d="${fromY === toY ? `M${fromX} ${fromY} H${toX}` : `M${fromX} ${fromY} H${midX} V${toY} H${toX}`}" stroke="#5b6b7f" stroke-width="2" fill="none" marker-end="url(#wf-arrow)"/>`);
  });
  out.push("</svg>");
  return out.join("");
}
