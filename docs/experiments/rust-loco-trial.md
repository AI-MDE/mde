# Rust + Loco stack trial (Phase 1)

## Purpose

Evaluate MDE generating and verifying an ordinary, independent Rust/Loco application instead of building or depending on a dynamic MDEX runtime. The application must run and be maintained using standard Loco/Rust tooling even without MDE installed.

**Stack:** `method/stacks/rust-loco.yaml`. **Status:** proposed experiment, not yet compiled or verified.

## Ground rules

- Business rules, validations, authorization logic, lifecycle behavior and custom operations are ordinary Rust code. **No declarative business-rule language.**
- Use Loco scaffolding for boilerplate where applicable, then generate application-owned services and tests. Do not create a proprietary runtime interpreter or special MDEX object loader.
- Treat Loco as an external framework. Keep business logic out of controllers and persistence adapters; isolate framework dependencies at boundaries wherever practical.
- Specifications and verification scenarios remain the source of acceptance criteria; tests must establish actual behavior, not merely compile generated code.
- Preserve existing Node stack presets. The Rust stack is an additional choice, not a replacement.

## Trial application: HR vertical slice

Generate a standalone HR application with:

1. Department and Employee persistence, relationship and migration; employee belongs to a department.
2. Authenticated REST CRUD endpoints and typed React list/detail/edit pages.
3. A salary-change operation implemented as a Rust service with validation and authorization: managers may act only on employees in their department; unauthorized reads and writes must be denied.
4. A multi-record operation within a database transaction; rollback on failure and test concurrent update semantics.
5. A post-commit business event with an application-owned handler; ensure handler errors do not silently corrupt committed data.
6. Tests for happy paths, invalid inputs, cross-department access, transaction rollback, and API contract.

Keep event handling simple for this trial; introducing a configurable event-bus framework is **not** an acceptance requirement.

## Generate and run (reference commands)

Use current official Loco CLI documentation when generating the project. For a database-backed app, the Rust toolchain, `loco` and `sea-orm-cli` are required.

```sh
cargo install loco
cargo install sea-orm-cli
loco new --name hr-rust --db postgres --bg async --assets clientside
cd hr-rust
# Inspect the generated Cargo.toml and config/ before changing code.
# Use cargo loco generate scaffold ... for simple database-backed resources.
cargo check
cargo test
cargo clippy --all-targets -- -D warnings
```

The `loco new` flags above must be confirmed against the installed Loco version. PostgreSQL and frontend tooling must be available to run DB-backed and browser tests. Frontend setup and `cargo loco start` follow the generated app's README. MDE should run the checks, capture their output, and report blocked checks honestly.

Official references:
- https://loco.rs/docs/tutorials/your-first-app/
- https://loco.rs/docs/reference/cli/
- https://loco.rs/docs/how-to/use-generators/
- https://loco.rs/docs/how-to/build-a-spa/

## Acceptance and evidence

A successful trial requires a generated repository containing buildable Rust code, migrations, endpoints, frontend, and tests; a functioning database and API; successful build/test/lint/browser checks; and traceability from each requirement to its verification evidence. Record compilation time, cold build time, incremental edit/test time, executable footprint, and friction in generating/repairing code. A claimed pass requires recorded tool output.

Compare developer effort, correctness and maintainability with the existing Node stack. Do not claim a performance advantage before measuring it.

## Decision after trial

If the generated Loco app is independently maintainable and verification coverage is credible, adopt `rust-loco` as a supported MDE stack. Defer dynamic MDEX Rust runtime development unless future requirements establish a compelling need.
