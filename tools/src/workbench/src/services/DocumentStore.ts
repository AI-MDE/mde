import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";

export function contentVersion(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export interface DocumentStorage {
  read(file: string): { raw: string; version: string };
  write(file: string, content: string, expectedVersion: string): { version: string } | { error: number; message: string };
}

// Compare immediately before replacing the file. Writes are synchronous so requests in
// this process cannot interleave the comparison and rename. External editors that do
// not share this protocol can still race the final rename; their prior edits are detected.
export class DocumentStore implements DocumentStorage {
  read(file: string) {
    const raw = fs.readFileSync(file, "utf8");
    return { raw, version: contentVersion(raw) };
  }
  write(file: string, content: string, expectedVersion: string) {
    if (!expectedVersion) return { error: 428, message: "A document version is required; reload before saving" };
    const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${randomUUID()}.tmp`);
    try {
      const stat = fs.statSync(file);
      fs.writeFileSync(temporary, content, { flag: "wx", mode: stat.mode });
      if (this.read(file).version !== expectedVersion) return { error: 409, message: "This file changed since it was opened. Reload and reconcile your edits before saving." };
      fs.renameSync(temporary, file);
      return { version: contentVersion(content) };
    } finally {
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    }
  }
}
