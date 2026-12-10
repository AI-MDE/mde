// Settings: the Workbench's own configuration (workbench.config.json) for every project it serves,
// and the open project's folder views (its workbench.json). Opened from the footer's Settings
// button (address __settings__), declared lazily in services/shell-modules.js; a view on the view
// contract (services/view-host.js): it draws inside its host only.
//
// Three tabs (SettingsTabs, specs/design/workbench/settings.md):
//   Navigation         the left panel: the project's navigation.yaml (NavigationFileForm);
//   Plugins and tools  the Workbench's own configuration, by component: each one's switch, settings,
//                      views and tools (WorkbenchSettingsForm, src/server/workbench-settings.ts);
//   This project       the page each tree folder opens, the built-in ones and the project's own,
//                      which override them; applied at once (src/server/folder-views.ts).

import { putJson, postJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { NavPreferences } from "../services/nav-preferences.js";
import { ToolLayout } from "../core/ui/ToolLayout.js";
import { SlotInfo } from "../core/ui/Slot.js";
import { CustomizeMode } from "../components/customize-mode.js";

const API = "/api/workbench-settings";
const FOLDER_VIEWS_API = "/api/folder-views";
const NAVIGATION_API = "/api/navigation";
// The files the page shows, relative to the project: a change to one redraws it.
const SETTINGS_FILES = /^(workbench\.json|navigation\.ya?ml|mde\.json)$/;
const FAMILY_KIND = { plugin: "Plugin", "method-plugin": "Method plugin" };

class SettingsView {
  constructor() {
    this.id = "settings";
    this.scheme = "view";
    this.ids = ["settings"];
    this.title = "Settings";
  }

  mount(host, context) {
    const page = new SettingsPage(host, context);
    // Redrawn on a live refresh only when what it shows changed (the project's workbench.json, navigation.yaml,
    // mde.json), and never over unsaved changes. Other files changing (a spec, the running application's code)
    // used to redraw it on every save.
    return { title: "Settings", ready: page.load(), canReload: (paths) => !page.dirty && (!paths || paths.some((p) => SETTINGS_FILES.test(p))) };
  }
}

// The page's tabs, each its own form.
const SettingsTab = { Navigation: "navigation", Plugins: "plugins", Project: "project" };
const TAB_LABELS = { navigation: "Navigation", plugins: "Plugins and tools", project: "This project" };
const TAB_KEY = "mde-workbench:settings-tab";

class SettingsTabs {
  constructor(page) {
    this.page = page;
    let stored = null;
    try { stored = localStorage.getItem(TAB_KEY); } catch { /* the first tab */ }
    this.active = Object.values(SettingsTab).includes(stored) ? stored : SettingsTab.Navigation;
  }

  html() {
    return `<div class="settings-tabs" role="tablist" aria-label="Settings">${Object.values(SettingsTab).map((tab) =>
      `<button type="button" role="tab" class="settings-tab" data-settings-tab="${tab}" aria-selected="${tab === this.active}">${TAB_LABELS[tab]}</button>`).join("")}</div>`;
  }

  bind(root) {
    root.querySelectorAll("[data-settings-tab]").forEach((button) => button.addEventListener("click", () => this.select(button.dataset.settingsTab)));
  }

  select(tab) {
    this.active = tab;
    try { localStorage.setItem(TAB_KEY, tab); } catch { /* not remembered */ }
    this.apply();
  }

  // Shows the active tab's panel.
  apply() {
    const host = this.page.host;
    host.querySelectorAll("[data-settings-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.settingsTab === this.active)));
    host.querySelectorAll("[data-settings-panel]").forEach((panel) => { panel.hidden = panel.dataset.settingsPanel !== this.active; });
  }
}

// One open Settings page: its tabs, its two parts, each with its own form, and whether either has unsaved edits.
class SettingsPage {
  constructor(host, context) {
    this.host = host;
    this.context = context;
    this.tabs = new SettingsTabs(this);
    this.navigationFile = new NavigationFileForm(this);
    this.workbench = new WorkbenchSettingsForm(this);
    this.folderViews = new FolderViewsForm(this);
  }

  get dirty() { return this.navigationFile.dirty || this.workbench.dirty || this.folderViews.dirty; }

  async load() {
    this.host.innerHTML = `<p class="muted">Loading settings…</p>`;
    const [navigation, workbench, folderViews] = await Promise.allSettled([this.context.fetchJson(NAVIGATION_API), this.context.fetchJson(API), this.context.fetchJson(FOLDER_VIEWS_API)]);
    if (!this.context.isCurrent()) return;
    this.host.innerHTML = `<div class="settings-page">${this.tabs.html()}
      <section class="settings-part" data-part="navigation-file" data-settings-panel="${SettingsTab.Navigation}"></section>
      <section class="settings-part" data-part="workbench" data-settings-panel="${SettingsTab.Plugins}"></section>
      <section class="settings-part" data-part="project" data-settings-panel="${SettingsTab.Project}"></section></div>`;
    this.tabs.bind(this.host);
    this.navigationFile.show(this.host.querySelector('[data-part="navigation-file"]'), navigation);
    this.workbench.show(this.host.querySelector('[data-part="workbench"]'), workbench);
    this.folderViews.show(this.host.querySelector('[data-part="project"]'), folderViews);
    this.tabs.apply();
  }

  // api-client's errors carry the server's JSON body ({ error }) as their message.
  static message(error) {
    const text = String(error?.message || error);
    try { return JSON.parse(text).error || text; } catch { return text; }
  }
}

// The Plugins and tools tab (specs/design/workbench/settings.md): each component, the core first,
// with its switch, its settings, its views and its tools, one Save. What it draws comes from the
// components' declarations (the server's `components`, from families.json) and the page's tools
// (ToolLayout.describe): nothing here names a component. Settings and families apply when saved
// (the server rebuilds each project and the page reloads; a Workbench without that hook says to
// restart while `saved` differs from `running`); views and tools apply at once. A family whose
// switch is one of its settings (AI Assist: Live, Demo, Off) shows that setting as its switch.
class WorkbenchSettingsForm {
  constructor(page) {
    this.page = page;
    this.root = null;
    this.state = null;
    this.dirty = false;
    /** Own order everywhere was asked for: every tool back in its own place on save. */
    this.ownOrder = false;
  }

  show(root, result) {
    this.root = root;
    if (result.status === "rejected") {
      root.innerHTML = `<p class="empty-state">Could not load the settings: ${escapeHtml(SettingsPage.message(result.reason))}</p>`;
      return;
    }
    this.state = result.value;
    this.render();
  }

  render() {
    const s = this.state;
    const disabled = s.canSave ? "" : " disabled";
    this.ownOrder = false;
    const tools = WorkbenchSettingsForm.toolsByFamily();
    this.root.innerHTML = `
      <p class="settings-lede">For this Workbench and every project it serves, saved to
        <code>${escapeHtml(s.file)}</code>${s.exists ? "" : " (created on save)"}.</p>
      ${s.site ? `<p class="settings-note">This Workbench is a read-only site: its settings are shown, not changed here.</p>` : ""}
      <p class="settings-note settings-restart" ${s.restartNeeded ? "" : "hidden"}>Saved settings differ from what is running: restart the Workbench to apply them.</p>
      <form class="settings-form">
        <p class="settings-help settings-panel-help">Each part of the Workbench, the core first: on or off, its settings, its views and its tools. Settings and plugins on or off apply when you save, and the page reloads; views and tools apply at once.</p>
        ${disabled ? "" : `<p class="settings-tool-actions">
          <button type="button" class="settings-tool-own" data-tool-customize>✎ Arrange on the page</button>
          <button type="button" class="settings-tool-own" data-tool-own-all>Own order everywhere</button>
          <span class="settings-help">The tools' order is arranged on the page: drag them where they are.</span></p>`}
        ${s.components.map((component) => this.componentGroup(component, tools.get(component.id) || [], disabled)).join("")}
        <div class="settings-actions">
          <button type="submit" class="settings-save"${disabled}>Save</button>
          <button type="button" class="settings-revert"${disabled}>Revert</button>
          <span class="settings-status" role="status"></span>
        </div>
      </form>`;
    const form = this.root.querySelector("form");
    form.addEventListener("input", () => { this.dirty = true; });
    form.addEventListener("submit", (event) => { event.preventDefault(); this.save(form); });
    form.querySelector(".settings-revert").addEventListener("click", () => { this.render(); this.dirty = false; });
    // Customize mode works on the page itself; this tab is drawn again when it is opened next.
    form.querySelector("[data-tool-customize]")?.addEventListener("click", () => CustomizeMode.shared?.start());
    form.querySelector("[data-tool-own-all]")?.addEventListener("click", () => {
      this.ownOrder = true;
      this.dirty = true;
      form.querySelector(".settings-status").textContent = "Every tool goes back to its own place when you save.";
    });
    this.page.tabs.apply();
  }

  // The page's tools by the family that owns them ("shell" for the core's), each with its block.
  static toolsByFamily() {
    const byFamily = new Map();
    for (const { block, tools } of ToolLayout.shared.describe(document)) {
      for (const tool of tools) {
        if (!byFamily.has(tool.family)) byFamily.set(tool.family, []);
        byFamily.get(tool.family).push({ ...tool, block });
      }
    }
    return byFamily;
  }

  // One component: its title and switch, then its settings, views and tools.
  componentGroup(component, tools, disabled) {
    const core = component.class === "core";
    const switchSetting = component.switch ? component.settings.find((setting) => setting.key === component.switch) : null;
    const settings = component.settings.filter((setting) => setting !== switchSetting);
    const kind = core ? "Core" : FAMILY_KIND[component.class] || component.class;
    const sw = core ? "" : switchSetting ? this.settingControl(switchSetting, disabled) : this.familySwitch(component, disabled);
    const parts = [
      settings.length ? `<h4 class="settings-subtitle">Settings</h4>${settings.map((setting) => this.settingRow(setting, disabled)).join("")}` : "",
      component.views.length ? `<h4 class="settings-subtitle">Views</h4>${component.views.map((view) => this.viewRow(view, disabled)).join("")}` : "",
      !component.on ? `<p class="settings-help"><em>Off: its tools are not in the page.</em></p>`
        : tools.length ? `<h4 class="settings-subtitle">Tools</h4><ul class="settings-tool-list">${tools.map((tool) => this.toolRow(tool, disabled)).join("")}</ul>` : "",
    ].join("");
    return `<fieldset class="settings-group settings-component" data-component="${escapeHtml(component.id)}">
      <legend>${escapeHtml(component.label)} <span class="settings-kind">${escapeHtml(kind)}</span></legend>
      ${sw ? `<div class="settings-row settings-component-switch"><span class="settings-label">${switchSetting ? escapeHtml(switchSetting.label) : "On"}</span><div class="settings-control">${sw}</div>${switchSetting ? `<p class="settings-help">${escapeHtml(switchSetting.description)}</p>` : ""}</div>` : ""}
      ${parts}
    </fieldset>`;
  }

  settingRow(setting, disabled) {
    return `<div class="settings-row">
      <label for="setting-${escapeHtml(setting.key)}" class="settings-label">${escapeHtml(setting.label)}</label>
      <div class="settings-control">${this.settingControl(setting, disabled)}</div>
      <p class="settings-help">${escapeHtml(setting.description)}</p>
    </div>`;
  }

  // A declared setting's control, with what runs when the saved value is not running yet.
  settingControl(setting, disabled) {
    const value = this.state.saved.plugins[setting.key];
    const running = this.state.running.plugins[setting.key];
    const id = `setting-${escapeHtml(setting.key)}`;
    const control = setting.kind === "boolean"
      ? `<input type="checkbox" id="${id}" name="plugins.${escapeHtml(setting.key)}"${value ? " checked" : ""}${disabled}>`
      : `<select id="${id}" name="plugins.${escapeHtml(setting.key)}"${disabled}>${(setting.choices || []).map((c) => `<option value="${escapeHtml(c.value)}"${c.value === value ? " selected" : ""}>${escapeHtml(c.label)}</option>`).join("")}</select>`;
    return `${control}${value !== running ? `<span class="settings-pending" title="Running with ${escapeHtml(WorkbenchSettingsForm.shown(setting, running))} until restart">running: ${escapeHtml(WorkbenchSettingsForm.shown(setting, running))}</span>` : ""}`;
  }

  familySwitch(component, disabled) {
    const value = this.state.saved.families[component.id];
    const running = this.state.running.families[component.id];
    return `<input type="checkbox" id="family-${escapeHtml(component.id)}" name="families.${escapeHtml(component.id)}" aria-label="${escapeHtml(component.label)} on"${value ? " checked" : ""}${disabled}>${value !== running ? `<span class="settings-pending">running: ${running ? "on" : "off"}</span>` : ""}`;
  }

  viewRow(view, disabled) {
    const id = `setting-views-${escapeHtml(view.key)}`;
    return `<div class="settings-row">
      <label for="${id}" class="settings-label">${escapeHtml(view.label)}</label>
      <div class="settings-control"><input type="checkbox" id="${id}" name="views.${escapeHtml(view.key)}"${this.state.display.views[view.key] !== false ? " checked" : ""}${disabled}></div>
      <p class="settings-help">${escapeHtml(view.description)}</p>
    </div>`;
  }

  toolRow(tool, disabled) {
    const id = `tool-${escapeHtml(tool.block)}-${escapeHtml(tool.id)}`;
    return `<li class="settings-tool">
      <input type="checkbox" id="${id}" data-tool-id="${escapeHtml(tool.id)}" data-tool-block="${escapeHtml(tool.block)}"${tool.hidden ? "" : " checked"}${disabled} title="Shown">
      <label for="${id}" class="settings-label">${escapeHtml(tool.label)}</label>
      <span class="settings-kind">${escapeHtml(SlotInfo[tool.block]?.label || tool.block)}</span>
    </li>`;
  }

  // The form's values, as the server takes them: { plugins, families, views, tools }. A family
  // switched by one of its settings is on unless that setting is "off": one switch, saved both ways.
  valuesOf(form) {
    const change = { plugins: {}, families: {}, views: {} };
    for (const control of form.querySelectorAll("[name]")) {
      const [group, key] = control.name.split(".");
      if (!(group in change)) continue;
      change[group][key] = control.type === "checkbox" ? control.checked : control.value;
    }
    for (const component of this.state.components.filter((c) => c.switch && c.switch in change.plugins)) {
      change.families[component.id] = change.plugins[component.switch] !== "off";
    }
    change.tools = this.toolsOf(form);
    return change;
  }

  // The tools' arrangement: the saved one, each listed tool shown or hidden as ticked; with Own
  // order everywhere, no tool keeps a position of the arrangement's.
  toolsOf(form) {
    const tools = JSON.parse(JSON.stringify(this.state.display.tools || {}));
    for (const box of form.querySelectorAll("[data-tool-id]")) {
      const block = (tools[box.dataset.toolBlock] ||= {});
      const placement = (block[box.dataset.toolId] ||= {});
      if (box.checked) delete placement.hidden; else placement.hidden = true;
    }
    for (const block of Object.keys(tools)) {
      for (const [id, placement] of Object.entries(tools[block])) {
        if (this.ownOrder) delete placement.order;
        if (!Object.keys(placement).length) delete tools[block][id];
      }
      if (!Object.keys(tools[block]).length) delete tools[block];
    }
    return tools;
  }

  async save(form) {
    const status = form.querySelector(".settings-status");
    status.textContent = "Saving…";
    try {
      this.state = await putJson(API, this.valuesOf(form));
      this.dirty = false;
      NavPreferences.apply(this.state);
      if (!this.page.context.isCurrent()) return;
      this.render();
      if (this.state.applied) {
        // Settings or families changed and the server applied them: the page reloads to take them.
        this.root.querySelector(".settings-status").textContent = "Saved and applied. Reloading the page…";
        setTimeout(() => window.location.reload(), 400);
        return;
      }
      this.root.querySelector(".settings-status").textContent = this.state.restartNeeded
        ? "Saved. Views and tools are applied; restart the Workbench to apply settings and plugins."
        : "Saved and applied.";
    } catch (error) {
      status.textContent = `Not saved: ${SettingsPage.message(error)}`;
    }
  }

  static shown(setting, value) {
    if (setting.kind === "boolean") return value ? "on" : "off";
    return (setting.choices || []).find((c) => c.value === value)?.label ?? String(value);
  }
}

// The left panel: the project's navigation.yaml (src/services/navigation/NavigationModel.ts),
// edited as text, checked by the server, saved and applied at once (the tree reloads on the file's
// change). Shows where the file in force comes from, its errors and warnings, what it shows, and
// a short reference.
class NavigationFileForm {
  constructor(page) {
    this.page = page;
    this.root = null;
    this.state = null;
    this.dirty = false;
  }

  show(root, result) {
    this.root = root;
    if (result.status === "rejected") {
      root.innerHTML = `<p class="empty-state">Could not load the navigation: ${escapeHtml(SettingsPage.message(result.reason))}</p>`;
      return;
    }
    this.state = result.value;
    this.render();
  }

  render() {
    const s = this.state;
    const disabled = s.canSave ? "" : " disabled";
    const source = {
      project: `This project's <code>${escapeHtml(s.file)}</code>.`,
      defaults: `The Workbench's default. Saving writes this project's own <code>${escapeHtml(s.file)}</code>.`,
      "workbench.json": `The tree is drawn from <code>workbench.json</code>'s own "navigation". Saving a <code>navigation.yaml</code> replaces it; this is the default to start from.`,
    }[s.source] || "";
    this.root.innerHTML = `
      <h3 class="settings-part-title">Left panel</h3>
      <p class="settings-help settings-panel-help">${source} Applied when you save.</p>
      ${s.canSave ? "" : `<p class="settings-note">This project is read-only here (editing is off, or it is a read-only clone): its navigation is shown, not changed.</p>`}
      <div class="navigation-file-problems">${NavigationFileForm.problems(s.errors, s.warnings)}</div>
      <form class="settings-form navigation-file-form">
        <textarea class="navigation-yaml" name="text" spellcheck="false" rows="${Math.min(40, Math.max(16, s.text.split("\n").length + 2))}" aria-label="navigation.yaml"${disabled}>${escapeHtml(s.text)}</textarea>
        <div class="settings-actions">
          <button type="submit" class="settings-save"${disabled}>Save</button>
          <button type="button" class="navigation-check">Check</button>
          <button type="button" class="settings-revert"${disabled}>Revert</button>
          ${s.exists ? `<button type="button" class="navigation-reset"${disabled}>Reset to the default</button>` : ""}
          <span class="settings-status" role="status"></span>
        </div>
      </form>
      ${NavigationFileForm.preview(s)}
      <details class="navigation-reference"><summary>How to write it</summary>${NavigationFileForm.reference()}</details>`;
    const form = this.root.querySelector("form");
    const text = form.querySelector("textarea");
    const status = form.querySelector(".settings-status");
    text.addEventListener("input", () => { this.dirty = true; });
    // Tab indents (two spaces) rather than leaving the box.
    text.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || e.shiftKey) return;
      e.preventDefault();
      text.setRangeText("  ", text.selectionStart, text.selectionEnd, "end");
      this.dirty = true;
    });
    form.addEventListener("submit", (e) => { e.preventDefault(); this.save(text.value, status); });
    form.querySelector(".navigation-check").addEventListener("click", () => this.check(text.value, status));
    form.querySelector(".settings-revert").addEventListener("click", () => { this.render(); this.dirty = false; });
    form.querySelector(".navigation-reset")?.addEventListener("click", () => this.reset(status));
  }

  async check(text, status) {
    status.textContent = "Checking…";
    try {
      const { errors, warnings } = await putJson(`${NAVIGATION_API}?check=1`, { text });
      this.root.querySelector(".navigation-file-problems").innerHTML = NavigationFileForm.problems(errors, warnings);
      status.textContent = errors.length ? `${errors.length} error${errors.length === 1 ? "" : "s"}` : "No errors.";
    } catch (error) { status.textContent = `Not checked: ${SettingsPage.message(error)}`; }
  }

  async save(text, status) {
    status.textContent = "Saving…";
    try {
      this.state = await putJson(NAVIGATION_API, { text });
      this.dirty = false;
      if (!this.page.context.isCurrent()) return;
      this.render();
      this.root.querySelector(".settings-status").textContent = "Saved. The left panel follows it at once while file watching is on, else when you reload.";
    } catch (error) {
      // A file with errors is not saved: its errors are listed above the editor.
      let errors = [];
      try { errors = JSON.parse(String(error?.message || "")).errors || []; } catch { /* the message alone */ }
      if (errors.length) this.root.querySelector(".navigation-file-problems").innerHTML = NavigationFileForm.problems(errors, []);
      status.textContent = `Not saved: ${SettingsPage.message(error)}`;
    }
  }

  async reset(status) {
    if (!confirm("Remove this project's navigation.yaml? The Workbench's default navigation applies again.")) return;
    try {
      const res = await fetch(NAVIGATION_API, { method: "DELETE" });
      if (!res.ok) throw new Error(await res.text());
      this.state = await res.json();
      this.dirty = false;
      this.render();
      this.root.querySelector(".settings-status").textContent = "Reset: the default navigation applies.";
    } catch (error) { status.textContent = `Not reset: ${SettingsPage.message(error)}`; }
  }

  static problems(errors = [], warnings = []) {
    if (!errors.length && !warnings.length) return "";
    return `${errors.length ? `<ul class="navigation-errors">${errors.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}</ul>` : ""}
      ${warnings.length ? `<ul class="navigation-warnings">${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}</ul>` : ""}`;
  }

  // What the file in force shows: each tab and its sections, the panel parts and the buttons.
  static preview(s) {
    if (!s.layout) return "";
    const rows = s.layout.tabs.map((tab) => {
      const shows = tab.kind === "activity" ? tab.shows : s.sections.filter((x) => x.tab === tab.id).map((x) => `${x.label} (${x.path})`);
      return `<li><strong>${escapeHtml(tab.label)}</strong>: ${shows.length ? shows.map(escapeHtml).join(", ") : "<em>nothing to show</em>"}</li>`;
    }).join("");
    return `<details class="navigation-preview" open><summary>What it shows</summary>
      <ul>${rows}
        <li><strong>Panel</strong>: ${s.layout.panel.map(escapeHtml).join(", ")}</li>
        <li><strong>Buttons</strong>: ${s.layout.buttons.map(escapeHtml).join(", ")}</li></ul></details>`;
  }

  static reference() {
    return `<ul>
      <li>Each key is a part of the panel: <code>notes:</code>, <code>find:</code>, <code>filters: [type, status]</code>, <code>tabs:</code>, <code>buttons:</code>. Leave a part out to hide it.</li>
      <li><code>tabs</code>: each <code>{ id, label, items }</code>, or one <code>folder</code>. A tab of only views and lists is an activity tab.</li>
      <li>An item has an <code>id</code>, an optional <code>label</code>, and one kind: <code>folder</code>, <code>file</code>, <code>view</code> (types, tags, graph, timeline, current, roles, notes, annotations, settings), <code>list</code> (reviews, releases, git-issues), <code>items</code> (a group), <code>link</code> or <code>concepts</code> (read, not shown yet). <code>hidden: true</code> leaves it out.</li>
      <li>A folder is a path in the project or one of <code>@specs, @app, @work, @evidence, @method, @mde-docs</code>. A folder that does not exist is not shown.</li>
      <li><code>order</code> on a folder: its subfolders and files to put first, in that order; <code>"*"</code> is the rest, so names after it come last.</li>
      <li><code>buttons</code>: the row below the tree, of <code>types, tags, graph, settings</code> (all of them when left empty).</li>
      <li>Indent with spaces. <code>[a, b]</code> and <code>{ id: x, view: y }</code> fit an item on one line. <code>#</code> starts a comment.</li>
    </ul>`;
  }
}

