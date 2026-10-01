---
type: feature
id: authentication
title: Authentication (real auth + guarded dev bypass)
origin: mde
impacts:
  - architecture
  - api
  - server
  - persistence
  - web-ui
  - testing
aspects:
  - credential | entity
default: n/a
---

# Authentication (real auth + guarded dev bypass)

## Purpose

**Authentication** is how the app establishes *who the acting user actually is* — the step
[[user-identity]] leaves as a seam ("resolved from the authenticated session/token — auth itself
is out of scope"). This feature fills that seam.

**Auth arrives in two phases, and the second phase has two runtime modes.** These are different
things and conflating them is the classic defect this feature exists to prevent:

| | `mechanism: none` (phase 1) | `local-db` + bypass on (phase 2, dev) | `local-db`, bypass off (phase 2, prod) |
|---|---|---|---|
| auth code | **not generated** | generated, verification skipped | generated, verification runs |
| front door | seeded-person picker | seeded-person picker, marked | username + password |
| session | none — client identity state | **real server session** | real server session |

**Phase 1 — `none`.** Early development runs with no authentication at all: no boundary, no
identity entity, no session. The [[dev-login-page]] picker establishes a client-side acting user so
role-scoped UI is exercisable. This is a routing/UX gate and is never presented as security.

**Phase 2 — a real mechanism is selected.** Turning the auth axis on is an **additive** step, not a
rewrite: real authentication is generated once — a login endpoint that verifies a credential, a
signed/expiring session, and a boundary check on every request. There is **no second "fake mode"
implementation**. Development keeps its frictionless entry through a **guarded bypass** — a single
early-return at the auth boundary, toggled by an environment flag — which skips *credential
verification only* and then **issues the same real session the real login issues**. Dev and prod
therefore exercise the same downstream request path; only the credential check differs.

**The bypass is not a return to phase 1.** Once the mechanism is real, the identity entity, the
session, and the boundary all exist and run in dev. A bypass that sets browser-only identity state
instead of minting a server session is a defect — it makes dev prove nothing about prod.

**AuthN is not authorization.** This feature answers *who are you*; *what you may do* is
[[entity-operations-and-access]] (the per-entity ACL) enforced by [[shared-access-enforcer]].
AuthN runs first and produces the principal that authZ then evaluates.

**The mechanism and technique are a tech-stack choice, not a method mandate.** *That* the app
authenticates, the single boundary, the bypass guardrails, and the security policy are the method's
concern; *how* it authenticates is the **auth axis in `specs/technology/overview.md`**
([[tech-stack-selection]] names `auth` as a stack axis):

- **mechanism** — where identities/credentials come from: **`none` is the default — auth is opt-in
  and a plain app build generates none**. `local-db` (username + password) is the default *once
  authentication is turned on*; alternatives (`oauth`/`oidc`, `sso`/`saml`, passwordless) are opt-in;
- **scheme** — session vs token/JWT;
- **hashing** — bcrypt / argon2 / scrypt / platform default (local-db only).

The method never hardcodes a specific library or algorithm; it requires the choice be **recorded**
in the stack and used consistently. **A silent axis means `none`** — do not generate authentication
the project did not ask for. **When authentication is explicitly in scope but the mechanism is
omitted, use `local-db`**, including creating the identity schema it needs (see Impact on
persistence); do not leave an auth-in-scope app without authentication because BA never modeled a
user.

## External Standards

_Documentation only — traceability to external standards for review context. This section is_

- **arc42** — https://arc42.org/overview
  - ARC42-08 (Cross-cutting concepts)
- **OpenAPI** — https://spec.openapis.org/oas/v3.2.0.html
  - API-OAS-05 (Authentication/security schemes)
- **OWASP ASVS** — https://owasp.org/www-project-application-security-verification-standard/
  - SEC-ASVS-02 (Authentication)
  - SEC-ASVS-03 (Session management)

## Impact on architecture

**Resolve the mechanism from the stack — never ask the user to choose one.** Read the `auth` axis
in `specs/technology/overview.md` and apply, in order:

| The stack says | Generate | Do not |
|---|---|---|
| nothing about auth (silent axis) | **no authentication** — `mechanism: none` | generate auth the project did not ask for |
| auth is in scope, no `mechanism` recorded | **`local-db`** (username + password), including the identity schema it needs | leave an auth-in-scope app without authentication because BA never modelled a user |
| an explicit mechanism (`oauth`/`oidc`, `sso`/`saml`, passwordless) | that mechanism | substitute the default |

This is a **complete** decision procedure: every case resolves to an action, so a missing
`mechanism` is not an unresolved design decision and must not be escalated as one. Presenting the
user a menu of auth providers here is a defect — it re-opens a choice the method already made,
and "no auth yet, trust a request header" is not one of the options (phase 1 is `mechanism: none`
with the guarded **dev bypass**, which attaches a *seeded principal* at the boundary — not
credentials-by-header).

Record what was resolved in the stack's auth axis so the next phase reads a decision, not a gap.

A single **authentication boundary** (middleware/guard) resolves the acting user at the inbound
edge and hands [[user-identity]] the principal — the rest of the stack is auth-agnostic:

- **One path, one boundary.** Real verification runs at the boundary; the principal it produces is
  the **single hand-off** to [[user-identity]]. Downstream layers (services, repositories, the
  access enforcer) never see credentials/tokens — only the resolved principal.
- **The dev bypass is one early-return at that boundary**, not a second resolver and not
  `if (dev)` branches scattered through handlers. When the bypass is active, the boundary returns a
  seeded principal *instead of* verifying; when it is not, the real check runs. Same downstream
  shape either way.
- **Security basics:** credentials are never stored in plaintext (hash+salt via the stack's
  scheme), sessions/tokens are signed and expire, and secrets come from the environment
  ([[env-contract]]), never hard-coded.

## The dev bypass — fail-closed and prod-guarded

The bypass exists so dev/test need not perform a real login, but it is a controlled hole and must
be disciplined:

- **It skips verification, not the session.** The bypass selects a seeded principal *instead of*
  checking a credential, then issues the **same session the real login issues** — same cookie, same
  signing, same expiry, same boundary. It does not set browser-only identity state and does not
  short-circuit the downstream request path.
- **Off by default.** Absent/unset flag ⇒ real auth runs. The bypass activates **only** when the
  flag is *explicitly* set true.
- **Cannot activate in production.** The bypass is refused when `NODE_ENV` (or the stack's prod
  signal) is `production`: the app **fails closed** — it either ignores the flag or refuses to
  boot with the bypass on in a prod config. A production build must be unable to run bypassed.
- **Loud, never silent.** When the bypass is active, it is visible — a startup log/banner and,
  ideally, a UI indicator — so no one mistakes a bypassed app for a secured one.
- **The real path is exercised.** Because the real login/verify code always exists, at least one
  E2E test drives the **real** auth path (not only the bypass), so it cannot silently rot.

## Impact on api

Each request is authenticated at the boundary before the handler runs:

- A **login endpoint** verifies the credential and issues a session/token; subsequent requests
  carry it and it is validated — an unauthenticated/invalid request is rejected with **`401`**. The
  resolved principal is attached to the request for [[user-identity]] and the access enforcer.
- **AuthN vs authZ status codes:** unauthenticated (no/invalid identity) is **`401`**;
  authenticated-but-not-permitted (authZ, the enforcer) is **`403`** — keep them distinct.
- When the dev bypass is active, the boundary attaches the seeded principal and skips the `401`
  gate — endpoints behave identically downstream because the principal shape is unchanged.

## Impact on server

The real auth is generated once, using the technique **recorded in the stack's auth axis** (never
a library the method hardcodes):

