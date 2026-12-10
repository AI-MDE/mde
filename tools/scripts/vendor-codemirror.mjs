// Bundles CodeMirror for the Workbench's Markdown editor (src/workbench/vendor-src/codemirror.js) into one
// browser file, public/workbench/vendor/codemirror/codemirror.js, kept in the repository like the other vendored
// libraries (Mermaid, Cytoscape). Run after `npm install`, and again when CodeMirror's version changes:
//   npm run vendor:codemirror
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const tools = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entry = path.join(tools, "src/workbench/vendor-src/codemirror.js");
const outDir = path.join(tools, "src/workbench/public/workbench/vendor/codemirror");
fs.mkdirSync(outDir, { recursive: true });
const version = (name) => JSON.parse(fs.readFileSync(path.join(tools, "node_modules", name, "package.json"), "utf8")).version;

await build({
  entryPoints: [entry], bundle: true, format: "esm", target: "es2022", minify: true,
  outfile: path.join(outDir, "codemirror.js"),
  legalComments: "eof",   // CodeMirror's licence notices kept, at the end
  banner: { js: `/* CodeMirror ${version("codemirror")} (MIT, https://codemirror.net), @codemirror/lang-markdown ${version("@codemirror/lang-markdown")}: bundled by scripts/vendor-codemirror.mjs */` },
});
fs.copyFileSync(path.join(tools, "node_modules/codemirror/LICENSE"), path.join(outDir, "LICENSE"));
const size = fs.statSync(path.join(outDir, "codemirror.js")).size;
console.log(`vendor/codemirror/codemirror.js: ${(size / 1024).toFixed(0)} KB (CodeMirror ${version("codemirror")})`);
