# HR Rust + Loco — MDE application generation trial

**Status: partially generated; NOT a verified runnable Loco application.**

Included here: portable Rust salary-change business logic and unit tests, a typed React employee page, SQL extension for audit/outbox, an OpenAPI contract, Gherkin scenarios and a Loco scaffold bootstrap script. A complete Loco-generated project, integrated SeaORM adapters/controllers, database tests and build evidence are still outstanding. The execution environment used here lacks Rust/Cargo/Loco; compilation and execution have not been run.

## Generate the framework baseline

Install Rust, PostgreSQL, Node.js, Loco CLI and SeaORM CLI per https://loco.rs/docs/tutorials/your-first-app/ . In this directory:

```bash
bash bootstrap.sh
# Configure database settings and start PostgreSQL.
cargo loco generate scaffold departments name:string!
cargo loco generate scaffold employees name:string! department:references salary_cents:big_int!
cargo loco db migrate
cargo loco db entities
```

The `bootstrap.sh` creates a standard Loco app; its Loco CLI version and generated layout should be inspected before integration. Code in `reference/` is intended to be integrated into the generated app, **not** treated as already wired routes/services. Use a SeaORM migration for the audit/outbox SQL once the actual database schema is confirmed. All authorization must be server-side and enforced in the query transaction. Do not build a declarative rule engine.

## Verification still required

```bash
cargo check
cargo test
cargo clippy --all-targets -- -D warnings
```

Then run database-backed integration tests, authentication/authorization API tests, transaction rollback tests and browser tests. No test pass is claimed.

See [trial plan](../../docs/experiments/rust-loco-trial.md), [stack](../../method/stacks/rust-loco.yaml), and [legacy Node reference](https://github.com/AI-MDE/mdex/tree/main/apps/hr-prototypex).