- an **auth boundary** module (middleware/guard) that verifies the session/token and resolves the
  principal, with the **guarded bypass** as an explicit early-return keyed on the env flag +
  prod-guard (above);
- credential verification via the stack's chosen scheme (hashing algorithm + session/token
  approach from `tech-stack.md`), with a **login/logout endpoint**; secrets via [[env-contract]];
- the bypass flag and any dev-user selector live in **one** place (the boundary), not spread
  through routes; the prod-guard assertion runs at startup.

### Minimum session contract (local mechanisms)

When the app holds the credential itself, these are the method's floor — not stack choices:

- **Cookie/session flags:** `HttpOnly`; `Secure` whenever the prod signal is set; an explicit
  `SameSite`. Session identifiers are signed and carry an expiry.
- **Server-side invalidation:** logout invalidates the session **at the server**, not only by
  clearing the client cookie. An expired or invalidated session is rejected like an absent one.
- **CSRF:** when the session rides in a cookie, state-changing requests carry a CSRF defense
  (token or an equivalent same-site guarantee the stack records).
- **Throttling:** repeated failed logins are rate-limited or backed off, per identity and per source.
- **Non-enumerating failures:** an unknown username and a wrong password return the **same**
  generic failure — never "no such user" vs "bad password", and never a timing tell that is trivially
  distinguishable.