// The open project's folder views: the built-in ones, and the project's own, edited as rows.
class FolderViewsForm {
  constructor(page) {
    this.page = page;
    this.root = null;
    this.state = null;
    this.dirty = false;
  }

  show(root, result) {
    this.root = root;
    if (result.status === "rejected") {
      root.innerHTML = `<p class="empty-state">Could not load the project's folder views: ${escapeHtml(SettingsPage.message(result.reason))}</p>`;
      return;
    }
    this.state = result.value;
    this.render();
  }

  render() {
    const s = this.state;
    const disabled = s.canSave ? "" : " disabled";
    this.root.innerHTML = `
      <p class="settings-lede">Saved to the project's <code>${escapeHtml(s.file)}</code>${s.exists ? "" : " (created on save)"}, and applied when you save.</p>
      ${s.canSave ? "" : `<p class="settings-note">This project is read-only here (editing is off, or it is a read-only clone): its folder views are shown, not changed.</p>`}
      <form class="settings-form">
        <fieldset class="settings-group">
          <legend>Folder views</legend>
          <p class="settings-help">Clicking a folder in the tree also opens its page. Folders and pages are relative to the project; a page is a Markdown file. The project's own view for a folder replaces a built-in one.</p>
          <div class="folder-views">
            <div class="folder-views-head"><span>Folder</span><span>Page</span><span></span></div>
            <div class="folder-views-own">${s.own.map((view) => this.ownRow(view, disabled)).join("")}</div>
          </div>
          <button type="button" class="folder-views-add"${disabled}>Add a folder view</button>
          ${s.builtIn.length ? `
            <p class="settings-help folder-views-builtin-title">Built in, for every project. A built-in page is the Workbench's own: Copy to edit gives this project its own copy to change.</p>
            <div class="folder-views folder-views-builtin">
              ${s.builtIn.map((view) => this.builtInRow(view, disabled)).join("")}
            </div>` : ""}
        </fieldset>
        <div class="settings-actions">
          <button type="submit" class="settings-save"${disabled}>Save</button>
          <button type="button" class="settings-revert"${disabled}>Revert</button>
          <span class="settings-status" role="status"></span>
        </div>
      </form>`;
    const form = this.root.querySelector("form");
    const own = form.querySelector(".folder-views-own");
    form.addEventListener("input", () => { this.dirty = true; });
    form.addEventListener("submit", (event) => { event.preventDefault(); this.save(form); });
    form.querySelector(".settings-revert").addEventListener("click", () => { this.render(); this.dirty = false; });
    form.querySelector(".folder-views-add").addEventListener("click", () => this.addRow(own, ""));
    own.addEventListener("click", (event) => {
      const remove = event.target.closest(".folder-views-remove");
      if (!remove) return;
      remove.closest(".folder-views-row").remove();
      this.dirty = true;
    });
    form.querySelectorAll("[data-override]").forEach((button) => button.addEventListener("click", () => this.addRow(own, button.dataset.override)));
    form.querySelectorAll("[data-open]").forEach((button) => button.addEventListener("click", () => this.open(button.dataset.open)));
    form.querySelectorAll("[data-copy]").forEach((button) => button.addEventListener("click", () => this.copy(form, button.dataset.copy)));
  }

