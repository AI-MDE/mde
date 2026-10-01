---
type: feature
id: dev-login-page
title: Login page (login UI)
origin: mde
impacts:
  - web-ui
default: on
---

# Login page (login UI)

## Purpose

A **Login page** is the app's front door — the `/login` entry point and the route guard that
sends un-logged-in traffic there. It is the **UI** of authentication; the **mechanism and modes**
are owned by [[authentication]]. The page adapts to the mode **the server reports** — it never
decides the mode from its own build flags:

| server-reported mode | front door | what the guard checks |
|---|---|---|
| **no-auth** (`mechanism: none`) | seeded-person picker | is an acting user selected? (UX gate) |
| **bypassed** (real mechanism, dev flag on) | seeded-person picker + visible bypass indicator | server-validated session |
| **real** (real mechanism, no flag) | username + password form | server-validated session |

The first two look identical to the developer and are structurally different underneath: in
**no-auth** there is no session at all, while in **bypassed** the server issues a real session and
only credential verification is skipped ([[authentication]]). Do not collapse them — a bypassed app
that sets browser-only identity state is a defect there, not a shortcut here.

**Turning auth on must be additive.** The picker, the seeded people, and the route guard survive the
transition; what changes is where identity comes from (a server session instead of client state) and
that a real form appears when the bypass is off.

It is the entry-point companion to [[user-profile-header]] (shows the current user) and
[[role-switcher]] (changes them in-app). This feature governs the **login screen + guard**; it
does not define the verification/session mechanism — that is [[authentication]].

## External Standards

_Documentation only — traceability to external standards for review context. This section is_

- **OWASP ASVS** — https://owasp.org/www-project-application-security-verification-standard/
  - SEC-ASVS-02 (Authentication)

## Impact on web-ui

The app has a **`/login` page** and one shared **route guard**. Both read the **server-reported auth
mode** (see [[authentication]] — a small unauthenticated endpoint or bootstrap config). The page is
**generated** (never a shipped auth library) whenever UI is in scope and the project has
roles/users; a project with no roles may omit it (the app opens directly).

**Turning auth on is additive — do not rebuild the login surface for it.** The picker, the seeded
people, and the route guard all survive the transition; what changes is where identity comes from
(a server session instead of client state) and that a real form appears when the bypass is off.
Generating a fresh login page when auth is enabled, or discarding the picker, is the drift this
prevents.

**Picker modes (no-auth and bypassed)** — the page selects the acting user from the project's
**seeded people** (`specs/requirements/roles/` + seed data): a dropdown / list of users **by
display-label** (name and role), not a raw id/credential field (see [[reference-display]]).
Choosing one establishes the acting identity and routes into the app.

- In **no-auth**, the selection sets client identity state (the same state the switcher toggles and
  the header profile shows). No credential is verified and none is implied.
- In **bypassed**, the selection is **sent to the server**, which issues the real session; the app's
  identity comes from that session, not from the picker's local state. The page shows a
  **persistent, visible indicator** that authentication is bypassed, so no one mistakes it for a
  secured app.

**Real mode** — the page presents a **username + password form**, submits it to the login endpoint,
and on success the server's session governs identity. A failed attempt shows the **generic** failure
the server returned (never "no such user" vs "wrong password") and sets no identity. The seeded-person
picker **must not be present** in a real-auth production bundle.

**Route guard — unauthenticated access redirects to `/login`.** Any app route redirects to `/login`
when there is no acting identity; only `/login` itself is reachable un-logged-in. After login the
app routes to the originally-requested page (or a default landing) and the header profile appears.
The guard is one shared wrapper (route element / layout), never re-implemented per page.

**What the guard checks depends on the mode, and this is the load-bearing distinction:**

- In **no-auth** it checks "is an acting user selected?" — a **routing/UX gate, not a security
  boundary**. It makes the login page meaningful and gives tests a realistic entry flow.
- Once a real mechanism is on (**bypassed or real**), it depends on a **server-validated session**.
  Browser-only identity state is no longer sufficient, and a `401` from any API call returns the
  user to `/login`. **Sign out calls the server** to invalidate the session, then clears client
  state — clearing client state alone is not sign-out.

**Deterministic for tests** — E2E tests reach a known acting user through this page (or a documented
test shortcut that establishes the *same* identity the page would), so role-scoped behaviour is
testable. Because the guard redirects un-logged-in traffic to `/login`, **a test must log in first**
before it can reach an app page — the login step is part of E2E setup, not an obstacle. Keep
**stable selectors** for the user chooser, the username/password fields, and submit (see
[[stable-selectors]]). When auth is real, the real-login E2E path is owned by [[authentication]];
this page only guarantees the selectors exist.

