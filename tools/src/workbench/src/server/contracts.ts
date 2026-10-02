export const CORE_CONTRACT = {
  name: "core",
  description: "Static UI shell, live-reload, file browsing/navigation, concept listing, app metadata — present in every edition.",
  requires: ["appConfigDir", "root", "navigation", "exclude", "views", "rolesFile", "toolFiles", "accessLogFile", "dataFile", "notesFile", "pageAnnotationsFile", "architectureFile", "diagramFile", "layoutFile", "entityViewsFile", "appConfigPath", "packageInfo", "startupNumber", "instanceId", "uiModes", "hasManifest"] as const,
} as const;


export function pick<T extends Record<string, unknown>, K extends readonly (keyof T)[]>(source: T, keys: K): Pick<T, K[number]> {
  const result = {} as Pick<T, K[number]>;
  for (const key of keys) result[key] = source[key];
  return result;
}

