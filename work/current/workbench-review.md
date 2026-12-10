# Workbench review: design and code

A review of the MDE Workbench at tools 0.4.33, branch `workbench-core-plugins`, written by Claude Opus 5.5 on 2026-12-08. Read-only: nothing was changed or run. It covers `tools/src/workbench/` (about 25,000 lines, the vendored Mermaid left out) against its own design: `work/workbench enhancements.md` section 3.1, `work/current/navigation-model.md`, and `families.json`.

## Status, 2026-12-09 (tools 0.4.75)

| Finding | State |
|---|---|
| **S1** a web page can run the agent | **Fixed in part** (0.4.34): `RequestGuard` refuses cross-site requests and unknown hosts on every request, so a page elsewhere can't call `/ai/ask-stream`. Still open: the request is a GET, there's no token, and AI Assist is `live` by default. |
| **S2** no authentication, every interface | **Fixed in part** (0.4.34): it listens on `127.0.0.1` by default; `--host` or `MDE_WORKBENCH_HOST` opens it, as a choice. Still open: no token for a Workbench opened to the network. |
| **S3** a write can reach `.git/config` | **Fixed** (0.4.34): saves under dot-folders are refused. |
| **S4** simple cross-site POSTs | **Covered** by the cross-site check (0.4.34). Still open: bodies aren't required to be JSON. |
| **S5** HTML built by hand | Open. |
| **A1** the client's placeholders | **In progress:** separation steps 1 and 2 (0.4.35–0.4.38), the event model (0.4.39), the customizer (0.4.41–0.4.44). 60 placeholders in `app.js` (70 before). |
| **A2** the core knows the Method | Open: separation step 3. |
| **A3** routing as if-chains | Open: separation step 5. |
| **A4** very large modules | Open. `style.css` is 6,162 lines (6,651). |
| **A5** stale design documents | In part: the Workbench's decisions are now in `specs/design/workbench/` (event model, settings, page blocks, customizer, running app, editor, diagrams). |
| A coverage threshold | Not set: `npm run test:coverage` reports, with no threshold. |

From 0.4.46 the work turned to framework first (mde `specs/architecture/framework-first.md`), the MDE runtime and its
pages. The Workbench gained the running app's view (0.4.60–0.4.75) without new placeholders in `app.js`, but its
`app-meta-view.js` and `app-run-view.js` are still listed in `services/plugins.js`, not in a family folder.

## Summary

The direction is right, and the core and plugin split is real: `families.json` names every module's family, a switch turns a family off on both sides, and `plugin-boundary.test.js` keeps the import rules from eroding. File containment, request-size limits, optimistic version checks on save and the sandboxed rendering of project pages are done carefully.

Three things need attention, in this order:

1. **Security, critical.** Any web page the user opens can make the Workbench run an AI agent with every permission skipped, and anyone on the same network can read and write project files. Fix before anything else.
2. **The client's plugin wiring.** About 70 placeholder functions in `app.js`, filled in by plugins loaded in a hand-kept order, stand in for the contribution API the design describes. It works, but it is fragile and hard to test.
3. **The core knows the Method.** The "core" file service and context carry MDE-specific rendering and paths, against the design's own rule that the core never knows a plugin and that the Workbench stays useful outside MDE.

## 1. Security

### S1. Critical: a web page can run an AI agent with permissions skipped

- `GET /ai/ask-stream` takes the question from the query string and runs the agent: `claude --print --dangerously-skip-permissions` (`src/ai.js`, lines 433 and 526), or Codex with `approval_policy="never"` and the sandbox mode configured (line 206).
- It is a GET, so a cross-site `<img src="http://localhost:3091/ai/ask-stream?payload=…">` or `EventSource` triggers it. The browser sends it without asking; the page never needs to read the answer.
- Nothing checks the `Origin` or `Host` header (`routes/ai.ts`), and AI Assist is `live` by default (`workbench-config.ts`, line 55).

So a malicious page, an ad, or a link in an email, opened while the Workbench runs, can tell an agent with skipped permissions to do anything on the machine. A DNS-rebinding page can also read the answers.

### S2. High: no authentication, listening on every interface

