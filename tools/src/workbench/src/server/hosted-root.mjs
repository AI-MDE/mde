import fs from "node:fs";
import path from "node:path";

// Resolve existing ancestors as well as not-yet-created children. Reject broken symlinks.
export function canonicalPath(input) {
  const absolute=path.resolve(input);
  try { fs.lstatSync(absolute); }
  catch(e) {
    if(e.code!=="ENOENT") throw e;
    const parent=path.dirname(absolute);
    if(parent===absolute) throw e;
    return path.join(canonicalPath(parent),path.basename(absolute));
  }
  return fs.realpathSync(absolute);
}
export function rootContains(root,input) {
  try {
    const relative=path.relative(canonicalPath(root),canonicalPath(input));
    return relative==="" || (!path.isAbsolute(relative) && relative!==".." && !relative.startsWith(".."+path.sep));
  } catch { return false; }
}
export function requireHostedRoot(input) {
  if(typeof input!=="string" || !input.trim()) throw Error("Secure Workbench requires --root or accessRoot");
  const root=fs.realpathSync(input);
  if(!fs.statSync(root).isDirectory() || root===path.parse(root).root) throw Error("Secure Workbench requires a dedicated existing workspace directory");
  return root;
}
