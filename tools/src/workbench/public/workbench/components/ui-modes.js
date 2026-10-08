// Server-configured UI modes applied as <body> data-* attributes, plus the manifest-table
// filter/sort helpers — extracted from app.js.

import { getJson } from "../services/api-client.js";

// App-level modes to manage buttons and tabs: three server-configured
// booleans (specMode/dataMode/designEditorMode, see main.js's uiModes) applied as data-* attrs
// on <body> so CSS hides the gated elements declaratively (see style.css's [data-*-mode="off"]
// rules) instead of each button/tab site re-checking a flag in its own render code — also avoids
// re-introducing the [hidden]-vs-class-display specificity trap this codebase keeps hitting,
// since these are plain attribute-selector CSS rules with no competing JS-set `hidden` property.
async function applyUiModes() {
  let modes;
  try { modes = await getJson("/api/ui-modes"); } catch { return; }
  document.body.dataset.specMode = modes.specMode === false ? "off" : "on";
  document.body.dataset.dataMode = modes.dataMode === false ? "off" : "on";
  document.body.dataset.designEditorMode = modes.designEditorMode === false ? "off" : "on";
  // The Workbench's plugins (its workbench.config.json): edit, changedFiles (watch), aiAssist.
  document.body.dataset.editMode = modes.edit === false ? "off" : "on";
  document.body.dataset.watchMode = modes.watch === false ? "off" : "on";
  document.body.dataset.aiAssist = modes.aiAssist || "live";
}

function filterManifestTable(input) {
  const table = input.closest('.manifest-table-view')?.querySelector('table');
  if (!table) return;
  const q = input.value.toLowerCase();
  table.querySelectorAll('tbody tr').forEach((row) => {
    row.style.display = row.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

function sortManifestTable(header) {
  const table = header.closest('table');
  const index = Array.from(header.parentElement.children).indexOf(header);
  const tbody = table.querySelector('tbody');
  const rows = Array.from(tbody.querySelectorAll('tr'));
  const asc = header.dataset.sortDirection !== 'asc';
  rows.sort((a, b) => {
    const av = a.children[index]?.textContent || '';
    const bv = b.children[index]?.textContent || '';
    return asc ? av.localeCompare(bv, undefined, { numeric: true }) : bv.localeCompare(av, undefined, { numeric: true });
  });
  table.querySelectorAll('th').forEach((th) => delete th.dataset.sortDirection);
  header.dataset.sortDirection = asc ? 'asc' : 'desc';
  rows.forEach((row) => tbody.appendChild(row));
}

export { applyUiModes, filterManifestTable, sortManifestTable };
