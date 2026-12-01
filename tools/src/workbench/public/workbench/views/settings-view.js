// Settings: the Workbench's own configuration (workbench.config.json) for every project it serves,
// and the open project's folder views (its workbench.json). Opened from the footer's Settings
// button (address __settings__), declared lazily in services/shell-modules.js; a view on the view
// contract (services/view-host.js): it draws inside its host only.
//
// The Workbench part (src/server/workbench-settings.ts):
//   plugins and plugin families  saved to the file, applied when the Workbench restarts; the page
//                                says so while what is saved (`saved`) differs from what runs (`running`);
//   navigation controls, views   shown or not (`display`), applied at once (services/nav-preferences.js).
// The project part (src/server/folder-views.ts): the page each tree folder opens, the built-in
// ones and the project's own, which override them; applied at once.

import { putJson, postJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { NavPreferences } from "../services/nav-preferences.js";

const API = "/api/workbench-settings";
const FOLDER_VIEWS_API = "/api/folder-views";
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
    return { title: "Settings", ready: page.load(), canReload: () => !page.dirty };
  }
}

// One open Settings page: its two parts, each with its own form, and whether either has unsaved edits.
class SettingsPage {
  constructor(host, context) {
    this.host = host;
    this.context = context;
    this.workbench = new WorkbenchSettingsForm(this);
    this.folderViews = new FolderViewsForm(this);
  }

  get dirty() { return this.workbench.dirty || this.folderViews.dirty; }

  async load() {
    this.host.innerHTML = `<p class="muted">Loading settings…</p>`;
    const [workbench, folderViews] = await Promise.allSettled([this.context.fetchJson(API), this.context.fetchJson(FOLDER_VIEWS_API)]);
    if (!this.context.isCurrent()) return;
    this.host.innerHTML = `<div class="settings-page"><section class="settings-part" data-part="workbench"></section><section class="settings-part" data-part="project"></section></div>`;
    this.workbench.show(this.host.querySelector('[data-part="workbench"]'), workbench);
    this.folderViews.show(this.host.querySelector('[data-part="project"]'), folderViews);
  }

  // api-client's errors carry the server's JSON body ({ error }) as their message.
  static message(error) {
    const text = String(error?.message || error);
    try { return JSON.parse(text).error || text; } catch { return text; }
  }
}

// The Workbench's own settings: plugins, plugin families, navigation controls, views.
class WorkbenchSettingsForm {
  constructor(page) {
    this.page = page;
    this.root = null;
    this.state = null;
    this.dirty = false;
  }

  show(root, result) {
    this.root = root;
    if (result.status === "rejected") {
      root.innerHTML = `<h2>Workbench</h2><p class="empty-state">Could not load the settings: ${escapeHtml(SettingsPage.message(result.reason))}</p>`;
      return;
    }
    this.state = result.value;
    this.render();
  }

