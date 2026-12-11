import fs from "node:fs";
import path from "node:path";

// For new folders, resolve the existing parent first. A broken symlink is not
// a missing directory: reject it rather than allowing creation through it.
export function canonicalPath(input) {
  let cursor=path.resolve(input), tail=[];
  for (;;) {
    try {
      fs.lstatSync(cursor);
      return path.join(fs.realpathSync(cursor), ...tail);
    } catch(e) {
      if(e.code!=="ENOENT") throw e;
      try { fs.lstatSync(cursor); throw Error("Broken symlink"); }
      catch(check) { if(check.code!=="ENOENT") throw check; }
      const parent=path.dirname(cursor);
      if(parent===cursor) throw e;
      tail.unshift(path.basename(cursor)); cursor=parent;
    }
  }
}
export function withinRoot(root, candidate) {
  try {
    const rel=path.relative(canonicalPath(root),canonicalPath(candidate));
    return rel==="" || (rel!==".." && !rel.startsWith(".."+path.sep) && !path.isAbsolute(rel));
  } catch { return false; }
}
