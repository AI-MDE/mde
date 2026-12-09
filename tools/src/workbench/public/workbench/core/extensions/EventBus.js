// The shell's events (WorkbenchEvent.js): a component subscribes; the shell publishes. A failing
// handler is reported and does not stop the others.
export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this.handlers = new Map();
  }

  /** Calls `handler(payload)` on each `event`; returns the function that unsubscribes it. */
  on(event, handler) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event).add(handler);
    return () => this.handlers.get(event)?.delete(handler);
  }

  /** Publishes `event` to its handlers, in subscription order. */
  emit(event, payload = {}) {
    for (const handler of [...(this.handlers.get(event) || [])]) {
      try { handler(payload); } catch (error) { console.error(`[workbench] a handler of ${event} failed:`, error); }
    }
  }
}
