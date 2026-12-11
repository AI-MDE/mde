#!/usr/bin/env node
// Publishes MDE to npm, in the order docs/developer/README.md gives ("The framework packages come first"): the
// framework packages from mdex (auth, help, runtime, pages), then the CLI (mde/tools), so `npx @omnibuilder/mde init`
// and a new application's `npm install` find every package they name.
//
//   node scripts/publish-all.mjs              publish what isn't on npm yet
//   node scripts/publish-all.mjs --dry-run    show what each would publish (npm pack --dry-run), publish nothing
//   node scripts/publish-all.mjs --otp 123456 with a one-time password, when the npm account asks for one
//
// The CLI carries its framework packages inside it (bundleDependencies: runtime and pages, built, with what they
// depend on), so `npx @omnibuilder/mde` fetches nothing else and works before their own releases are out. It is
// published from a staging copy (publishCli), so tools/package.json, which names them by path, is never changed.
//
// For each package: a version already on npm is skipped (a published version can't be reused: bump it). Files git
// doesn't track under the package's src/ (work in progress, such as another session's new module) are moved aside
// for the packing and put back afterwards, so they neither break the build nor ship. The first failure stops the run;
// what is already published stays published.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MDEX = path.resolve(TOOLS, "..", "..", "mdex");
const ORDER = [
  path.join(MDEX, "packages", "auth"),
  path.join(MDEX, "packages", "help"),
  path.join(MDEX, "packages", "runtime"),
  path.join(MDEX, "packages", "pages"),
  TOOLS,
];

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const otpAt = args.indexOf("--otp");
const otp = otpAt >= 0 ? args[otpAt + 1] : null;

/** Runs a command in a folder, its output shown as it comes; its exit code. */
function run(command, cwd) {
  console.log(`  > ${command}`);
  return spawnSync(command, { cwd, stdio: "inherit", shell: true }).status ?? 1;
}

/** A command's output, quietly; null when it fails. */
function quiet(command, cwd) {
  const r = spawnSync(command, { cwd, encoding: "utf8", shell: true });
  return r.status === 0 ? r.stdout.trim() : null;
}