  // Shows the page in the document viewer, where its Edit button edits it.
  open(page) {
    if (this.page.dirty && !confirm("Leave Settings? Your unsaved changes here are lost.")) return;
    this.page.context.open(page);
  }

  // The project's own copy of a built-in page (POST /api/folder-views/copy), then opened to edit.
  async copy(form, folder) {
    if (this.dirty && !confirm("Copying saves the folder views. Your other unsaved changes to them are lost. Continue?")) return;
    const status = form.querySelector(".settings-status");
    status.textContent = "Copying…";
    try {
      const answer = await postJson(`${FOLDER_VIEWS_API}/copy`, { folder });
      this.state = answer;
      this.dirty = false;
      if (!this.page.context.isCurrent()) return;
      this.page.context.open(answer.copied);
    } catch (error) {
      status.textContent = `Not copied: ${SettingsPage.message(error)}`;
    }
  }

  ownRow(view, disabled) {
    return `<div class="folder-views-row">
      <input type="text" class="folder-views-folder" value="${escapeHtml(view.folder)}" placeholder="specs/requirements" aria-label="Folder"${disabled}>
      <input type="text" class="folder-views-page" value="${escapeHtml(view.page)}" placeholder="views/requirements.md" aria-label="Page"${disabled}>
      <span class="folder-views-notes">
        ${view.overrides ? `<span class="settings-kind" title="Replaces the built-in view for this folder">replaces built-in</span>` : ""}
        ${view.missing ? `<span class="settings-pending" title="The folder or the page does not exist: the tree ignores it">not found</span>` : ""}
        ${view.page && !view.missing ? `<button type="button" data-open="${escapeHtml(view.page)}" title="View this page; edit it with the viewer's Edit button">Open</button>` : ""}
        <button type="button" class="folder-views-remove" title="Remove this folder view"${disabled}>Remove</button>
      </span>
    </div>`;
  }