- **Secrets from the environment** ([[env-contract]]); the app **refuses to boot in production**
  when a required auth secret is missing, empty, or a known development placeholder.
- **No default production credentials.** Known/seeded credentials are development-only; a
  production configuration must not ship a usable well-known account.

### Account provisioning

A local-db app needs a governed way to create the first account and later ones — seeds alone are a
development fixture, not a production path. The app provides a **server-side administrative
create-account operation** that:

- reuses the application's own validation, hashing, and persistence (never a side-channel INSERT);
- validates the assigned role against the project's governed roles;
- never accepts a plaintext password as a shell argument and never logs the credential;
- rejects duplicates on the identity's natural key;
- is covered by both a success and a failure test.

Public self-registration is a **product** decision, not a method default — it is off unless the
business specs ask for it.

## Impact on web-ui

The login UI is owned by [[dev-login-page]]; this feature governs **which mode it must present**,
because the mode follows the auth axis and the bypass flag — never the frontend's own guess:

- The **server exposes the active mode** (a small unauthenticated endpoint or bootstrap config
  reporting: no-auth / bypassed / real). The web app **reads** it. The frontend must not infer the
  mode from its own build flags, and must not ship the seeded-person picker into a real-auth
  production bundle.
- When the mode is **real**, the front door is a **username/password form** and the route guard
  depends on a **server-validated session**, not browser-only identity state. A `401` from any call
  returns the user to the login page.
- When the mode is **bypassed**, the seeded-person picker is the front door and the app shows a
  **persistent, visible indicator** that authentication is bypassed.
- **Sign-out calls the server** to invalidate the session, then clears client state — clearing
  client state alone is not sign-out once a real session exists.

## Impact on testing

Authentication owns its own evidence — a real-auth app must prove the boundary works:

- **Real login path**, not only the bypass: at least one end-to-end test drives the actual
  username/password login through to an authenticated page.
- **Invalid credentials** are rejected with a generic failure and set no session.
- **Unauthenticated** request to a protected endpoint returns `401`; **authenticated-but-forbidden**
  returns `403` (the authZ boundary) — the two are asserted distinctly.
- **Logout invalidates server-side**: a session reused after logout is rejected.
- **Expiry** is honored — an expired session is rejected.
- **Credentials are hashed at rest** — a persistence-level assertion that no plaintext password is
  stored.
- **The bypass cannot activate under a production config** — asserted, not assumed.
- **The provisioning operation** has success and failure coverage (duplicate, invalid role).

## Impact on persistence

