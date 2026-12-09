// The family server plugins the core dispatcher offers requests to, in order. This is the one
// place that knows which families have a server plugin before the model loads; the core
// dispatcher (dispatch.ts) knows only this list. A family switched off (workbench.config.json's
// "families") is not built at all, so its routes answer as any unknown path does. The families'
// paths are disjoint (/ai/*, /api/reviews*, /api/vcs/*, /api/app-run*, /api/annotation*), so the
// order is for predictability, not correctness. All of them are tried before the core's navigation
// and file routes.
import type { ServerExtensions } from "../../core/server/extensions/ServerExtensions.ts";
import type { CoreServices, FamilyServerPlugin } from "./server-plugin.ts";
import { FamilyId, type FamilySwitches } from "../families.ts";
import { AiAssistServerPlugin } from "./ai-assist.ts";
import { ReviewServerPlugin } from "./review.ts";
import { RunningAppServerPlugin } from "./running-app.ts";
import { AnnotationsServerPlugin } from "../../families/annotations/AnnotationsServerPlugin.ts";

// Each family that has a server plugin, and how to build it, in the order requests are offered.
const FAMILY_SERVER_PLUGINS: readonly { family: FamilyId; build: (core: CoreServices) => FamilyServerPlugin }[] = [
  { family: FamilyId.AiAssist, build: (core) => new AiAssistServerPlugin(core) },
  { family: FamilyId.Review, build: (core) => new ReviewServerPlugin(core) },
  { family: FamilyId.RunningApp, build: (core) => new RunningAppServerPlugin(core) },
  { family: FamilyId.Annotations, build: (core) => new AnnotationsServerPlugin(core) },
];

export class FamilyServerPlugins {
  readonly plugins: readonly FamilyServerPlugin[];

  constructor(core: CoreServices, switches: FamilySwitches) {
    this.plugins = FAMILY_SERVER_PLUGINS.filter((entry) => switches.isOn(entry.family)).map((entry) => entry.build(core));
  }

  // The running application's plugin, kept addressable for the composition root's callers
  // (dispatch.ts exposes its AppRunService as before); null when the family is off.
  get runningApp(): RunningAppServerPlugin | null {
    return (this.plugins.find((plugin) => plugin instanceof RunningAppServerPlugin) as RunningAppServerPlugin | undefined) ?? null;
  }

  // Registers each plugin's routes at the core's routes extension point, in this list's order.
  registerInto(extensions: ServerExtensions): void {
    for (const plugin of this.plugins) {
      extensions.routes.register(plugin.family, plugin);
      plugin.contribute?.(extensions);
    }
  }
}
