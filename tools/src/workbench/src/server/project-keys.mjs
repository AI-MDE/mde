import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { canonicalPath, withinRoot } from "./root-boundary.mjs";

export const keyDigest = key => createHash("sha256").update(key).digest("hex");
function registryPath(root, file = process.env.MDE_WORKBENCH_KEYS_FILE || path.join(os.homedir(), ".mde", "workbench-keys.json")) {
  const target = path.resolve(file);
  if (withinRoot(root, target) || withinRoot(root, path.dirname(target))) throw Error("Key registry must be outside the workspace");
  return target;
}
export function projectManifest(project) {
  const folder = fs.realpathSync(project);
  if (!fs.statSync(folder).isDirectory()) throw Error("Project must be a directory");
  const manifest = path.join(folder, "mde.json");
  if (!fs.statSync(manifest, {throwIfNoEntry:false})?.isFile() || fs.realpathSync(manifest) !== manifest) throw Error("Project must have a real mde.json");
  return manifest;
}
export function projectAllows(manifest, candidate) {
  try {
    const folder = path.dirname(manifest);
    // Only the exact authorized folder or manifest is a valid project selector.
    const c = canonicalPath(candidate);
    return (c === folder || c === manifest) && projectManifest(folder) === manifest;
  } catch { return false; }
}
function readRegistry(file) {
  if (!fs.existsSync(file)) return [];
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || (process.platform !== "win32" && (stat.mode & 0o077))) throw Error("Key registry must be a private regular file (mode 0600)");
  const rows = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(rows) || rows.some(r => typeof r?.manifest !== "string" || !/^[a-f0-9]{64}$/.test(r.digest))) throw Error("Invalid project key registry");
  if (new Set(rows.map(r=>r.manifest)).size !== rows.length || new Set(rows.map(r=>r.digest)).size !== rows.length) throw Error("Duplicate project key records");
  return rows;
}
export function loadProjectKeys(root, allows, file = undefined) {
  const rows = readRegistry(registryPath(root, file));
  const result = rows.filter(r => allows(r.manifest) && withinRoot(root, r.manifest) && projectAllows(r.manifest, r.manifest));
  if (!result.length) throw Error("No project keys configured. Run mde workbench-key <project> --root <workspace> first.");
  for(const a of result) for(const b of result) {
    if(a!==b && withinRoot(path.dirname(a.manifest), b.manifest)) throw Error("Nested protected projects are not supported");
  }
  return result;
}
// Operator-only command; generate or rotate, then restart the Workbench.
export function issueProjectKey(project, root, file = undefined) {
  const manifest = projectManifest(project);
  const boundary = fs.realpathSync(root);
  if (boundary === path.parse(boundary).root || !withinRoot(boundary, manifest)) throw Error("Project must be inside the configured workspace root");
  const target = registryPath(boundary, file);
  fs.mkdirSync(path.dirname(target), {recursive:true,mode:0o700});
  const rows = readRegistry(target).filter(r => r.manifest !== manifest);
  const key = randomBytes(32).toString("hex");
  const temporary = target + "." + randomBytes(8).toString("hex") + ".tmp";
  try {
    fs.writeFileSync(temporary, JSON.stringify([...rows,{manifest,digest:keyDigest(key)}],null,2)+"\n", {mode:0o600,flag:"wx"});
    fs.renameSync(temporary,target);
  } finally { fs.rmSync(temporary,{force:true}); }
  return {manifest,key};
}
