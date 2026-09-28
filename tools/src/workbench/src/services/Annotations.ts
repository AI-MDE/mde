// Annotations: CRUD for /notes — reviewer questions/comments/flags targeting an entity or use
// case by name (not a rendered page/element; see PageAnnotationsService for that). Extracted
// from routes.js's inline /notes handlers — the WP-owned Annotations service named in the
// Workbench Architecture ("Server interaction", "Annotations, proposals, and knowledge").
// An annotation here is a request about knowledge (a review comment, a question, a flag), not
// knowledge itself: it lives in its own store (ctx.notes / app.json's design.notes file), never
// written into the entity/use-case artifact it targets. Promoting one into an actual knowledge
// change is a separate act this service does not perform.

interface Note {
  id: string;
  target: string;
  text: string;
  status: "Open" | "Resolved";
  createdAt: string;
}

interface AnnotationsContext {
  notes: Note[];
  saveNotes(): void;
}

export class Annotations {
  private readonly context: AnnotationsContext;
  constructor(context: AnnotationsContext) { this.context = context; }

  list(target?: string): Note[] {
    return target ? this.context.notes.filter(n => n.target === target) : this.context.notes;
  }

  create(data: { target?: string; text?: string }): Note {
    if (!data.target || !data.text?.trim()) throw badRequest("Target and note text are required");
    const note: Note = { id: crypto.randomUUID(), target: data.target, text: data.text.trim(), status: "Open", createdAt: new Date().toISOString() };
    this.context.notes.push(note);
    this.context.saveNotes();
    return note;
  }

  update(id: string, data: { text?: string; target?: string; status?: string }): Note {
    const note = this.context.notes.find(n => n.id === id);
    if (!note) throw notFound("Note not found");
    if (data.text !== undefined) {
      if (!data.text?.trim()) throw badRequest("Note text is required");
      note.text = data.text.trim();
    }
    if (data.target !== undefined) {
      if (!data.target) throw badRequest("Target is required");
      note.target = data.target;
    }
    if (data.status !== undefined) {
      if (!["Open", "Resolved"].includes(data.status)) throw badRequest("Status must be Open or Resolved");
      note.status = data.status as Note["status"];
    }
    this.context.saveNotes();
    return note;
  }

  remove(id: string): void {
    const index = this.context.notes.findIndex(n => n.id === id);
    if (index < 0) throw notFound("Note not found");
    this.context.notes.splice(index, 1);
    this.context.saveNotes();
  }
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }
function notFound(message: string) { return Object.assign(new Error(message), { status: 404 }); }
