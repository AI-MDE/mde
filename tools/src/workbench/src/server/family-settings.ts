// The settings the families declare (families.json "settings", specs/design/workbench/settings.md):
// the core reads, checks and saves them without naming any. Each is a value of the Workbench's
// configuration file under "plugins": { "<key>": value }, its kind and choices as declared, its
// default when absent, and its site-preset value on a read-only site.
import { FamilyManifest, type FamilyDefinition, type SettingDeclaration } from "./families.ts";

export type SettingValue = boolean | string;

export class DeclaredSettings {
  private readonly manifest: FamilyManifest;

  constructor(manifest: FamilyManifest) { this.manifest = manifest; }

  /** Every declared setting, with its family, in the manifest's order. */
  all(): { family: FamilyDefinition; setting: SettingDeclaration }[] { return this.manifest.allSettings(); }

  get(key: string): SettingDeclaration | undefined { return this.all().find(({ setting }) => setting.key === key)?.setting; }

  /**
   * The configuration's values: each declared setting's, checked, its default when absent; on a
   * site, every setting's site value. A key no family declares is left out (an older file's).
   * Throws on a value its declaration does not allow.
   */
  valuesFrom(given: unknown, site: boolean): Record<string, SettingValue> {
    const raw = given && typeof given === "object" && !Array.isArray(given) ? given as Record<string, unknown> : {};
    const values: Record<string, SettingValue> = {};
    for (const { setting } of this.all()) {
      if (site) { values[setting.key] = setting.site ?? setting.default; continue; }
      const value = raw[setting.key];
      if (value === undefined) { values[setting.key] = setting.default; continue; }
      DeclaredSettings.checkValue(setting, value);
      values[setting.key] = value as SettingValue;
    }
    return values;
  }

  /** A change from the Settings page: every key declared, every value allowed; else an Error with status 400. */
  check(change: unknown): Record<string, SettingValue> {
    if (change === undefined) return {};
    if (!change || typeof change !== "object" || Array.isArray(change)) throw DeclaredSettings.bad("Send the settings as { <key>: value }.");
    for (const [key, value] of Object.entries(change as Record<string, unknown>)) {
      const setting = this.get(key);
      if (!setting) throw DeclaredSettings.bad(`Not a Workbench setting: ${key}`);
      try { DeclaredSettings.checkValue(setting, value); }
      catch (error) { throw DeclaredSettings.bad((error as Error).message); }
    }
    return change as Record<string, SettingValue>;
  }

  /** Whether a switch setting's value switches its family off. */
  static isOff(value: unknown): boolean { return value === "off" || value === false; }

  /** The value a switch setting takes when its family is off. */
  offValue(key: string): SettingValue {
    const setting = this.get(key);
    return setting?.kind === "choice" && setting.choices?.some((c) => c.value === "off") ? "off" : false;
  }

  private static checkValue(setting: SettingDeclaration, value: unknown) {
    if (setting.kind === "boolean") {
      if (typeof value !== "boolean") throw new Error(`plugins.${setting.key} must be true or false, not ${JSON.stringify(value)}.`);
      return;
    }
    const choices = (setting.choices || []).map((c) => c.value);
    if (choices.includes(value as string)) return;
    const quoted = choices.map((c) => JSON.stringify(c));
    const list = quoted.length > 1 ? `${quoted.slice(0, -1).join(", ")} or ${quoted[quoted.length - 1]}` : quoted.join("");
    throw new Error(`plugins.${setting.key} must be ${list}, not ${JSON.stringify(value)}.`);
  }

  private static bad(message: string) { return Object.assign(new Error(message), { status: 400 }); }
}
