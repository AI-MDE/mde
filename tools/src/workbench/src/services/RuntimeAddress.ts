// Where a project's application runs, as the runtime and `mde runtime` decide it: its .env's MDE_RUNTIME_URL, else
// MDE_RUNTIME_PORT on 127.0.0.1, else the runtime's default port. Read from the .env each time it is asked, never
// kept: a port the agent or `mde prepare` changes while the Workbench has the project open is the one used.
import { runtimeEnvironmentOf } from "@omnibuilder/runtime/store";

export class RuntimeAddress {
  static readonly DEFAULT_PORT = 3092;

  /** The project's application address, from its .env now. */
  static of(project: string): URL {
    const env = runtimeEnvironmentOf(project);
    return new URL(env.MDE_RUNTIME_URL || `http://127.0.0.1:${env.MDE_RUNTIME_PORT || RuntimeAddress.DEFAULT_PORT}`);
  }
}
