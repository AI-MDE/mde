import fs from "node:fs";
import path from "node:path";

export function loadNotes(notesFile) {
  // No notes file yet (a new app) means no notes; saveNotes creates it on first write.
  if (!fs.existsSync(notesFile)) return [];
  return fs.readFileSync(notesFile, "utf8").split(/\r?\n/).filter(line => line.trim()).map((line, index) => {
    try { return JSON.parse(line); } catch { throw new Error(`Invalid note JSON on line ${index + 1}: ${notesFile}`); }
  });
}

export function saveNotes(notesFile, notes) {
  fs.mkdirSync(path.dirname(notesFile), { recursive: true });
  fs.writeFileSync(notesFile, notes.map(note => JSON.stringify(note)).join("\n"));
}