**Persistence generation reads the recorded auth mechanism (`tech-stack.md` auth axis) and must
implement whatever schema it requires — creating it when the business model does not already have
it.** The default mechanism is **local-db (username + password)**. Most business specs will **not**
have modeled an identity entity, so the AI **must add** one: an **identity entity** (e.g. `User` /
`Account`) carrying a **credential aspect** — the stored `password-hash` (never plaintext, per the
stack's hashing scheme) plus whatever the scheme needs (salt, token/reset fields) — and a
relationship to the app's roles. Do not skip it because BA never mentioned a user table; a
local-db auth app is incomplete without it. Because identity is an **entity with an aspect**, it
then flows through the **normal** entity → `## Storage View` → schema/migration → seed pipeline
([[schema-from-entities]], [[audit-history]] for the credential aspect); there is **no** separate
auth-only schema mechanism — the AI creates the entity and lets the standard pipeline realize it.

- The identity entity's storage view realizes the credential columns (hash, not plaintext) and the
  role link; migrations create the table like any other entity's.
- **Seeds create real users** — the seeded people the dev bypass acts as become real rows with
  **hashed** passwords ([[meaningful-seed-data]]), so the real login path works against seed data
  and the bypass and real path share one user set.
- For a **non-local mechanism** (OAuth/OIDC, SSO), there may be **no** password column at all — the
  identity entity stores the external subject id / provider instead. The persistence shape follows
  the recorded mechanism; the method does not force a password column when the mechanism has none.

### The `credential` aspect

This feature **owns** the `credential` aspect (declared at the **entity** level, like
[[audit-history]]'s `audit-trail`). An entity carrying it is the app's identity entity, and the
aspect's semantics are fixed by the method:

- **Never plaintext, never readable.** It realizes a verifier (hash + whatever salt/parameters the
  stack's scheme needs) — never the secret itself. It is excluded from API responses, list/detail
  views, logs, and error payloads by default; exposing it is a defect, not a configuration.
- **Audited without content.** Credential *changes* (set, reset, lockout) are audit-worthy events
  ([[audit-history]]); the audit records **that** it changed and by whom — never the old or new
  value.
- **Not user-authored business data.** It is created and rotated only through the auth boundary or
  the provisioning operation, not through the entity's ordinary CRUD/edit path.
- **Absent for external mechanisms** — an identity entity under OAuth/OIDC/SSO carries the external
  subject id and does not declare the aspect.

## Checks

_Every check below is **conditional on the auth axis being on** (`mechanism` ≠ `none` in
`specs/technology/overview.md`). With `mechanism: none` the app generates no authentication and all of
them are **not-applicable**, not failures — do not report a `none` app as missing auth. Each check
names the layer it judges; skip the ones outside the work's scope._

- (boundary) Is authentication resolved at a **single boundary** producing the principal [[user-identity]]
  threads down — real verification always present (not a separate fake implementation), with the
  dev bypass as one guarded early-return, not credential handling scattered through handlers?
  · evidence: the boundary module + the bypass early-return + startup guard
  · when: static
- (server) Are credentials verified using the **stack's recorded auth technique** (`tech-stack.md`) — never
  stored/compared in plaintext — with sessions/tokens signed and expiring, secrets from the
  environment, and unauthenticated requests rejected with `401` (distinct from authZ's `403`)?
  · evidence: `tech-stack.md` auth axis + login/verify path, token handling, env-sourced secrets, 401 vs 403
  · when: static
- (server) Is the dev bypass **fail-closed**: off by default, unable to activate under a production config
  (startup refuses/ignores), and loud when active?
  · evidence: the bypass flag handling + the production guard + the active-bypass log/indicator
  · when: static
- (design) Is the auth **technique** recorded in `tech-stack.md` (scheme + hashing/library) rather than an
  ad-hoc choice, and is the **real** auth path covered by at least one E2E test (not only the
  bypass)?
  · evidence: `specs/technology/overview.md` auth axis + an E2E test through the real login
  · when: static + requires-environment
- (persistence) Does persistence realize what the **recorded mechanism** requires — for local-db, an identity
  entity with a credential aspect (hashed password column, role link) in the schema, and seeded
  users with **hashed** passwords (the bypass's seeded people as real rows)? For a non-local
  mechanism, no password column is forced (external subject id instead)?
  · evidence: identity entity `## Storage View` + migration + hashed-password seeds vs. the auth axis
  · when: static + requires-environment
- (server) Does the session meet the **minimum contract** — `HttpOnly`, `Secure` under the prod signal,
  explicit `SameSite`, signed + expiring, CSRF defense for cookie sessions, server-side logout
  invalidation, login throttling, generic non-enumerating failures, and a production boot that
  refuses missing/placeholder auth secrets?
  · evidence: session/cookie configuration + logout handler + throttle + login failure responses + startup secret validation
  · when: static
- (server) Is there a governed **administrative create-account** operation for local-db that reuses the app's
  validation/hashing/persistence, validates the role, takes no plaintext password argument, logs no
  credential, and rejects duplicates — with success and failure tests?
  · evidence: the provisioning operation source + its tests
  · when: static
- (persistence/api) Is the **credential aspect** confined — excluded from API responses/views/logs, changed only via
  the auth boundary or provisioning (not ordinary entity CRUD), and audited as an event without
  recording the value?
  · evidence: identity entity serialization/DTO + the credential write paths + audit records
  · when: static
- (web-ui) Does the **login UI mode follow the server**, not the frontend's own flags — a real-auth build
  presenting a username/password form with a server-validated session guard, a bypassed build
  showing a visible bypass indicator, and sign-out invalidating server-side?
  · evidence: the mode signal endpoint/config + the login page's mode branch + the guard's session source + sign-out call
  · when: static
- (testing) Is authentication's **own evidence** present — E2E through the **real** login (not only the
  bypass), invalid-credential rejection, `401` vs `403`, logout invalidation, session expiry,
  hashed-at-rest credentials, and a bypass-refused-in-production assertion?
  · evidence: the authentication test suite + its run output
  · when: static + requires-environment

Verification predicate (specification for a future collector; not executable):

```text
# Real-auth safety (POLICY, not technique): an auth/login source must not COMPARE a
# password in plaintext. Flags the classic `password === input` / `password ==`
# equality-compare smell. It does NOT prescribe a library — bcrypt/argon2/scrypt or
# the stack's chosen scheme all satisfy it by NOT doing a plaintext compare; the
# *technique* is the stack's call (tech-stack.md auth axis), the *no-plaintext* rule
# is the method's.
WHEN  $item.type IS "source"
  AND $item.path MATCHES "src/server/.*(auth|login|session).*\.(ts|js|mjs)$"
THEN  $item.content NOT MATCHES "[Pp]assword\w*\s*===?\s*"
  ELSE "auth source compares a password in plaintext (`password === …`) — verify credentials via the stack's chosen hashing scheme (tech-stack.md), never a plaintext compare"
```

Verification predicate (specification for a future collector; not executable):

```text
# Bypass must be prod-guarded: an auth boundary that reads a bypass/dev flag must also
# reference a production guard (NODE_ENV/production) so the bypass can't activate in
# prod. Flags a bypass flag with no prod guard in the same file — fail-open risk.
WHEN  $item.type IS "source"
  AND $item.path MATCHES "src/server/.*(auth|login|session|middleware).*\.(ts|js|mjs)$"
  AND $item.content MATCHES "(AUTH_BYPASS|BYPASS_AUTH|DEV_AUTH|authBypass|devLogin|bypass)"
THEN  $item.content MATCHES "(production|NODE_ENV|isProd|PROD)"
  ELSE "auth bypass flag present with no production guard in the same module — the bypass must fail closed (refused when NODE_ENV=production); add the prod guard"
```

Verification predicate (specification for a future collector; not executable):

```text
# Session cookie hardening: a source that SETS an auth/session cookie must set HttpOnly.
# Flags the classic omission (a session cookie readable by scripts). Secure/SameSite are
# judged semantically above — this catches the one flag that is never a stack choice.
WHEN  $item.type IS "source"
  AND $item.path MATCHES "src/server/.*(auth|login|session).*\.(ts|js|mjs)$"
  AND $item.content MATCHES "(cookie\(|setHeader\(\s*['\"]Set-Cookie|res\.cookie)"
THEN  $item.content MATCHES "([Hh]ttpOnly|httponly)"
  ELSE "auth/session cookie set without HttpOnly — the session cookie must not be script-readable (HttpOnly; plus Secure under the prod signal and an explicit SameSite)"
```

Verification predicate (specification for a future collector; not executable):

```text
# The login UI must not decide its own mode. A login page that branches on a build-time
# flag (import.meta.env / process.env) instead of a server-reported mode will ship the
# seeded-person picker into a real-auth bundle. Flags frontend-decided auth mode.
WHEN  $item.type IS "source"
  AND $item.path MATCHES "src/web/src/.*[Ll]ogin.*\.tsx$"
  AND $item.content MATCHES "(import\.meta\.env\.[A-Z_]*(AUTH|BYPASS|DEV)|process\.env\.[A-Z_]*(AUTH|BYPASS))"
THEN  $item.content MATCHES "(authMode|auth_mode|mode\s*===?\s*['\"](real|bypass|none)|/auth/mode|useAuthMode)"
  ELSE "login page selects its auth mode from a build-time env flag — the mode must come from the server (no-auth / bypassed / real), or a real-auth build can ship the seeded-user picker"
```

Authentication is only *proven* when a test drives the **real login path**. A suite that
unit-tests a hash helper, or that takes the dev bypass everywhere, demonstrates neither that
credentials are verified nor that an unauthenticated request is refused.

Verification predicate (specification for a future collector; not executable):

```text
# Only when the auth axis is on (tech-stack mechanism ≠ none). authTestsExerciseLogin: some
# test drives the actual login route/step, not just helper functions.
WHEN  $scope.authReality.authInScope IS "true"
THEN  $scope.authReality.authTestsExerciseLogin IS "true"
  ELSE "authentication is declared in tech-stack.md but no test drives the real login path — unit-tested helper functions (comparePassword, hashPassword) are not evidence that authentication works. Add an E2E test that logs in through the real login route and exercises a protected request."
```

Verification predicate (specification for a future collector; not executable):

```text
# A suite that sets the bypass flag everywhere and never presents a credential proves the
# bypass works, not the authentication behind it.
WHEN  $scope.authReality.authInScope IS "true"
THEN  $scope.authReality.authTestsNotOnlyBypass IS "true"
  ELSE "the auth tests run exclusively in dev-bypass mode — no credential is ever presented, so the real verification path is untested. At least one test must authenticate with a real credential (the bypass may still cover the others)."
```
