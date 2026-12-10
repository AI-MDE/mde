# Application(View)

{{appstatus}}

An application on the MDE runtime is run by the App Runner (`mdex-app`): its state is the application's own, whoever started it, with Start, Restart and Stop. Any other application's buttons run its own `mde:build`, `mde:test`, and `mde:start` scripts, as the `app-runtime-scripts` Feature (`method/features/server/app-runtime-scripts.md`) defines them. Their output is kept for this Workbench session only; `mde verify` records Build and Tests as evidence.

## The running application

As it describes itself: its server, its APIs, its meta model, and the pages it draws (`/health`, `/meta`; read, never started).

{{appmeta}}
