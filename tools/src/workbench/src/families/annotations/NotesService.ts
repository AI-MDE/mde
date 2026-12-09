// Notes: CRUD for /notes, reviewer questions, comments and flags targeting a thing by name (an
// entity, a use case), not a rendered page or element (PageAnnotationsService does that). A note
// is a request about knowledge, not knowledge itself: it lives in its own store (the notes file,
// JsonLinesStore), never in the artifact it targets.
import type { JsonLinesStore } from "./JsonLinesStore.ts";

export interface Note {
  id: string;
  target: string;
  text: string;
  status: "Open" | "Resolved";
  createdAt: string;
}

export class NotesService {
  private readonly store: JsonLinesStore<Note>;
  private readonly notes: Note[];

  constructor(store: JsonLinesStore<Note>) {
    this.store = store;
    this.notes = store.load();
  }

  list(target?: string): Note[] {
    return target ? this.notes.filter(n => n.target === target) : this.notes;
  }

  create(data: { target?: string; text?: string }): Note {
    if (!data.target || !data.text?.trim()) throw badRequest("Target and note text are required");
    const note: Note = { id: crypto.randomUUID(), target: data.target, text: data.text.trim(), status: "Open", createdAt: new Date().toISOString() };
    this.notes.push(note);
    this.store.save(this.notes);
    return note;
  }

  update(id: string, data: { text?: string; target?: string; status?: string }): Note {
    const note = this.notes.find(n => n.id === id);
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
    this.store.save(this.notes);
    return note;
  }

  remove(id: string): void {
    const index = this.notes.findIndex(n => n.id === id);
    if (index < 0) throw notFound("Note not found");
    this.notes.splice(index, 1);
    this.store.save(this.notes);
  }
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }
function notFound(message: string) { return Object.assign(new Error(message), { status: 404 }); }
