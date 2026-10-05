// Coverage report options, shared by the browser fixture (test/browser/fixtures.js), which adds
// Chromium's coverage of the Workbench client, and scripts/coverage.mjs, which adds Node's coverage
// of the server, runtime, and CLI and writes the report. Both kinds are V8 coverage, merged per
// source file: a file the server also loads (markdown.js) counts once.
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const posix = (p) => p.split(path.sep).join("/");

// Our own source only: no tests, no vendored libraries, no dependencies.
const OWN = /^src\/(workbench\/(src|public)|runtime|cli|markdown-dsl\/src)\//;
const NOT_OURS = /(\/test\/|\/tests\/|\/vendor\/|node_modules|\.min\.js$)/;

// A source file's path relative to the tools folder, from a coverage entry's URL: a file:// URL
// (Node) or the URL the Workbench served it from (Chromium), whose port differs per test.
export function sourcePathFor(url) {
  if (!url) return null;
  if (url.startsWith("file:")) {
    const rel = posix(path.relative(TOOLS, fileURLToPath(url)));
    return rel.startsWith("..") ? null : rel;
  }
  let pathname;
  try { pathname = new URL(url).pathname; } catch { return null; }
  if (!/\.m?js$/.test(pathname)) return null; // inline scripts report the page's URL
  if (pathname === "/wizard.js") return "src/workbench/public/wizard/wizard.js";
  if (pathname === "/picker.js") return "src/workbench/public/picker/picker.js";
  const rel = pathname.replace(/^\/workbench\//, "/").replace(/^\//, "");
  return `src/workbench/public/workbench/${rel}`;
}

const isOwn = (rel) => Boolean(rel) && OWN.test(rel) && !NOT_OURS.test(rel);

// Whether a script URL is one of ours (the browser fixture fetches only their sources).
export const isOwnUrl = (url) => isOwn(sourcePathFor(url));

export const coverageOptions = {
  name: "MDE tools coverage",
  outputDir: path.join(TOOLS, "coverage-report"),
  reports: [["v8"], ["console-summary", { metrics: ["lines", "branches", "functions"] }], ["json-summary"], ["markdown-summary"], ["lcovonly"]],
  entryFilter: (entry) => isOwn(sourcePathFor(entry.url)),
  sourceFilter: (sourcePath) => isOwn(sourcePath),
  sourcePath: (filePath, info) => sourcePathFor(info?.url) || filePath,
  cleanCache: false,
};

export { TOOLS };
