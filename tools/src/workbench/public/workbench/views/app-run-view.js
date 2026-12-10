// App view (views/app.md's {{appstatus}} block): the application's build, test, and run state,
// with Build, Test, and Start/Stop buttons that run its `mde:` scripts through /api/app-run (see
// src/services/AppRunService.ts). An application on the MDE runtime is run by the App Runner: its state is the
// application's own (running, stopped, unhealthy, whoever started it), with Start, Restart and Stop. The server renders only the container; this module fills every
// container that appears in the document, and polls while a run is in progress.
import { getJson, postJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";

let bindWorkbenchFileLinks = () => {};
let selected = null;   // the action whose output is shown
let pollTimer = null;

const ACTION_LABELS = { build: "Build", test: "Test", start: "Application", restart: "Restart", stop: "Stop" };
const esc = escapeHtml;
const time = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "");
const seconds = (run) => (run?.startedAt && run?.endedAt ? `${((new Date(run.endedAt) - new Date(run.startedAt)) / 1000).toFixed(1)}s` : "");

export function init(deps) {
  ({ bindWorkbenchFileLinks } = deps);
  const doc = document.getElementById("doc");
  if (!doc) return;
  new MutationObserver(() => {
    const block = doc.querySelector("[data-app-run]:not([data-app-run-ready])");
    if (block) { block.dataset.appRunReady = "1"; refresh(); }
  }).observe(doc, { childList: true, subtree: true });
  doc.addEventListener("click", onClick);
}

function blocks() { return [...document.querySelectorAll("[data-app-run]")]; }

async function refresh() {
  if (!blocks().length) { stopPolling(); return; }
  let status;
  try { status = await getJson("/api/app-run"); }
  catch (error) { blocks().forEach((b) => { b.innerHTML = `<p class="appstatus-error">Could not read the application status: ${esc(error.message)}</p>`; }); stopPolling(); return; }
  const output = selected ? await getJson(`/api/app-run/${selected}/output`).catch(() => null) : null;
  for (const block of blocks()) render(block, status, output);
  // While a command runs, and while the App Runner's application runs (it may be stopped from elsewhere).
  const running = status.actions.some((a) => a.run?.status === "running");
  if (running) startPolling(); else if (status.runner) startPolling(5000); else stopPolling();
}

let pollEvery = 0;
function startPolling(ms = 1000) { if (pollTimer && pollEvery === ms) return; clearInterval(pollTimer); pollEvery = ms; pollTimer = setInterval(refresh, ms); }
function stopPolling() { clearInterval(pollTimer); pollTimer = null; pollEvery = 0; }

