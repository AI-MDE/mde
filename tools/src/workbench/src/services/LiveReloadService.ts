// LiveReloadService: watches the app's folder for changes and pushes "changed"/"rebuilt" events
// to every connected browser tab over SSE (GET /api/events), so the tree and open document stay
// current without polling. Extracted unchanged from routes.js's module-scope SSE state/
// watchers. One fs.watch per appConfigDir shared across every connected browser tab (not one per
// request), broadcasting "changed"/"rebuilt" events over each tab's own long-lived
// GET /api/events response. A heartbeat comment line keeps idle connections from being
// dropped by an intermediary (which otherwise reads as a dead connection and triggers the
// client's reconnect loop — each reconnect's own handshake message was the real cause of an
// earlier "flicker" bug, not polling).
import fs from "node:fs";
import path from "node:path";
import type { ServerResponse } from "node:http";

export class LiveReloadService {
  private readonly clients = new Set<ServerResponse>();
  private heartbeats = new Map<ServerResponse, ReturnType<typeof setInterval>>();
  private watcherStarted = false;
  private version = 0;
  // True only for the very first SSE connection this process ever serves — the client's own
  // init() guard on {initial: true} only matters before that first successful init, so every
  // later reconnect must NOT claim initial:true (that used to make every reconnect look like a
  // real rebuild and trigger a full tree+view reload).
  private firstConnectionSent = false;
  // Held so close() can actually stop the watcher — a long-running Workbench process never
  // needs this (the watcher lives for the process's whole lifetime by design), but a short-lived
  // process that creates several LiveReloadServices in sequence (e.g. an e2e test booting one
  // real server per test) otherwise leaks one permanent fs.watch handle per instance, each of
  // which keeps that process's event loop alive forever — this is what an actual multi-hour test
  // hang traced back to.
  private fsWatcher: fs.FSWatcher | null = null;
  private pendingTimers = new Set<ReturnType<typeof setTimeout>>();

  private broadcast(payload: unknown) {
    const data = `data: ${JSON.stringify(payload)}\n\n`;
    for (const res of this.clients) {
      try { res.write(data); } catch { this.clients.delete(res); }
    }
  }

  // ownWriteTargets: absolute paths the server itself writes to (the access log, data file,
  // notes, etc.) — watching these creates a feedback loop, since writing them triggers a
  // "changed" broadcast, which makes the client refetch, which writes the access log again.
  // onAppConfigChange fires synchronously (before the debounced broadcast) when app.json
  // itself changed, so the caller can re-read just its "navigation" key live.
  startWatching(appConfigDir: string, ownWriteTargets: (string | undefined)[] = [], appConfigPath: string | null = null, onAppConfigChange: (() => void) | null = null, onKnowledgeChange: (() => void) | null = null) {
    if (this.watcherStarted) return;
    this.watcherStarted = true;
    const excluded = new Set(ownWriteTargets.filter(Boolean) as string[]);
    // Debounced per-path: an editor's save can fire several fs events for one logical write —
    // coalesce to one "changed" broadcast per path.
    const pending = new Map<string, ReturnType<typeof setTimeout>>();
    const onChange = (absPath: string) => {
      if (!absPath || excluded.has(absPath)) return;
      onKnowledgeChange?.();
      if (absPath === appConfigPath) onAppConfigChange?.();
      if (pending.has(absPath)) { const previous = pending.get(absPath)!; clearTimeout(previous); this.pendingTimers.delete(previous); }
      const timer = setTimeout(() => {
        pending.delete(absPath);
        this.pendingTimers.delete(timer);
        this.version++;
        const relPath = path.relative(appConfigDir, absPath).split(path.sep).join("/");
        this.broadcast({ type: "changed", path: relPath });
        this.broadcast({ type: "rebuilt", version: this.version, initial: false });
      }, 300);
      pending.set(absPath, timer);
      this.pendingTimers.add(timer);
    };
    try {
      this.fsWatcher = fs.watch(appConfigDir, { recursive: true }, (_event, filename) => {
        if (!filename || filename.split(/[\\/]/).some((seg) => seg.startsWith("."))) return;
        onChange(path.join(appConfigDir, filename));
      });
    } catch { /* recursive watch unsupported on this platform — SSE just won't fire, not fatal */ }
  }

  // Stops the fs.watch handle and any in-flight debounce timers, and drops every currently
  // connected SSE client without writing to them (the underlying HTTP server is assumed to be
  // shutting down too). A long-running Workbench process never calls this; it exists for
  // short-lived processes — tests, primarily — that construct more than one of these in the
  // same process and need each one to release its handle so the process can actually exit.
  close() {
    this.fsWatcher?.close();
    this.fsWatcher = null;
    for (const timer of this.pendingTimers) clearTimeout(timer);
    this.pendingTimers.clear();
    for (const timer of this.heartbeats.values()) clearInterval(timer);
    this.heartbeats.clear();
    for (const res of this.clients) res.end();
    this.clients.clear();
    this.watcherStarted = false;
  }

  connect(res: ServerResponse) {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "connection": "keep-alive" });
    const initial = !this.firstConnectionSent;
    this.firstConnectionSent = true;
    res.write(`data: ${JSON.stringify({ type: "rebuilt", version: this.version, initial })}\n\n`);
    this.clients.add(res);
    const heartbeat = setInterval(() => {
      try { res.write(": heartbeat\n\n"); } catch { clearInterval(heartbeat); }
    }, 20000);
    this.heartbeats.set(res, heartbeat);
    return () => { clearInterval(heartbeat); this.heartbeats.delete(res); this.clients.delete(res); };
  }
}