`main.ts` line 22 binds to `0.0.0.0` by default, and there is no authentication. Anyone on the same network (an office, a café's Wi-Fi) can:

- read every file the Workbench serves;
- write any existing project file (`PUT` through `FileService.putFile`);
- start `mde:build`, `mde:test` or `mde:start` (`POST /api/app-run/<action>`);
- use AI Assist, as in S1.

### S3. High: a write can reach `.git/config`

`putFile` allows writing any existing file under the project folder (`FileService.ts`, line 951). That includes `.git/config`: setting `core.fsmonitor` or `core.hooksPath` there runs code the next time anything runs git, which the Workbench itself does. Together with S2, anyone on the network can run code on the machine.

### S4. Medium: simple cross-site POSTs are accepted

`http.ts`'s `body()` parses any request as JSON whatever its `Content-Type`, so a cross-site form or `text/plain` POST reaches POST routes without a CORS preflight. Today that can start the app's scripts or cancel an AI request; any future POST route inherits it.

### S5. Medium: HTML is built by hand in about 196 places

The client sets `innerHTML` in about 196 places and escapes values by hand (`escapeHtml`, 360 calls). One missed escape on a value from a project file is a cross-site script. Until S1 is fixed, any such script in the Workbench's own origin can also run the agent.

### Fixes, smallest first

1. **Bind to `127.0.0.1` by default.** Listening more widely should be an explicit `--host` choice that also requires a token.
2. **A session token.** The server creates a random token at start and gives it to the page (a `SameSite=Strict` cookie, plus a header the client sends). Every request that changes anything, and `/ai/ask-stream`, must carry it.
3. **Check `Origin` and `Host`.** Refuse requests whose `Origin` isn't the Workbench's own, and whose `Host` isn't `localhost`, `127.0.0.1` or the configured host. That stops DNS rebinding.
4. **Move the AI request off GET.** POST it with a JSON body, and stream the answer with `fetch`, which can read a stream, instead of `EventSource`.
5. **`body()` refuses anything but `application/json`.** That forces a preflight on every cross-site request.
6. **`putFile` refuses any path under a dot-folder** (`.git`, `.github`, `.vscode`, `.claude`) and the project's own scripts' configuration, unless the user enables it.
7. **AI Assist defaults to `demo`,** or `live` only when bound to localhost with a token.
8. **Tests for each:** a cross-origin request refused, a request without the token refused, a write to `.git/config` refused, the default host.

## 2. Architecture

### A1. High: the client shell is a set of mutable placeholders

- `app.js` declares about 71 module-level `let` placeholders (`let loadTree = async () => {}`, `let impactStatusForPath = () => ""` and so on). `services/plugins.js` loads 24 plugins in a fixed order, and each `apply()` overwrites shell bindings by name.
- `plugins.js` documents what breaks if the order changes: AI Assist before the views, annotations before review, review before the work tree.
- A binding read before its plugin loads is a no-op stub, or a "lazy wrapper" seeded by hand.
- When a family is off, its bindings stay no-op stubs, and nothing says so.

The design's contribution API (enhancements section 5.9) is what this stands in for. Built properly, it would replace the order, the stubs and the name-based binding with declared extension points:

- **The core publishes named services** as classes: `Tree`, `DocumentViewer`, `Router`, `Selection`, `Events`.
- **A plugin receives them in its constructor** and registers contributions at named extension points: views, tree decorations, Details sections, toolbar actions, document enhancers.
- **The core calls a contribution only through its extension point,** so an absent plugin is an empty list, not a stub.

This fits your guidance on design: classes, no dispatch by name, explicit calls. It also makes each plugin testable without the rest of the shell. `services/view-registry.js` and `view-host.js` are a start; extend them rather than adding more shell bindings.

### A2. High: the core knows the Method

The design says the core never knows a plugin and the Workbench must stay useful outside MDE. Two places break that:

- **`FileService.ts` (1,035 lines), in the core family,** also renders:
  - `{{workstatus}}` blocks;
  - a Goal's summary;
  - the Evidence Package and its staleness;
  - design and Feature documents;
  - capability diagrams;
  - the `entity:`, `use-case:`, `page:` and `roles:` pseudo-paths.

  It validates entity and use-case JSON on save. `getFile` alone is about 150 lines.
- **The core context (`CoreCtx`, `context.ts`)** carries `rolesFile`, `diagramFile`, `layoutFile`, `entityDirs`, `useCaseDirs`, `pageDirs`, `featureCatalogFile`, `pageAnnotations` and `savePageAnnotations`, which belong to the method plugins and the annotations plugin. Its type is inferred from the function's return value, so nothing declares what the core actually offers.

The fix:

- **A core `DocumentService`** reads, writes and renders any file, with no MDE knowledge.
- **A "document enhancer" extension point** lets the method plugins register what they add: workstatus, the Goal, the Evidence, design, Features, pseudo-paths and save validation.
- **A declared `CoreContext` interface** holds only core keys, and each family gets its own context.

The boundary test could then also check that no core module mentions a method concept.

### A3. Medium: routing is ordered if-chains

- `main.ts` handles a request in one 150-line function: site guard, asset serving, wizard, settings, picker, project resolution, fallback. The precedence is encoded by order, explained in long comments.
- `dispatch.ts`'s `createDesignRoutes`, which is the core dispatcher despite its name, is a 170-line function that composes every service with inline getters and closures, then tries each route module in turn.

Two classes would make the precedence visible and each piece testable alone:

- **A `Router` with declared routes and middleware:** the site guard, project resolution and the token check from S1.
- **A `ProjectBundle` class** that composes a project's services.

The token and Origin checks from S1 would then live in one middleware, not in each route.

### A4. Medium: very large modules

| File | Lines | Holds |
|---|---|---|
| `public/workbench/views/review.js` | 1,206 | The review page, its state, the PR package, rendering |
| `src/services/FileService.ts` | 1,035 | See A2 |
| `public/workbench/views/annotations.js` | 937 | The annotations UI and its anchoring |
| `public/workbench/app.js` | 822 | The shell and its 71 placeholders |
| `public/workbench/components/tree-nav.js` | 809 | The tree: data, rendering, filtering, selection |
| `src/ai.js` | 702 | Both agent CLIs, streaming, session handling: plain JavaScript in a TypeScript server, outside the typecheck |
| `src/services/ReviewsService.ts` | 679 | Reviews |
| `public/workbench/views/entity-data-view.js` | 682 | Entity data |

Split each by responsibility. For `ai.js`, a TypeScript `AgentCli` base class with `ClaudeCli` and `CodexCli`, so the permission flags from S1 are in one reviewed place.

### A5. Low: stale and mixed design documents

- **`features.md`** is a short list of headings, several empty or misspelled. It no longer describes the Workbench.
- **`work/workbench enhancements.md`** (8,900 words) mixes what is built with what is proposed. Section 3.1.1 still describes "the current structure" at tools 0.4.0, before families existed.
- **`navigation-model.md`** is partly built: the concepts and link items, pages, `groupBy`, folder items, merge by id and the user's hide layer are still to do.

One short "Workbench architecture" page describing what is built, with the plan kept separate and decisions recorded as they're made, would keep design and code from drifting.

## 3. Tests

- **There are:** 64 Node test files, 24 browser specs covering the core UI (tree, viewer, navigation, project selector, tabs, refresh), and the plugin boundary test. That matches your priority of core first, then annotations.
- **No security tests.** Nothing tests the origin, a token, the default host, or a write into `.git`. Add them with the fixes in S1 to S3.
- **No coverage threshold.** `scripts/coverage.mjs` merges and reports coverage but enforces no minimum. Your stated aim is a very high threshold for the core UI. A per-family threshold (core high, plugins lower, data views exempt until they settle) would make it a gate rather than a report.

## 4. Smaller points

- **Narrative comments.** Comments are about 17% of lines, many of them history ("the multi-project equivalent of the old single-project startFailureServer()"). Keep the why; move the history to the changelog.
- **Names:** `createDesignRoutes` is the core dispatcher; `src/routes.js` is a 4-line re-export kept for an old package entry.
- **Symbolic links:** path containment uses `path.resolve`, not `fs.realpathSync`, so a symbolic link inside the project that points outside it is followed. That's low risk on a personal machine, but worth closing alongside S2.

## What's done well

- **`safe-path.ts`:** one containment check, with the Windows leading-slash and case pitfalls handled.
- **`DocumentStore`'s version check on save** refuses a stale overwrite with 409.
- **Rendered project pages are sandboxed** by a Content Security Policy, and SVGs are sanitized.
- **`body()` caps request size,** and `sendError` never leaks internals to the client.
- **`families.json`** with its boundary test, and per-family switches on both sides.
- **Readable test names and fixtures,** and a test bed for the browser specs.

## Recommended order

1. **S1–S4 and their tests:** localhost by default, a token, Origin and Host checks, the AI request off GET, JSON only, no writes under dot-folders, AI Assist `demo` by default.
2. **A coverage threshold** for the core family.
3. **A2:** a core `DocumentService` with an enhancer extension point, and a declared `CoreContext`.
4. **A1:** the client contribution API, migrating one family at a time, starting with annotations because it's next in your testing priority.
5. **A3 and A4,** as each area is next changed.