/** The files git doesn't track under the package's src/, moved to a scratch folder; the moves, to put back. */
function moveUntrackedAside(dir) {
  const listed = quiet("git ls-files --others --exclude-standard -- src", dir);
  const files = (listed ?? "").split(/\r?\n/).filter(Boolean);
  if (!files.length) return [];
  const aside = fs.mkdtempSync(path.join(os.tmpdir(), "mde-publish-aside-"));
  return files.map((rel) => {
    const from = path.join(dir, rel), to = path.join(aside, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
    console.log(`  set aside while packing (not tracked by git): ${rel}`);
    return { from, to };
  });
}

function putBack(moves) {
  for (const { from, to } of moves) {
    fs.mkdirSync(path.dirname(from), { recursive: true });
    fs.renameSync(to, from);
    console.log(`  put back: ${path.basename(from)}`);
  }
}

// ---- before anything: who is publishing ----
if (!dryRun) {
  const who = quiet("npm whoami", TOOLS);
  if (!who) { console.error("Not logged in to npm: run `npm login` (an account that owns the @omnibuilder scope), then again."); process.exit(1); }
  console.log(`Publishing as ${who}.`);
}

/** Packs a package folder into `dest` (its prepack builds it), its untracked src/ files set aside meanwhile; the tarball. */
function packTo(dir, dest) {
  const moves = moveUntrackedAside(dir);
  try {
    console.log(`  > npm pack (${path.basename(dir)})`);
    const r = spawnSync(`npm pack --json --pack-destination "${dest}"`, { cwd: dir, encoding: "utf8", shell: true, stdio: ["ignore", "pipe", "inherit"] });
    if (r.status !== 0) throw new Error(`npm pack failed in ${dir}`);
    const json = r.stdout.slice(r.stdout.indexOf("["));
    return path.join(dest, JSON.parse(json)[0].filename);
  } finally {
    putBack(moves);
  }
}

/**
 * The CLI, with its framework packages inside it (bundleDependencies): it names them by path while developing, so it is
 * published from a staging copy, never from tools/ itself. Each framework package it names is packed (built, as npm
 * would install it), the CLI is packed, unpacked into the staging folder, and the framework tarballs installed into it;
 * then it names them by version and bundles them, so `npx @omnibuilder/mde` needs nothing else from npm.
 */
function publishCli(pkg) {
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), "mde-publish-cli-"));
  console.log(`  staging in ${stage}`);
  const framework = Object.entries(pkg.dependencies ?? {}).filter(([, spec]) => String(spec).startsWith("file:"));
  const packed = framework.map(([name, spec]) => {
    const dir = path.resolve(TOOLS, String(spec).slice("file:".length));
    const version = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version;
    return { name, version, tgz: packTo(dir, stage) };
  });
  const cliTgz = packTo(TOOLS, stage);
  const unpacked = path.join(stage, "cli");
  fs.mkdirSync(unpacked);
  if (run(`tar -xzf "${cliTgz}" -C "${unpacked}"`, stage) !== 0) throw new Error("could not unpack the CLI");
  const root = path.join(unpacked, "package");
  const file = path.join(root, "package.json");
  const staged = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const p of packed) staged.dependencies[p.name] = `file:${p.tgz.split(path.sep).join("/")}`;
  delete staged.devDependencies;
  for (const s of ["prepack", "postpack", "prepare", "prepublishOnly"]) delete staged.scripts?.[s];
  fs.writeFileSync(file, `${JSON.stringify(staged, null, 2)}\n`);
  // The built framework, and what it depends on (auth, help, pg), installed as the CLI will carry them.
  if (run("npm install --omit=dev --ignore-scripts --legacy-peer-deps --no-audit --no-fund --no-package-lock", root) !== 0) throw new Error("could not install the framework into the staging copy");
  for (const p of packed) staged.dependencies[p.name] = `^${p.version}`;
  staged.bundleDependencies = packed.map((p) => p.name);
  fs.writeFileSync(file, `${JSON.stringify(staged, null, 2)}\n`);
  console.log(`  bundled: ${packed.map((p) => `${p.name}@${p.version}`).join(", ")}`);
  const status = dryRun
    ? run("npm pack --dry-run --ignore-scripts", root)
    : run(`npm publish --access public --ignore-scripts${otp ? ` --otp ${otp}` : ""}`, root);
  if (status === 0) fs.rmSync(stage, { recursive: true, force: true });
  else console.error(`  the staging copy is kept for a look: ${root}`);
  return status;
}

const done = [], skipped = [];
for (const dir of ORDER) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const id = `${pkg.name}@${pkg.version}`;
  console.log(`\n${id}  (${dir})`);
  if (pkg.private) { console.error(`  ${pkg.name} is private: it can't be published.`); process.exit(1); }
  if (quiet(`npm view ${id} version`, dir) === pkg.version) {
    console.log("  already on npm: skipped (bump its version to publish a change)");
    skipped.push(id);
    continue;
  }
  let status;
  if (dir === TOOLS) {
    try { status = publishCli(pkg); } catch (error) { console.error(`  ${error.message}`); status = 1; }
  } else {
    const moves = moveUntrackedAside(dir);
    try {
      status = dryRun ? run("npm pack --dry-run", dir) : run(`npm publish --access public${otp ? ` --otp ${otp}` : ""}`, dir);
    } finally {
      putBack(moves);
    }
  }
  if (status !== 0) {
    console.error(`\n${id} failed (exit ${status}): stopped. Published before it: ${done.join(", ") || "none"}.`);
    process.exit(status);
  }
  done.push(id);
}

console.log(`\n${dryRun ? "Would publish" : "Published"}: ${done.join(", ") || "nothing"}.${skipped.length ? ` Already on npm: ${skipped.join(", ")}.` : ""}`);
if (!dryRun && done.length) console.log("Try it from an empty folder: npx @omnibuilder/mde@latest init test-app");
