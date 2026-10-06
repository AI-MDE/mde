---
type: verification-view
title: Verification — api
---

# Verification — api — COMPILED from features' `## Checks`

<!-- COMPILED by compile-targets.mjs. Do not hand-edit — edit each feature's ## Checks and
     recompile. This is the VERIFICATION PART of the api target: these check blocks live
     HERE and nowhere else. targets/app\api.md holds the
     generation behavior; targets/audit/api.md holds the audit concerns. -->

### Annotations (notes on pages and records, for end users)  `[feature: annotations]`

- When the application declares `annotations`: can a user annotate an element and a record, see the notes again after reloading, share one, and resolve it; does a note whose element is gone show as detached?
- Does the API follow the interface, and does a user never receive a note on a page or record they cannot view?
- Are notes stored in the application's own database through a migration, and do the ports come from the application's own sign-in and authorization?

### API checks across Features  `[feature: api-checks]`

- Is every endpoint live (persists, with a data-store path in the log) and every business rule enforced (violation rejected and not persisted)?

### Bookmarks (a user's quick access to records)  `[feature: bookmarks]`

- Does every bookmarkable entity's record page have the toggle, and does the Bookmarks list show the user's own bookmarks by label, leading to each record?
- Is a record the user can no longer see shown as unavailable, without revealing its label, and is the API refused for an entity without the `bookmark` aspect?
- Are bookmarks stored per user in the application's database through a migration?

### Business-rule responses  `[feature: business-rule-responses]`

- Do business-rule failures identify the violated rule in a structured field, with a test that asserts on that field?

### Capability API boundary  `[feature: capability-api-boundary]`

- Does each implemented capability expose its own boundary, with endpoints mapping to use cases and cross-capability access only through APIs?
- Does every entity operation, including lifecycle operations, have a route handler marked `// MDE: <entity>.<op>`, and the same operation set a test scenario?

### Endpoint contracts  `[feature: endpoint-contracts]`

- Are request and response contracts explicit per endpoint, without leaking persistence details?

### OpenAPI contract  `[feature: openapi-contract]`

- Is `openapi.yaml` generated from the real routes, with a pinned OpenAPI version, and is the implementation validated against it?

### Request/response validation  `[feature: request-response-validation]`

- Are validation failures deterministic, with an API test covering one?

### Status code discipline  `[feature: status-code-discipline]`

- Are status codes consistent, with API tests for the happy, validation-failure, rule-failure, and not-found or conflict paths?