function render(block, status, output) {
  if (status.runner) return renderRunner(block, status, output);
  const byAction = Object.fromEntries(status.actions.map((a) => [a.action, a]));
  if (!status.scriptsDir) {
    block.innerHTML = `<p class="appstatus-empty">No <code>mde:</code> scripts found. Declare <code>mde:build</code>, <code>mde:test</code>, and <code>mde:start</code> in the project's <code>package.json</code> (or the App area's), as the <code>app-runtime-scripts</code> Feature describes.</p>`;
    return;
  }
  const busy = (name) => byAction[name]?.run?.status === "running";
  const button = (name, label, extra = "") => {
    const a = byAction[name];
    const disabled = !a?.available || busy(name) || (name === "build" && busy("test")) || (name === "test" && busy("build"));
    const title = !a?.available ? `No "${a?.script}" script in package.json` : `Run npm run ${a.script}`;
    return `<button type="button" class="appstatus-button${extra}" data-app-run-action="${name}" ${disabled ? "disabled" : ""} title="${esc(title)}">${label}</button>`;
  };
  const startButton = busy("start")
    ? `<button type="button" class="appstatus-button appstatus-stop" data-app-run-stop="start" title="Stop the application">■ Stop</button>`
    : button("start", "▶ Start", " appstatus-primary");
  const launchButton = `<button type="button" class="appstatus-button" data-app-run-launch="${esc(status.launchUrl || "")}" ${status.launchUrl ? "" : "disabled"} title="${esc(status.launchUrl ? `Open ${status.launchUrl}` : "Start the application first, or declare its address as \"mde\": { \"url\": ... } in package.json")}">↗ Launch</button>`;

  const evidence = status.evidence;
  const evidenceCell = (row) => (row ? `${esc(row.status)}${row.result ? ` <span class="appstatus-muted">${esc(row.result)}</span>` : ""}` : `<span class="appstatus-muted">—</span>`);
  const rows = ["build", "test", "start"].map((name) => {
    const a = byAction[name];
    const run = a?.run;
    const verified = name === "build" ? evidenceCell(evidence?.build) : name === "test" ? evidenceCell(evidence?.tests) : `<span class="appstatus-muted">—</span>`;
    return `<tr class="${selected === name ? "appstatus-selected" : ""}">
      <th scope="row">${ACTION_LABELS[name]} <code class="appstatus-muted">${esc(a?.script)}</code></th>
      <td>${runCell(name, run, a?.available)}</td>
      <td>${verified}</td>
    </tr>`;
  }).join("");

  const evidenceLine = evidence
    ? `<p class="appstatus-evidence">Last <code>mde verify</code>: <strong>${esc(evidence.verdict || "no verdict")}</strong>${evidence.commit ? ` · commit <code>${esc(evidence.commit)}</code>` : ""}${evidence.producedAt ? ` · ${esc(new Date(evidence.producedAt).toLocaleString())}` : ""} · <a href="?path=${encodeURIComponent(evidence.path)}" data-workbench-file="${esc(evidence.path)}">Evidence</a></p>`
    : `<p class="appstatus-evidence appstatus-muted">No Evidence Package yet; <code>mde verify</code> records Build and Tests as evidence.</p>`;

  const outputPanel = selected && output
    ? `<div class="appstatus-output">
        <div class="appstatus-output-head"><strong>${ACTION_LABELS[selected]} output</strong>${busy(selected) ? ` <span class="appstatus-running">running…</span>` : ""}<button type="button" class="appstatus-link" data-app-run-close>Close</button></div>
        <pre>${esc(output.output || "(no output)")}</pre>
      </div>`
    : "";

  // Keep the output scrolled to the end while it grows, unless the user scrolled up to read.
  const previous = block.querySelector(".appstatus-output pre");
  const stickToEnd = !previous || previous.scrollTop + previous.clientHeight >= previous.scrollHeight - 8;
  block.innerHTML = `
    <div class="appstatus-actions">${button("build", "▶ Build")}${button("test", "▶ Test")}${startButton}${launchButton}
      <span class="appstatus-muted appstatus-where">scripts in <code>${esc(status.scriptsDir === "." ? "package.json" : `${status.scriptsDir}/package.json`)}</code></span></div>
    <table class="appstatus-table">
      <thead><tr><th></th><th>This session</th><th>Last verified</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    ${evidenceLine}
    ${accountsHtml(status.accounts)}
    ${outputPanel}`;
  const pre = block.querySelector(".appstatus-output pre");
  if (pre) pre.scrollTop = stickToEnd ? pre.scrollHeight : previous.scrollTop;
  bindWorkbenchFileLinks(block);
}

// An application on the MDE runtime, run by the App Runner (mdex-app): its own state, and its commands.
function renderRunner(block, status, output) {
  const byAction = Object.fromEntries(status.actions.map((a) => [a.action, a]));
  const busy = (name) => byAction[name]?.run?.status === "running";
  const lifecycleBusy = ["start", "restart", "stop"].some(busy);
  const app = status.app ?? { status: "stopped" };
  const button = (name, label, extra = "", disabled = false) => {
    const a = byAction[name];
    const off = disabled || !a?.available || busy(name) || (name === "build" && busy("test")) || (name === "test" && busy("build"));
    return `<button type="button" class="appstatus-button${extra}" data-app-run-action="${name}" ${off ? "disabled" : ""} title="${esc(a?.available ? `npm run ${a.script}` : `No "${a?.script}" script in package.json`)}">${label}</button>`;
  };
  const lifecycle = app.status === "stopped"
    ? button("start", "▶ Start", " appstatus-primary", lifecycleBusy)
    : button("restart", "↻ Restart", "", lifecycleBusy) + button("stop", "■ Stop", " appstatus-stop", lifecycleBusy);
  const launch = `<button type="button" class="appstatus-button" data-app-run-launch="${esc(status.launchUrl || "")}" ${status.launchUrl ? "" : "disabled"} title="${esc(status.launchUrl ? `Open ${status.launchUrl}` : "Start the application first")}">↗ Launch</button>`;
  const state = { running: "● Running", stopped: "■ Stopped", unhealthy: "⚠ Unhealthy" }[app.status] ?? app.status;
  const doing = ["start", "restart", "stop"].find(busy);
  const appLine = `<p class="appstatus-app appstatus-${esc(app.status)}"><strong>${state}</strong>${app.pid ? ` <span class="appstatus-muted">process ${esc(app.pid)}</span>` : ""}${app.url ? ` · <code>${esc(app.url)}</code>` : ""}${app.detail ? ` <span class="appstatus-muted">${esc(app.detail)}</span>` : ""}${doing ? ` <span class="appstatus-running">${esc(ACTION_LABELS[doing].toLowerCase())}ing…</span>` : ""}</p>`;
  const evidence = status.evidence;
  const evidenceCell = (row) => (row ? `${esc(row.status)}${row.result ? ` <span class="appstatus-muted">${esc(row.result)}</span>` : ""}` : `<span class="appstatus-muted">—</span>`);
  const rows = ["build", "test", "start", "restart", "stop"].filter((n) => n === "build" || n === "test" || byAction[n]?.run).map((name) => {
    const a = byAction[name];
    return `<tr class="${selected === name ? "appstatus-selected" : ""}"><th scope="row">${ACTION_LABELS[name] === "Application" ? "Start" : ACTION_LABELS[name]} <code class="appstatus-muted">${esc(a?.script)}</code></th>
      <td>${runCell(name === "start" ? "build" : name, a?.run, a?.available)}</td><td>${name === "build" ? evidenceCell(evidence?.build) : name === "test" ? evidenceCell(evidence?.tests) : `<span class="appstatus-muted">—</span>`}</td></tr>`;
  }).join("");
  const outputPanel = selected && output
    ? `<div class="appstatus-output"><div class="appstatus-output-head"><strong>${ACTION_LABELS[selected] === "Application" ? "Start" : ACTION_LABELS[selected]} output</strong>${busy(selected) ? ` <span class="appstatus-running">running…</span>` : ""}<button type="button" class="appstatus-link" data-app-run-close>Close</button></div><pre>${esc(output.output || "(no output)")}</pre></div>`
    : "";
  const previous = block.querySelector(".appstatus-output pre");
  const stickToEnd = !previous || previous.scrollTop + previous.clientHeight >= previous.scrollHeight - 8;
  block.innerHTML = `
    ${appLine}
    <div class="appstatus-actions">${lifecycle}${button("build", "▶ Build")}${button("test", "▶ Test")}${launch}
      <span class="appstatus-muted appstatus-where">the App Runner (<code>mdex-app</code>), scripts in <code>package.json</code></span></div>
    <table class="appstatus-table"><thead><tr><th></th><th>This session</th><th>Last verified</th></tr></thead><tbody>${rows}</tbody></table>
    ${accountsHtml(status.accounts)}
    ${outputPanel}`;
  const pre = block.querySelector(".appstatus-output pre");
  if (pre) pre.scrollTop = stickToEnd ? pre.scrollHeight : previous.scrollTop;
  bindWorkbenchFileLinks(block);
}