  render() {
    const s = this.state;
    const disabled = s.canSave ? "" : " disabled";
    this.root.innerHTML = `
      <h2>Workbench</h2>
      <p class="settings-lede">For this Workbench and every project it serves, saved to
        <code>${escapeHtml(s.file)}</code>${s.exists ? "" : " (created on save)"}.</p>
      ${s.site ? `<p class="settings-note">This Workbench is a read-only site: its settings are shown, not changed here.</p>` : ""}
      <p class="settings-note settings-restart" ${s.restartNeeded ? "" : "hidden"}>Saved plugins or families differ from what is running: restart the Workbench to apply them.</p>
      <form class="settings-form">
        <fieldset class="settings-group">
          <legend>Navigation controls</legend>
          <p class="settings-help">The controls shown around the tree and at the top. Applied when you save.</p>
          ${s.navigation.map((control) => this.switchRow("navigation", control, s.display.navigation[control.key], disabled)).join("")}
        </fieldset>
        <fieldset class="settings-group">
          <legend>Views</legend>
          <p class="settings-help">A view turned off is gone with its buttons and tree entries; opened from a link, it says it is off. Applied when you save.</p>
          ${s.views.map((view) => this.switchRow("views", view, s.display.views[view.key], disabled)).join("")}
        </fieldset>
        <fieldset class="settings-group">
          <legend>Plugins</legend>
          <p class="settings-help">Applied when the Workbench restarts.</p>
          ${s.plugins.map((setting) => this.pluginRow(setting, disabled)).join("")}
        </fieldset>
        <fieldset class="settings-group">
          <legend>Plugin families</legend>
          <p class="settings-help">A family off is gone from the Workbench, client and server: its pages, panels and routes. Applied when the Workbench restarts.</p>
          ${s.families.map((family) => this.familyRow(family, disabled)).join("")}
        </fieldset>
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
  }

  // A navigation control or a view: shown or not. A family that is off draws none of it anyway.
  switchRow(group, item, value, disabled) {
    const id = `setting-${group}-${item.key}`;
    const familyOff = this.state.running.families[item.family] === false;
    return `<div class="settings-row">
      <label for="${id}" class="settings-label">${escapeHtml(item.label)}${familyOff ? ` <span class="settings-kind" title="Its plugin family is off">family off</span>` : ""}</label>
      <div class="settings-control"><input type="checkbox" id="${id}" name="${group}.${escapeHtml(item.key)}"${value ? " checked" : ""}${disabled}></div>
      <p class="settings-help">${escapeHtml(item.description)}</p>
    </div>`;
  }

  pluginRow(setting, disabled) {
    const value = this.state.saved.plugins[setting.key];
    const running = this.state.running.plugins[setting.key];
    const id = `setting-${setting.key}`;
    const control = setting.kind === "boolean"
      ? `<input type="checkbox" id="${id}" name="plugins.${escapeHtml(setting.key)}"${value ? " checked" : ""}${disabled}>`
      : `<select id="${id}" name="plugins.${escapeHtml(setting.key)}"${disabled}>${setting.choices.map((c) => `<option value="${escapeHtml(c.value)}"${c.value === value ? " selected" : ""}>${escapeHtml(c.label)}</option>`).join("")}</select>`;
    return `<div class="settings-row">
      <label for="${id}" class="settings-label">${escapeHtml(setting.label)}</label>
      <div class="settings-control">${control}${value !== running ? `<span class="settings-pending" title="Running with ${escapeHtml(WorkbenchSettingsForm.shown(setting, running))} until restart">running: ${escapeHtml(WorkbenchSettingsForm.shown(setting, running))}</span>` : ""}</div>
      <p class="settings-help">${escapeHtml(setting.description)}</p>
    </div>`;
  }

  familyRow(family, disabled) {
    const value = this.state.saved.families[family.id];
    const running = this.state.running.families[family.id];
    const id = `family-${family.id}`;
    return `<div class="settings-row">
      <label for="${id}" class="settings-label">${escapeHtml(family.label)} <span class="settings-kind">${escapeHtml(FAMILY_KIND[family.class] || family.class)}</span></label>
      <div class="settings-control"><input type="checkbox" id="${id}" name="families.${escapeHtml(family.id)}"${value ? " checked" : ""}${disabled}>${value !== running ? `<span class="settings-pending">running: ${running ? "on" : "off"}</span>` : ""}</div>
    </div>`;
  }

  // The form's values, as the server takes them: { plugins, families, navigation, views }.
  static valuesOf(form) {
    const change = { plugins: {}, families: {}, navigation: {}, views: {} };
    for (const control of form.querySelectorAll("[name]")) {
      const [group, key] = control.name.split(".");
      change[group][key] = control.type === "checkbox" ? control.checked : control.value;
    }
    return change;
  }

  async save(form) {
    const status = form.querySelector(".settings-status");
    status.textContent = "Saving…";
    try {
      this.state = await putJson(API, WorkbenchSettingsForm.valuesOf(form));
      this.dirty = false;
      NavPreferences.apply(this.state);
      if (!this.page.context.isCurrent()) return;
      this.render();
      this.root.querySelector(".settings-status").textContent = this.state.restartNeeded
        ? "Saved. Navigation and views are applied; restart the Workbench to apply plugins and families."
        : "Saved and applied.";
    } catch (error) {
      status.textContent = `Not saved: ${SettingsPage.message(error)}`;
    }
  }

  static shown(setting, value) {
    if (setting.kind === "boolean") return value ? "on" : "off";
    return setting.choices.find((c) => c.value === value)?.label ?? String(value);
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
      root.innerHTML = `<h2>This project</h2><p class="empty-state">Could not load the project's folder views: ${escapeHtml(SettingsPage.message(result.reason))}</p>`;
      return;
    }
    this.state = result.value;
    this.render();
  }

  render() {
    const s = this.state;
    const disabled = s.canSave ? "" : " disabled";
    this.root.innerHTML = `
      <h2>This project</h2>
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
