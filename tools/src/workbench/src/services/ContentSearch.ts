// Content search: the header search box finds text inside the project's files, not only their
// names. The project's text files are read into memory in the background (the first request for a
// project starts it; no request waits for it), kept current by the file watcher, and searched in
// memory. The Workbench configuration chooses how (workbench-config.ts, plugins.searchIndex):
//
//   "memory"  the default: built in the background each time the Workbench loads the project
//   "disk"    the same, and saved to a snapshot on this machine, so the next start re-reads only
//             the files changed since (outside the project: ~/.mdex/cache/search/, or
//             MDEX_CACHE_DIR/search/), never in git, a read-only clone, or a site's folders
//   "off"     no content search: file, entity and use-case names only, as before
//
// What is read: text files (TEXT_EXTENSIONS) under the navigation's folders, skipping what the
// tree skips (dot folders, the configured "exclude" names, what git ignores), at most
// SearchLimits.maxFileBytes each and SearchLimits.maxTotalBytes in all.
//
// Classes, one responsibility each: SearchIndex holds the text and answers a query; the
// SearchIndexBuilder brings it in line with the disk; SearchIndexSnapshot saves and loads it;
// ContentSearch runs them for one project (when to build, refresh and save).
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import zlib from "node:zlib";

export const SearchIndexMode = { Memory: "memory", Disk: "disk", Off: "off" } as const;
export type SearchIndexMode = typeof SearchIndexMode[keyof typeof SearchIndexMode];
export function isSearchIndexMode(value: unknown): value is SearchIndexMode {
  return (Object.values(SearchIndexMode) as unknown[]).includes(value);
}

export const SearchLimits = {
  maxFileBytes: 1024 * 1024,
  maxTotalBytes: 50 * 1024 * 1024,
  maxDepth: 8,
  /** Shorter queries match names only: a two-letter substring is in nearly every file. */
  minQueryLength: 3,
  /** A search more than this long after the last full sync starts another in the background. */
  resyncAfterMs: 60_000,
  /** The disk snapshot is saved this long after the index last changed. */
  saveDelayMs: 5_000,
  snippetLength: 160,
} as const;

export const TEXT_EXTENSIONS = new Set([
  ".md", ".mdx", ".txt", ".json", ".jsonl", ".yaml", ".yml", ".toml", ".csv", ".xml",
  ".html", ".htm", ".css", ".scss", ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".sql",
  ".py", ".java", ".cs", ".go", ".rb", ".php", ".sh", ".ps1", ".mmd", ".puml", ".dot", ".feature",
]);

export interface ContentHit {
  type: "content";
  /** Project-relative POSIX path, as the tree and loadFile name it. */
  file: string;
  label: string;
  /** 1-based. */
  line: number;
  snippet: string;
  /** The match is in a heading or a title/name field, which ranks it first. */
  heading: boolean;
}

interface IndexedFile { mtimeMs: number; size: number; text: string; lower: string; }

