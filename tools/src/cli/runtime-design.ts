// The design as the MDE runtime will judge it when the application starts (@omnibuilder/runtime's HttpApi): the
// capability designs against the design schema (loadModel), the UI definition against ui.schema.json (UiDefinition),
// and the access control against access-control.schema.json. A design that fails here can't start, whatever else
// passed: `mde verify` reports it during the design (a Design Goal "verified" a ui.json the runtime refused), and
// `mde prepare` stops at its design step with the reasons instead of a dry run that never becomes healthy.
import fs from "node:fs";
import path from "node:path";
import { loadModel, hasModel, modelFolder, ModelError, UiDefinition, RuntimeSchemas, RuntimeSchema } from "@omnibuilder/runtime/meta";

export type RuntimeDesignResult = { checked: string[]; problems: string[] };

export class RuntimeDesign {
  readonly #specs: string;

  constructor(specsDir: string) {
    this.#specs = specsDir;
  }

  /** Whether there is a design to judge: a capability design, a ui.json, or a page's file. */
  get present(): boolean {
    return hasModel(this.#specs) || fs.existsSync(this.#uiFile) || fs.existsSync(path.join(modelFolder(this.#specs), "pages"));
  }

  /** Every problem the runtime would refuse to start with, each naming its file; what was checked. */
  check(): RuntimeDesignResult {
    const checked: string[] = [], problems: string[] = [];
    let model: any = null;
    if (hasModel(this.#specs)) {
      checked.push("capability designs");
      try { model = loadModel(this.#specs); } catch (error) { problems.push(...RuntimeDesign.#problemsOf(error)); }
    }
    if (fs.existsSync(this.#uiFile) || fs.existsSync(path.join(modelFolder(this.#specs), "pages"))) {
      checked.push("ui.json and the pages' files");
      if (model) {
        try { UiDefinition.load(this.#specs, model.entities, [...(model.roles?.keys?.() ?? [])], Object.fromEntries(model.pages ?? new Map()) as never); }
        catch (error) { problems.push(...RuntimeDesign.#problemsOf(error)); }
      } else if (!problems.length) {
        problems.push(`${this.#uiFile}: can't be checked without a capability design (specs/design/capabilities/*/design.json)`);
      }
    }
    const authorization = path.join(modelFolder(this.#specs), "authorization.json");
    if (fs.existsSync(authorization)) {
      checked.push("authorization.json");
      try {
        const found = RuntimeSchemas.validate(RuntimeSchema.AccessControl, JSON.parse(fs.readFileSync(authorization, "utf8")));
        problems.push(...found.map((p: string) => `${authorization}: ${p || "(the access control)"}`));
      } catch (error) { problems.push(`${authorization}: ${(error as Error).message}`); }
    }
    return { checked, problems };
  }

  get #uiFile() { return path.join(modelFolder(this.#specs), "ui.json"); }

  static #problemsOf(error: unknown): string[] {
    if (error instanceof ModelError || Array.isArray((error as { problems?: unknown }).problems)) return [...((error as { problems: string[] }).problems)];
    return [(error as Error).message];
  }
}
