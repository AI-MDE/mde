// The Evidence area's raw tool output (logs, coverage files, JSON) stays out of the tree unless the
// viewer asks for it: the Evidence dashboard's "Show raw tool output" checkbox, remembered in this
// browser. The tree hides it by CSS (style.css, body:not(.show-evidence-raw)).
const KEY = "mde-workbench:show-evidence-raw";
const shown = () => { try { return localStorage.getItem(KEY) === "1"; } catch (_) { return false; } };

function apply(on) {
  document.body.classList.toggle("show-evidence-raw", on);
}

/** Once, at startup: the remembered choice, and the checkbox's change. */
export function initEvidenceRaw() {
  apply(shown());
  document.addEventListener("change", (event) => {
    const box = event.target.closest?.("[data-evidence-raw-toggle]");
    if (!box) return;
    try { localStorage.setItem(KEY, box.checked ? "1" : "0"); } catch (_) {}
    apply(box.checked);
  });
}

/** After a page renders: its checkbox, if it has one, shows the current choice. */
export function syncEvidenceRawToggle(root) {
  root?.querySelectorAll?.("[data-evidence-raw-toggle]").forEach((box) => { box.checked = shown(); });
}
