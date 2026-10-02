---
type: feature
id: logging
title: Logging
origin: mde
impacts:
  - architecture
  - server
default: n/a
---

# Logging

## Purpose

Logging is an **explicit, consistent** cross-cutting concern — a single structured mechanism
used the same way everywhere — not `console.log` scattered ad hoc or invented per module.

## Applicability

Applies to relevant application implementation and runtime contracts. Follow the selected stack and Architecture; examples do not mandate a framework, folder layout or unsupported tool.

## External Standards

External standards are background references, not a declaration of compliance.

- **arc42** — https://arc42.org/overview
  - ARC42-08 (Cross-cutting concepts)
- **OWASP ASVS** — https://owasp.org/www-project-application-security-verification-standard/
  - SEC-ASVS-07 (Error handling and logging)

## Impact on architecture

Logging is a named cross-cutting concern with **one mechanism** (a logger the app constructs once
and shares). It is not a substitute for audit history (business "who changed what" lives in
`audit-history`); logging is operational.

**Where log lines are emitted (log points).** A **hard core** is always logged; the rest is a
judgment the generator makes toward useful, non-noisy operational visibility.

| Log point | Rule |
|---|---|
| **request boundary in / out** | **must** — one line as a request enters, one as it completes (with outcome/status) |
| **caught errors** | **must** — logged where handled, never swallowed silently |
| transaction outcome | good practice — commit / rollback of a write's unit of work (a read has none) |
| service / use-case operations | good practice — a line at `info` for a significant business operation |
| DB calls | good practice — `debug` only; avoid logging every query/row |

Good practice is to log the points that let a reader **trace a request end to end and diagnose a
failure** — and to avoid the two failure modes: too little (a request you cannot follow) and too
much (per-row noise, or the same event double-logged at multiple layers). The two **must** points —
**request boundary and caught errors** — are non-negotiable because they are the minimum a request
needs to be traceable: and, per [required-operation-ui-coverage](../testing/required-operation-ui-coverage.md), the boundary line is the trace a
test's captured log must show to prove it did real work.

**Required structured labels (a contract — not `e.g.`).** Every log emitted while serving a
request carries these named fields, taken from the propagated request context (see
[context-propagation](../../architecture/overview.md#13-cross-cutting-concerns) — logging *consumes* that context, it does not establish it):

| Label | Meaning |
|---|---|
| `correlationId` | one id per inbound request, stable for its whole lifetime (from the request context) |
| `principalId` | the acting principal (from the request context) |
| `level` | error / warn / info / debug (set at the log call) |

The correlation guarantee — that a service/repository log line carries the **same** `correlationId`
as its route — is the [context-propagation](../../architecture/overview.md#13-cross-cutting-concerns) invariant; logging relies on it. The names above are
the contract: not a request-id under a different key per module.

## Impact on server

Generated source logs through the shared logger, not raw `console.*` / `print`, with a
consistent level discipline (error / warn / info / debug). It logs at the **hard-core points**
above (request boundary in/out; caught errors) and reasonably beyond, without per-row noise.
Errors are logged where handled (not swallowed silently), and logs **never** contain secrets or
full sensitive payloads (the logger's redaction list covers auth headers / `password` / `token`).

**Destination is env-configured — `LOG_PATH` (and level via `LOG_LEVEL`).** The log destination
is **not hardcoded**: the logger reads `LOG_PATH` from `.env` (see [env-contract](env-contract.md)) and writes
there. When `LOG_PATH` is unset it **defaults to `logs/app.log`** under a root `logs/` directory
(created if absent) and always also mirrors to stdout. This is what lets a test run capture the
app's log to a known file by setting `LOG_PATH` for that run (see
[required-operation-ui-coverage](../testing/required-operation-ui-coverage.md) — log-as-test-evidence). `logs/` is gitignored runtime output.
The logging setup lives in one place; modules obtain the logger rather than each configuring their
own. Log lines carry the request context's `correlationId` + `principalId` (from
[context-propagation](../../architecture/overview.md#13-cross-cutting-concerns)) — logging stamps the propagated context; it does not build it.

## Checks

- Does generated source log through one shared structured logger (not ad-hoc `console.*`),
  with consistent levels, and never logging secrets/sensitive payloads?
  · evidence: source — logger usage + the single logging setup
  · when: static
- Are the **hard-core log points** present — a line at the **request boundary in/out** and at
  **caught errors** (never swallowed) — and do request-serving log lines carry the required labels
  `correlationId` + `principalId` (from the request context)?
  · evidence: request-boundary source + error-handling + log-call labels
  · when: static
