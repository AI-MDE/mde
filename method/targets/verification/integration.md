---
type: verification-view
title: Verification — integration
---

# Verification — integration — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the integration target: these check blocks live
     HERE and nowhere else. targets/app\integration.md holds the
     generation behavior; targets/audit/integration.md holds the audit concerns. -->

### Adapter isolation  `[feature: adapter-isolation]`

- Does capability code depend on an application-owned interface, with a dedicated adapter owning transport, mapping, authentication, retries, and error translation?

### Compatibility and versioning  `[feature: compatibility-versioning]`

- Are versioning and compatibility defined, so an external change never breaks the integration silently?

### Contract and failure-path tests  `[feature: contract-and-failure-tests]`

- Do contract and failure-path tests exist and run, with captured output and accurately labeled evidence?

### Governed data conversion  `[feature: data-conversion]`

- For a conversion: are source and mapping versions declared; do dry-run and load share one path, with dry-run proven not to mutate; is every record reconciled exactly once; are loads transactional, idempotent, ordered, and restartable, with a forced failure proving rollback; and does production require preflight, backup, confirmation, rollback strategy, reconciliation, and sign-off?

### Idempotency and retries  `[feature: idempotency-and-retries]`

- Are retries and replays safe, with duplicate handling, consistency, and recovery defined?

### Integration checks across Features  `[feature: integration-checks]`

- Do external calls have explicit timeouts, with no committed secrets? Are retries safe, and versioning, compatibility, and reconciliation defined?

### Integration specification  `[feature: integration-spec]`

- Does every in-scope external system have a complete, non-placeholder specification?

### Ownership and mapping  `[feature: ownership-and-mapping]`

- Is ownership explicit for every exchanged entity and field, with the mapping defined?

### Reconciliation path  `[feature: reconciliation-path]`

- Does asynchronous or synchronized data have a reconciliation path, with unresolved decisions kept open as questions?

### Secrets and timeouts  `[feature: secrets-and-timeouts]`

- Do external calls have explicit timeouts, with no committed secrets?
