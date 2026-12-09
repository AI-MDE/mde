import fs from "node:fs";
import path from "node:path";

/**
 * A file of JSON records, one per line (`.jsonl`): the annotations component's notes and page
 * annotations. A missing file is no records; saving creates its folder.
 */
export class JsonLinesStore<T> {
  readonly file: string;

  constructor(file: string) {
    this.file = file;
  }

  /** The records, in file order. A line that is not JSON fails with its line number. */
  load(): T[] {
    if (!fs.existsSync(this.file)) return [];
    return fs.readFileSync(this.file, "utf8").split(/\r?\n/).map((line, index) => ({ line, index })).filter(({ line }) => line.trim()).map(({ line, index }) => {
      try { return JSON.parse(line) as T; } catch { throw new Error(`Invalid JSON on line ${index + 1}: ${this.file}`); }
    });
  }

  /** Writes every record, replacing the file. */
  save(records: readonly T[]): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, records.map((record) => JSON.stringify(record)).join("\n") + (records.length ? "\n" : ""));
  }
}
