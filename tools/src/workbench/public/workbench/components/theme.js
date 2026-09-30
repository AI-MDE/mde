// Theme (Light/Dark/System/OKF) — a data-theme attribute on <html> drives the CSS custom-property
// overrides in style.css. "system" means no explicit attribute at all, so the
// prefers-color-scheme media query takes over. An inline script in <head> (index.html) applies
// the stored preference before first paint to avoid a flash of the wrong theme; this just wires
// the select control and keeps it in sync afterward. Fully self-contained: no dependencies on
// any other module or app.js callback.
// The OKF option follows the npm okf-viewer: pale teal navigation and a flat reading surface.
// Its presentation is isolated in themes/okf.css; existing navigation controls remain shared.
const THEME_KEY = "mde-workbench:theme";
const EXPLICIT_THEMES = ["light", "dark", "okf"];

function getStoredTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return EXPLICIT_THEMES.includes(t) ? t : "system";
  } catch (_) {
    return "system";
  }
}

function applyTheme(theme) {
  if (EXPLICIT_THEMES.includes(theme)) {
    document.documentElement.setAttribute("data-theme", theme);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

function setTheme(theme) {
  const normalized = EXPLICIT_THEMES.includes(theme) ? theme : "system";
  try {
    localStorage.setItem(THEME_KEY, normalized);
  } catch (_) { /* storage unavailable; ignore */ }
  applyTheme(normalized);
}

export function initThemeToggle() {
  const select = document.getElementById("themeToggle");
  const stored = getStoredTheme();
  applyTheme(stored); // re-assert in case the inline head script couldn't run for some reason
  if (!select) return;
  select.value = stored;
  select.addEventListener("change", () => setTheme(select.value));
}
