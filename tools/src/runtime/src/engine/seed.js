import fs from "node:fs";

// Loads seed records into the store. The runtime's own form is `{ "<Entity>": [ records ] }` with
// an optional `$patch`. A seed written for an application's own backend usually differs, so the
// common variations are accepted rather than refused: notes (keys starting with "_", or values
// that are not lists) are skipped; a key names its entity in any spelling ("Employee",
// "employees", "leave_requests", "leave-requests"); a field may be written as the column the design
// stores it in, in any spelling (`client_id` or `clientId` for a relationship stored in client_id);
// a reference may be written as `<name>Id` or `<name>_id`; an enum or state value matches its declared value whatever its case ("active" for
// "Active"). A key that names no entity (a table only the application's backend has) is skipped
// with a warning. Records are created in the seed's order, so a referenced record comes first.
const flat = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

function entityFor(key, names) {
  const k = flat(key);
  return names.find((n) => flat(n) === k)
    ?? names.find((n) => flat(n) + "s" === k || flat(n) + "es" === k || flat(n).replace(/y$/, "ies") === k)
    ?? null;
}

function adapt(entity, record) {
  const out = {};
  for (const [field, value] of Object.entries(record)) {
    let name = field;
    if (!(name in entity.attributes)) {
      const base = field.replace(/(_id|Id)$/, "");
      const byColumn = Object.keys(entity.attributes).find((a) => entity.attributes[a].column && flat(entity.attributes[a].column) === flat(field));
      if (byColumn) name = byColumn; // clientId -> deliversWorkFor, stored in client_id
      else if (base !== field && entity.attributes[base]?.type === "reference") name = base; // employeeId -> employee
      else continue; // a field the entity does not declare (a backend-only column)
    }
    const spec = entity.attributes[name];
    let v = value;
    const values = spec?.values;
    if (typeof v === "string" && Array.isArray(values) && !values.includes(v)) {
      const match = values.find((x) => String(x).toLowerCase() === v.toLowerCase());
      if (match) v = match;
    }
    out[name] = v;
  }
  return out;
}

// Loads the seed through the engine, as the system (no authorization), each record checked like
// any other create. Returns how many records were loaded.
export async function loadSeed(engine, file) {
  const seed = JSON.parse(fs.readFileSync(file, "utf8"));
  const names = [...engine.entities.keys()];
  const skipped = [], rejected = [];
  let loaded = 0;
  for (const [key, records] of Object.entries(seed)) {
    if (key === "$patch" || key.startsWith("_") || !Array.isArray(records)) continue;
    const name = entityFor(key, names);
    if (!name) { skipped.push(key); continue; }
    const entity = engine.entities.get(name);
    // A record the model refuses (a required field missing, a bad reference) is skipped with a
    // warning, so one bad record does not stop every entity's data from loading.
    for (const record of records) {
      try { await engine.create(name, adapt(entity, record)); loaded++; }
      catch (error) { rejected.push(`${name} ${record?.id ?? JSON.stringify(record).slice(0, 60)}: ${error.message}`); }
    }
  }
  for (const [key, patches] of Object.entries(seed.$patch ?? {})) {
    const name = entityFor(key, names) ?? key;
    for (const patch of patches) await engine.update(name, patch.id, patch.data);
  }
  if (rejected.length) console.warn(`[seed] skipped ${rejected.length} record${rejected.length === 1 ? "" : "s"} the model refuses (${file}):\n  ${rejected.slice(0, 20).join("\n  ")}${rejected.length > 20 ? `\n  … and ${rejected.length - 20} more` : ""}`);
  if (skipped.length) console.warn(`[seed] skipped ${skipped.map((k) => `"${k}"`).join(", ")}: no entity of that name (${file})`);
  return loaded;
}