  builtInRow(view, disabled) {
    return `<div class="folder-views-row">
      <code>${escapeHtml(view.folder)}</code>
      <code class="folder-views-builtin-page" title="${escapeHtml(view.page)}">${escapeHtml(view.page.split("/").pop())}</code>
      <span class="folder-views-notes">
        ${view.missing ? "" : `<button type="button" data-open="${escapeHtml(view.page)}" title="View the built-in page">Open</button>`}
        ${view.overridden ? `<span class="settings-kind">replaced by the project's</span>`
          : `${view.missing ? "" : `<button type="button" data-copy="${escapeHtml(view.folder)}" title="Copy this page into the project's views/, use the copy for this folder, and open it to edit (the built-in page is shared by every project)"${disabled}>Copy to edit</button>`}
             <button type="button" data-override="${escapeHtml(view.folder)}" title="Give this folder another page of the project's own"${disabled}>Replace</button>`}
      </span>
    </div>`;
  }

  // A new row of the project's own, for this folder (empty: one to fill in).
  addRow(own, folder) {
    own.insertAdjacentHTML("beforeend", this.ownRow({ folder, page: "" }, ""));
    const row = own.lastElementChild;
    (folder ? row.querySelector(".folder-views-page") : row.querySelector(".folder-views-folder")).focus();
    this.dirty = true;
  }

  // The rows as the server takes them: { views: { <folder>: <page> } }; a row left empty is skipped.
  static valuesOf(form) {
    const views = {};
    for (const row of form.querySelectorAll(".folder-views-own .folder-views-row")) {
      const folder = row.querySelector(".folder-views-folder").value.trim();
      const page = row.querySelector(".folder-views-page").value.trim();
      if (!folder && !page) continue;
      views[folder] = page;
    }
    return { views };
  }

  async save(form) {
    const status = form.querySelector(".settings-status");
    status.textContent = "Saving…";
    try {
      this.state = await putJson(FOLDER_VIEWS_API, FolderViewsForm.valuesOf(form));
      this.dirty = false;
      if (!this.page.context.isCurrent()) return;
      this.render();
      this.root.querySelector(".settings-status").textContent = "Saved. The tree uses them at once while file watching is on, else when you reload the page.";
    } catch (error) {
      status.textContent = `Not saved: ${SettingsPage.message(error)}`;
    }
  }
}

export const VIEWS = [new SettingsView()];