## Audit

Judge whether the selected identity is **actually propagated to the API** and **exercises
role-scoped behaviour** — not just displayed in the shell. The common gap: login stores a local
selected user used only for greeting/routing, while API calls never send that identity, so
role-scoped access is never truly tested.

Drive the running app: log in (pick a user, or enter a credential — whichever the mode presents),
then perform an action and inspect the request the app sends — does it carry the identity (session
cookie / header / token), and does the server log show the request attributed to that principal?
Then log in as a **different-role** user and confirm the app **behaves differently** where roles
matter (an action allowed for one role is blocked for another). If every role can do everything, or
the identity never leaves the browser, role scoping is not exercised.

When a **real mechanism** is on, also judge the guard's substance rather than its appearance: clear
the client state (or call the API directly with no session) and confirm protected routes and
endpoints actually refuse — a guard that only hides UI while the API answers anonymously is
**fake**. After sign-out, replay a prior authenticated request and confirm the server rejects it;
a session that still works after logout means logout is client-only.

Report identity as **propagated** (requests carry it, server attributes them, roles change
behaviour) or **cosmetic** (selected user only shown, API calls anonymous / role-agnostic). When
auth is real, report the guard as **enforced** (server refuses without a valid session) or
**decorative** (UI-only).

## Checks

- Is there a `/login` page that establishes the acting identity and routes into the app — with
  sign-out returning to it — presenting the front door for the **server-reported mode** (seeded-people
  picker by display-label in no-auth/bypassed; username+password form in real)?
  · evidence: login page source + the mode signal it reads + the identity it establishes + the route wiring
  · when: static
- Is there a **route guard** so that un-logged-in access to any app route redirects to `/login`
  (only `/login` reachable un-logged-in), implemented once as a shared wrapper — and after login
  the app routes on (to the requested page or a default)?
  · evidence: router/guard source — the redirect-when-no-identity wrapper around app routes
  · when: static
- Does the guard's **identity source match the mode** — client acting-user state in no-auth, and a
  **server-validated session** once a real mechanism is on (with a `401` returning to `/login` and
  sign-out invalidating server-side)? A real-auth app whose guard trusts only browser state is a
  defect.
  · evidence: guard source — where identity is read from + the 401 handling + the sign-out call
  · when: static
- In a **picker mode**, is it unmistakably *not* real security — no password verification implied,
  and in **bypassed** mode a visible bypass indicator? In **real** mode, is the seeded-person picker
  **absent** from the production bundle?
  · evidence: login page source per mode + the bypass indicator + the production bundle
  · when: static
- Is the page reachable deterministically by E2E tests via **stable selectors** (user chooser,
  username/password, submit), with tests logging in before hitting app pages?
  · evidence: the selectors + a test that logs in through the page
  · when: static

Verification predicate (specification for a future collector; not executable):

```text
# A generated UI with roles should have a login entry point. Checks for a login
# route/page artifact that reads as a front door in EITHER mode — seeded-person picker
# (no-auth/bypassed) or credential form (real). Catches the gap: no front door to
# establish the acting identity. Which mode is correct is the semantic check.
WHEN  $item.type IS "source"
  AND $item.path MATCHES "src/web/src/pages/.*[Ll]ogin.*\.tsx$"
THEN  $item.content MATCHES "([Ll]ogin|sign ?in|[Ss]elect user|acting user|[Pp]assword|[Uu]sername)"
  ELSE "login page present but does not read as an entry point — it must either let the user pick a seeded person (no-auth/bypassed) or collect a credential (real auth)"
```

Verification predicate (specification for a future collector; not executable):

```text
# Route guard: the app's router/shell must redirect un-logged-in traffic to /login.
# Checks the routing source (App/router/guard) for a login redirect / protected-route
# wrapper. Catches the gap: a login page exists but no guard, so app pages are
# reachable without logging in and /login is dead-ends nothing.
WHEN  $item.type IS "source"
  AND $item.path MATCHES "src/web/src/(App\.tsx|.*[Rr]out.*\.tsx|.*[Gg]uard.*\.tsx)$"
  AND $item.content MATCHES "([Ll]ogin|/login)"
THEN  $item.content MATCHES "([Nn]avigate|[Rr]edirect|[Pp]rotected|[Rr]equireAuth|requireUser|[Gg]uard)"
  ELSE "router references /login but has no redirect guard — un-logged-in access to app routes must redirect to /login (one shared protected-route wrapper)"
```