const toPosix = (p: string) => p.split(path.sep).join("/");
const HEADING = /^\s*(#{1,6}\s|"?(title|name)"?\s*:)/;

/** The project's text, by project-relative path, and the query over it. */
export class SearchIndex {
  private readonly files = new Map<string, IndexedFile>();
  private bytes = 0;

  get size(): number { return this.files.size; }
  get totalBytes(): number { return this.bytes; }
  get(file: string): IndexedFile | undefined { return this.files.get(file); }
  keys(): string[] { return [...this.files.keys()]; }
  entries(): [string, IndexedFile][] { return [...this.files.entries()]; }

  set(file: string, mtimeMs: number, size: number, text: string): void {
    this.delete(file);
    this.files.set(file, { mtimeMs, size, text, lower: text.toLowerCase() });
    this.bytes += text.length;
  }

  delete(file: string): void {
    const old = this.files.get(file);
    if (!old) return;
    this.bytes -= old.text.length;
    this.files.delete(file);
  }

  /** Whether a project-relative path is under one of the folders ("" is the whole project). */
  static within(file: string, folders: string[]): boolean {
    return folders.some((folder) => folder === "" || file === folder || file.startsWith(`${folder}/`));
  }

  /**
   * The files whose text holds the query (case-insensitive), one hit per file at its best match:
   * a heading or title line first, else the first. Headings rank first, then by path.
   */
  query(query: string, folders: string[], limit: number): ContentHit[] {
    const needle = query.toLowerCase();
    if (!needle || limit <= 0) return [];
    const found: { file: string; at: number; heading: boolean }[] = [];
    for (const [file, indexed] of this.files) {
      if (!SearchIndex.within(file, folders)) continue;
      const first = indexed.lower.indexOf(needle);
      if (first < 0) continue;
      let at = first, heading = false;
      for (let pos = first, seen = 0; pos >= 0 && seen < 20; pos = indexed.lower.indexOf(needle, pos + needle.length), seen++) {
        if (HEADING.test(SearchIndex.lineAround(indexed.lower, pos))) { at = pos; heading = true; break; }
      }
      found.push({ file, at, heading });
    }
    found.sort((a, b) => Number(b.heading) - Number(a.heading) || a.file.localeCompare(b.file));
    return found.slice(0, limit).map(({ file, at, heading }) => this.hit(file, at, heading, needle));
  }

  private hit(file: string, at: number, heading: boolean, needle: string): ContentHit {
    const indexed = this.files.get(file) as IndexedFile;
    let line = 1;
    for (let i = indexed.lower.indexOf("\n"); i >= 0 && i < at; i = indexed.lower.indexOf("\n", i + 1)) line++;
    // The line from the original text (toLowerCase may change a string's length; newlines it keeps).
    const text = (indexed.text.split("\n")[line - 1] ?? "").replace(/\r$/, "");
    const column = Math.max(0, text.toLowerCase().indexOf(needle));
    const start = Math.max(0, column - Math.floor(SearchLimits.snippetLength / 3));
    const end = start + SearchLimits.snippetLength;
    const snippet = `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
    return { type: "content", file, label: path.posix.basename(file), line, snippet, heading };
  }

  private static lineAround(text: string, at: number): string {
    const start = text.lastIndexOf("\n", at) + 1;
    const end = text.indexOf("\n", at);
    return text.slice(start, end < 0 ? undefined : end);
  }
}

export interface SearchIndexBuilderOptions {
  appConfigDir: string;
  /** The folders to index (absolute): the navigation's folders. */
  roots: () => string[];
  /** The tree's own rule for folders it skips. */
  skipsFolder: (name: string, absPath: string) => boolean;
  isClosed: () => boolean;
}

/** Brings a SearchIndex in line with the disk: reads what is new or changed, drops what is gone. */
export class SearchIndexBuilder {
  private readonly options: SearchIndexBuilderOptions;
  private warnedFull = false;

  constructor(options: SearchIndexBuilderOptions) { this.options = options; }

  /** A file's key: its path from the project folder, POSIX. */
  keyOf(absPath: string): string { return toPosix(path.relative(this.options.appConfigDir, absPath)); }

  static isText(name: string): boolean { return TEXT_EXTENSIONS.has(path.extname(name).toLowerCase()); }

  /** The roots, without any that is inside another (walked once). */
  roots(): string[] {
    const unique = [...new Set(this.options.roots().map((root) => path.resolve(root)))].sort((a, b) => a.length - b.length);
    return unique.filter((root, i) => !unique.slice(0, i).some((outer) => root.startsWith(outer + path.sep)));
  }

  /** A full pass: every file under the roots stat'ed, read only when new or changed. */
  async sync(index: SearchIndex): Promise<void> {
    const seen = new Set<string>();
    const budget = { bytes: 0 };
    for (const root of this.roots()) await this.walk(root, 0, index, seen, budget);
    if (this.options.isClosed()) return;
    for (const file of index.keys()) if (!seen.has(file)) index.delete(file);
  }

  /** The files the watcher named (project-relative): each re-read, or dropped when gone. */
  async refresh(index: SearchIndex, files: string[]): Promise<void> {
    const roots = this.roots().map((root) => this.keyOf(root));
    for (const file of files) {
      if (this.options.isClosed()) return;
      if (!SearchIndexBuilder.isText(file) || !SearchIndex.within(file, roots)) continue;
      const absPath = path.resolve(this.options.appConfigDir, file);
      const stat = await fsp.stat(absPath).catch(() => null);
      if (!stat?.isFile() || stat.size > SearchLimits.maxFileBytes) { index.delete(file); continue; }
      await this.read(index, file, absPath, stat);
    }
  }

  private async walk(dir: string, depth: number, index: SearchIndex, seen: Set<string>, budget: { bytes: number }): Promise<void> {
    if (depth > SearchLimits.maxDepth || this.options.isClosed()) return;
    let entries: fs.Dirent[];
    try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
    const files: string[] = [];
    for (const entry of entries) {
      const absPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!this.options.skipsFolder(entry.name, absPath)) await this.walk(absPath, depth + 1, index, seen, budget);
      } else if (entry.isFile() && !entry.name.startsWith(".") && SearchIndexBuilder.isText(entry.name)) {
        files.push(absPath);
      }
    }
    for (const absPath of files) {
      if (this.options.isClosed()) return;
      const stat = await fsp.stat(absPath).catch(() => null);
      if (!stat || stat.size > SearchLimits.maxFileBytes) continue;
      if (budget.bytes + stat.size > SearchLimits.maxTotalBytes) { this.warnFull(); continue; }
      const file = this.keyOf(absPath);
      seen.add(file);
      budget.bytes += stat.size;
      const known = index.get(file);
      if (known && known.mtimeMs === stat.mtimeMs && known.size === stat.size) continue;
      await this.read(index, file, absPath, stat);
    }
  }

  private async read(index: SearchIndex, file: string, absPath: string, stat: fs.Stats): Promise<void> {
    try {
      const text = await fsp.readFile(absPath, "utf8");
      // A binary file with a text extension: not text to search.
      if (text.includes("\0")) { index.delete(file); return; }
      index.set(file, stat.mtimeMs, stat.size, text);
    } catch { index.delete(file); }
  }

  private warnFull(): void {
    if (this.warnedFull) return;
    this.warnedFull = true;
    console.warn(`[workbench] content search: ${this.options.appConfigDir} holds more than ${SearchLimits.maxTotalBytes / 1024 / 1024} MB of text; the rest is searched by name only.`);
  }
}

/** The index saved on this machine, outside the project ("disk" mode). */
export class SearchIndexSnapshot {
  static readonly VERSION = 1;
  readonly file: string;
  private readonly appConfigDir: string;

  constructor(appConfigDir: string, cacheRoot = SearchIndexSnapshot.cacheRoot()) {
    this.appConfigDir = path.resolve(appConfigDir);
    const identity = process.platform === "win32" ? this.appConfigDir.toLowerCase() : this.appConfigDir;
    const hash = crypto.createHash("sha1").update(identity).digest("hex").slice(0, 12);
    const slug = path.basename(this.appConfigDir).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";
    this.file = path.join(cacheRoot, "search", `${slug}-${hash}.json.gz`);
  }

  static cacheRoot(): string {
    const override = process.env.MDEX_CACHE_DIR;
    return override ? path.resolve(override) : path.join(os.homedir(), ".mdex", "cache");
  }

  /** Fills the index from the snapshot; false (and nothing loaded) when there is none to trust. */
  async load(index: SearchIndex): Promise<boolean> {
    try {
      const data = JSON.parse((await promisify(zlib.gunzip)(await fsp.readFile(this.file))).toString("utf8"));
      if (data?.version !== SearchIndexSnapshot.VERSION || data.root !== this.appConfigDir || data.maxFileBytes !== SearchLimits.maxFileBytes || !Array.isArray(data.files)) return false;
      for (const [file, mtimeMs, size, text] of data.files) {
        if (typeof file === "string" && typeof text === "string") index.set(file, Number(mtimeMs), Number(size), text);
      }
      return true;
    } catch { return false; }
  }

  /** Writes the snapshot whole, by rename: a crash never leaves half of one. */
  async save(index: SearchIndex): Promise<void> {
    const data = {
      version: SearchIndexSnapshot.VERSION, root: this.appConfigDir, maxFileBytes: SearchLimits.maxFileBytes,
      files: index.entries().map(([file, f]) => [file, f.mtimeMs, f.size, f.text]),
    };
    const zipped = await promisify(zlib.gzip)(Buffer.from(JSON.stringify(data), "utf8"));
    await fsp.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.${Date.now()}.tmp`;
    await fsp.writeFile(tmp, zipped);
    await fsp.rename(tmp, this.file);
  }
}

export interface ContentSearchOptions {
  mode: SearchIndexMode;
  appConfigDir: string;
  roots: () => string[];
  skipsFolder: (name: string, absPath: string) => boolean;
  /** Where "disk" mode keeps its snapshot (tests); SearchIndexSnapshot.cacheRoot() by default. */
  cacheRoot?: string;
}

/** Content search for one project: builds in the background, follows changes, saves when asked to. */
export class ContentSearch {
  readonly mode: SearchIndexMode;
  private readonly index = new SearchIndex();
  private readonly builder: SearchIndexBuilder;
  private readonly snapshot: SearchIndexSnapshot | null;
  private ready = false;
  private started = false;
  private startTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private dirty = false;
  private lastSync = 0;
  private work: Promise<void> | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: ContentSearchOptions) {
    this.mode = options.mode;
    this.builder = new SearchIndexBuilder({
      appConfigDir: options.appConfigDir, roots: options.roots, skipsFolder: options.skipsFolder, isClosed: () => this.closed,
    });
    this.snapshot = options.mode === SearchIndexMode.Disk ? new SearchIndexSnapshot(options.appConfigDir, options.cacheRoot) : null;
  }

  get enabled(): boolean { return this.mode !== SearchIndexMode.Off; }
  /** Still building the first time: content hits may be missing. */
  get indexing(): boolean { return this.enabled && !this.ready; }
  get fileCount(): number { return this.index.size; }

  /**
   * Starts the first build in the background (from the snapshot, in "disk" mode), after `delayMs`
   * (so the project's first page loads undisturbed) or at the first search, whichever is sooner.
   */
  start(delayMs = 0): void {
    if (!this.enabled || this.started || this.closed) return;
    if (delayMs > 0) {
      if (this.startTimer) return;
      this.startTimer = setTimeout(() => { this.startTimer = null; this.start(); }, delayMs);
      this.startTimer.unref?.();
      return;
    }
    if (this.startTimer) { clearTimeout(this.startTimer); this.startTimer = null; }
    this.started = true;
    this.track(this.initialize());
  }

  /** Resolves when the work in progress (a build, a refresh) is done. */
  async settled(): Promise<void> { while (this.work) await this.work; }

  /** Content hits for a query in the given project-relative folders ("" is the whole project). */
  search(query: string, folders: string[], limit: number): ContentHit[] {
    if (!this.enabled || query.trim().length < SearchLimits.minQueryLength) return [];
    if (!this.started) this.start();
    if (this.ready && !this.work && Date.now() - this.lastSync > SearchLimits.resyncAfterMs) this.track(this.sync());
    return this.index.query(query.trim(), folders, limit);
  }

  /** The watcher's settled burst: the named files are refreshed; an unnamed change, a full sync. */
  changed(files: string[], unknown: boolean): void {
    // Before the first build, there is nothing to update: the build reads the disk as it is then.
    if (!this.enabled || this.closed || !this.started) return;
    const previous = this.work ?? Promise.resolve();
    this.track(previous.then(() => (unknown ? this.sync() : this.builder.refresh(this.index, files).then(() => this.scheduleSave()))));
  }

  /** Stops, and saves the snapshot when it has changed ("disk" mode). */
  async close(): Promise<void> {
    this.closed = true;
    if (this.startTimer) { clearTimeout(this.startTimer); this.startTimer = null; }
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    await this.settled().catch(() => {});
    if (this.dirty) await this.save();
  }

  private async initialize(): Promise<void> {
    if (this.snapshot) await this.snapshot.load(this.index);
    await this.sync();
  }

  private async sync(): Promise<void> {
    await this.builder.sync(this.index);
    if (this.closed) return;
    this.ready = true;
    this.lastSync = Date.now();
    this.scheduleSave();
  }

  private track(work: Promise<void>): void {
    const tracked: Promise<void> = work
      .catch((error) => console.warn(`[workbench] content search: ${(error as Error).message}`))
      .finally(() => { if (this.work === tracked) this.work = null; });
    this.work = tracked;
  }

  private scheduleSave(): void {
    if (!this.snapshot || this.closed) return;
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => { this.saveTimer = null; void this.save(); }, SearchLimits.saveDelayMs);
    this.saveTimer.unref?.();
  }

  private async save(): Promise<void> {
    if (!this.snapshot) return;
    this.dirty = false;
    try { await this.snapshot.save(this.index); }
    catch (error) { console.warn(`[workbench] content search: could not save ${this.snapshot.file}: ${(error as Error).message}`); }
  }
}
