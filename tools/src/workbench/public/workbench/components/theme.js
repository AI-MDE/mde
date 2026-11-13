// Theme (Light/Dark/System/OKF/Review/Garden) — a data-theme attribute on <html> drives the CSS custom-property
// overrides in style.css. "system" means no explicit attribute at all, so the
// prefers-color-scheme media query takes over. An inline script in <head> (index.html) applies
// the stored preference before first paint to avoid a flash of the wrong theme; this just wires
// the select control and keeps it in sync afterward. Fully self-contained: no dependencies on
// any other module or app.js callback.
// The OKF option follows the npm okf-viewer: pale teal navigation and a flat reading surface.
// Its presentation is isolated in themes/okf.css; existing navigation controls remain shared.
const THEME_KEY = "mde-workbench:theme";
// Review: a reading theme for reviews (themes/review.css); a review link applies it for the session.
// Garden: a light reading surface after Quartz (themes/garden.css), with its own typefaces.
const EXPLICIT_THEMES = ["light", "dark", "okf", "review", "garden"];

// Typefaces a theme needs, loaded the first time it is applied (index.html's head script loads
// Garden's before first paint when it is the stored theme). Offline, the fallback faces apply.
const THEME_FONTS = {
  garden: "https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;600;700&family=Source+Sans+3:ital,wght@0,400;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;600&display=swap",
};

function ensureThemeFonts(theme) {
  const href = THEME_FONTS[theme];
  const id = `${theme}Fonts`;
  if (!href || document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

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
    ensureThemeFonts(theme);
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

// A theme for this session only (a review link's theme=review): shown and applied, not saved,
// so the person's own choice comes back next time.
export function applySessionTheme(theme) {
  if (!EXPLICIT_THEMES.includes(theme)) return;
  applyTheme(theme);
  const select = document.getElementById("themeToggle");
  if (select) select.value = theme;
}

// Ends a session theme (closing the review a link opened): the person's own choice comes back.
export function restoreStoredTheme() {
  const stored = getStoredTheme();
  applyTheme(stored);
  const select = document.getElementById("themeToggle");
  if (select) select.value = stored;
}
