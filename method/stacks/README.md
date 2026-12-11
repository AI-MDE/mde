# Stacks

This folder contains reusable technology-stack presets that initiatives may select and resolve into Specs.

Stacks are technology defaults, not architecture: what MDE supports on each stack (its language, framework, database, authentication package, the Features a shared package realizes, and the Targets). The architecture within the stack is proposed for each application, meeting the [MDE application contract](../architecture/overview.md).

## Selection

Record the selected preset, its concrete choices, and its Targets in scope in the application's Specs, following the [architecture Target](../features/architecture/resolve-selections-into-specs.md). For example, a selection of `web-default` resolves to its language, runtime, backend, API style, database, frontend, and build tools, with any application-specific overrides made explicit.

A preset identifier alone is a starting selection. Resolved Specs govern subsequent work; runtime configuration belongs in App. The root `mde.json` remains a locator. Later edits to this catalog do not automatically change an application's selected stack.

## Available presets

- `mde-runtime.yaml` — the MDE runtime: the application is its design and the framework (the API, persistence, logins, the pages, the tooling and the App Runner), and the AI writes the design, Entity Classes only for what the design can't say, the seed, and tests ([the `mdex` Target](../targets/app/mdex.md); the runtime's [guide](https://github.com/AI-MDE/mdex/blob/main/docs/building-an-application.md)). JSON data or PostgreSQL. The [Streamlined Strategy](../strategy/prototype.md)'s stack, and a stack to build on: a prototype on it becomes the application, or carries over to one of the full stacks below.
- `web-default.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, React, Vite.
- `web-pug.yaml` — TypeScript, Node.js, Express, REST/JSON, PostgreSQL, Pug.
- `cloudflare.yaml` — TypeScript-oriented Cloudflare deployment using Workers-compatible services.
- `nest-carbon.yaml` — TypeScript, Node.js, NestJS, REST/JSON, PostgreSQL, React with IBM Carbon Design System.
- `dotnet10.yaml` — C#, .NET 10, ASP.NET Core, REST/JSON, PostgreSQL with EF Core, React; xUnit and Playwright. No MDE package realizes Features on it: each is the application's own code.
- `rust-loco.yaml` — Rust, Loco (Axum + SeaORM), REST/JSON, PostgreSQL, React; generated business rules remain ordinary compiled Rust code, with no MDEX runtime dependency.

Each preset also names its `auth` mechanism (`mde-auth` is [`@omnibuilder/auth`](#authentication-on-node-ai-mdeauth)), and its `features:`, the optional Features a shared package realizes on that stack (the MDE runtime realizes most of the data Features; `@omnibuilder/auth` realizes `user-account` on every Node stack). The Rust Loco and .NET presets use their stack's own authentication rather than `@omnibuilder/auth`; application-specific authorization must be generated and verified. Every other optional Feature an application applies is realized in its own code, from the Feature's description, and proven by the scenarios its promises ask for.

Each preset ends with `targets:`, the [Targets](../targets/README.md) in scope for an application on that stack. The application records them with its resolved stack and may drop what it does not use (for example `web-ui` for a service with no interface); each stage chooses from them.

A stack may come with a UI profile, a short page the UI Targets defer to for component behavior and visual tokens: [Carbon](carbon-ui.md) for `ui: carbon`.

Keep this catalog small. Add a preset only when it represents a recurring project starting point.

## Authentication on Node: `@omnibuilder/auth`

On a Node stack, identity ([contract, item 6](../architecture/overview.md#6-identity)) is `@omnibuilder/auth`: email and password, scrypt hashes, an HMAC-signed session in an `HttpOnly`, `SameSite=Lax` cookie (or a bearer token), and the `/auth` routes (`settings`, `login`, `login-as`, `logout`, `me`, `password`, `users`).

- Its settings are the `.env`'s: `AUTH_MODE` (`none`: the caller names its role, for a prototype before users; `local`: logins, the default once an entity applies User Account), `AUTH_SECRET` (required with `local`), `AUTH_SESSION_HOURS`, `AUTH_BYPASS` and `AUTH_DEV_PASSWORD` (development only, refused in production), `AUTH_ADMIN_ROLE` (who manages users). With `AUTH_BYPASS=1`, picking a user skips only the password: it issues the same signed session a login does.
- The MDE runtime realizes it from the design.
- A NestJS backend: `AuthModule.forRoot({ auth, publicPaths })` from `@omnibuilder/auth/nest` in its root module (the `/auth` routes, and a guard refusing a request with no login with `401`), `@CurrentPrincipal()` in its handlers, the users in its database with `PgUserStore` from `@omnibuilder/auth/pg` (its table from `PgUserStore.migration()`, in the application's migrations), and `auth.provisioner.recordSaved` / `recordRemoved` in the services that change an entity applying User Account, in the same transaction.
- An Express backend: `NodeAuthRoutes` from `@omnibuilder/auth/node`.

Other stacks use their own mechanism (the Rust Loco preset, Loco's JWT), meeting the same contract: the same login modes, the bypass off in production, the principal resolved at the request boundary.