// The development sign-in accounts (the App area's data/accounts.md), when the application has them.
function accountsHtml(accounts) {
  if (!accounts) return "";
  const link = `<a href="?path=${encodeURIComponent(accounts.path)}" data-workbench-file="${esc(accounts.path)}">${esc(accounts.path)}</a>`;
  if (!accounts.rows.length) return `<p class="appstatus-evidence appstatus-muted">No accounts listed in ${link}.</p>`;
  return `<div class="appstatus-accounts"><strong>Sign-in accounts</strong> <span class="appstatus-muted">development only · ${link}</span>
    <table class="appstatus-table"><thead><tr>${accounts.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${accounts.rows.map((row) => `<tr>${row.map((c) => `<td><code>${esc(c)}</code></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function runCell(name, run, available) {
  if (!available) return `<span class="appstatus-muted">no script</span>`;
  if (!run) return `<span class="appstatus-muted">${name === "start" ? "Not started" : "Not run"}</span>`;
  const label = {
    running: name === "start" ? "● Running" : "⏳ Running",
    passed: "✅ Passed", failed: "❌ Failed", stopped: "■ Stopped",
  }[run.status] || run.status;
  const when = run.status === "running" ? `since ${time(run.startedAt)}` : `${time(run.endedAt)}${seconds(run) ? `, ${seconds(run)}` : ""}${run.status === "failed" && run.exitCode != null ? `, exit ${run.exitCode}` : ""}`;
  return `<span class="appstatus-${run.status}">${label}</span> <span class="appstatus-muted">${esc(when)}</span> <button type="button" class="appstatus-link" data-app-run-show="${name}">Output</button>`;
}

async function onClick(event) {
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest("[data-app-run]")) return;
  const run = target.closest("[data-app-run-action]");
  const stop = target.closest("[data-app-run-stop]");
  const show = target.closest("[data-app-run-show]");
  const launch = target.closest("[data-app-run-launch]");
  if (launch) { if (launch.dataset.appRunLaunch) window.open(launch.dataset.appRunLaunch, "_blank", "noopener"); return; }
  try {
    if (run) { selected = run.dataset.appRunAction; run.disabled = true; await postJson(`/api/app-run/${selected}`, {}); }
    else if (stop) { await postJson(`/api/app-run/${stop.dataset.appRunStop}/stop`, {}); }
    else if (show) { selected = selected === show.dataset.appRunShow ? null : show.dataset.appRunShow; }
    else if (target.closest("[data-app-run-close]")) { selected = null; }
    else return;
  } catch (error) {
    alert(error.message);
  }
  refresh();
}
