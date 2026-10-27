# Rust HR business implementation reference

The code in this folder is app-owned Rust business logic, deliberately independent of Loco types. It can be moved to `src/services/salary.rs` in a scaffolded app, exposed by a thin Loco controller and backed by a SeaORM adapter.

This is *not* a compiled application until the official Loco scaffold is generated, controllers and persistence adapters are integrated, and checks pass.

Important security rule: never accept acting user's department or approval ceiling from a JSON request; resolve the authenticated principal from server-side persisted roles and assignments. All department filters must be enforced in the query itself (not by filtering returned records).

The transaction boundary is owned by the adapter. The authorization lookup and salary update must be executed against the same DB transaction to avoid time-of-check/time-of-use races. Emit notifications *after commit*, preferably via an outbox entry written in the same transaction.
