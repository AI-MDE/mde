---
type: design
title: MDX persistence — a JSON stack and a PostgreSQL stack, each whole
status: built (runtime 0.22.0, auth 0.4.0, tools 0.4.80, Method 0.7.9)
date: 2026-12-10
---

# MDX persistence: a JSON stack and a PostgreSQL stack, each whole

## Decided (Ralph, 2026-12-10)

- **The persistence is the stack's choice.** On the JSON stack everything is JSON files. On the PostgreSQL stack
  the application's records and the users are relational SQL tables. **The transactional records, the audit
  history and the business events (messages), are rows with the whole record or message in a `jsonb` column**:
  each is kept whole, as it was at that moment, and never edited. No `jsonb` document store for anything else.
- **Both stacks are offered,** and **the whole package is tested on each:** the skeleton application, with its
  users, runs on JSON and on PostgreSQL.
- **The application's migrations are the agent's** ([mdx-backend-coverage](mdx-backend-coverage.md)). MDX's own
  tables are MDX's: it creates them.

## Today

- **The application's records:** relational already. `PostgresStore` maps an entity to its table, and each
  attribute to its column, by the design's names; the agent's migrations create them.
- **MDX's own data on PostgreSQL:** `jsonb` documents, against the decision:
  - `mde_documents`: the users (collection `users`), the outbox (`events`, `subscriptions`, `deliveries`, the
    sequence `meta.seq`);
  - `mde_history`: the audit history, a `jsonb` snapshot of the record per change.
- **The choice:** `MDE_PERSISTENCE` in `.env`, written by hand; the stack (`mde-runtime.yaml`) says
  `database: json`, "or postgres".
- **The tests:** the skeleton runs on JSON only (`mde prepare`'s smoke step).

## The design

### 1. Two stacks

| Stack | Persistence | For |
|---|---|---|
| `mde-runtime` | JSON files (`app/data/`) | Prototypes, demos; nothing to install |
| `mde-runtime-postgres` | PostgreSQL, relational throughout | The application itself |

- Each is a stack file in `method/stacks/`; the second differs only in `database: postgres` and its `.env`
  contract (`DATABASE_URL`, or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).
- **The `mdex-application` architecture offers both** (named `mdex-runtime` until Method 0.7.14): choosing it asks only which database, not the stack
  (`stack:` in its front matter becomes a list; the first is the default).
- **`mde prepare` writes `MDE_PERSISTENCE` from the stack,** never a guess; a `.env` that disagrees with the stack
  is reported.
- A JSON application moves to PostgreSQL by changing its stack (`mde init`'s stack, then `mde prepare`); its
  seed then loads into the tables (below).

### 2. MDX's own tables on PostgreSQL

Made by MDX (`CREATE TABLE IF NOT EXISTS`, at start and by `mde prepare`), named `mde_…`, never written by the
agent's migrations.

**The users** (`@omnibuilder/auth`'s `UserData`):

```sql
mde_users       (id text PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL, status text NOT NULL,
                 password_hash text, session_version integer NOT NULL DEFAULT 0,
                 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL)
mde_user_roles  (user_id text REFERENCES mde_users ON DELETE CASCADE, role text, PRIMARY KEY (user_id, role))
mde_user_links  (user_id text REFERENCES mde_users ON DELETE CASCADE, entity text, record_id text,
                 active boolean NOT NULL, PRIMARY KEY (user_id, entity, record_id))
mde_user_link_roles (user_id text, entity text, record_id text, role text,
                 PRIMARY KEY (user_id, entity, record_id, role),
                 FOREIGN KEY (user_id, entity, record_id) REFERENCES mde_user_links ON DELETE CASCADE)
```

**The audit history:** one row per change, the record as it was then kept whole (decided 2026-12-10):

```sql
mde_history (id bigserial PRIMARY KEY, entity text NOT NULL, record_id text NOT NULL,
             at timestamptz NOT NULL, action text NOT NULL, actor text NOT NULL, record jsonb NOT NULL)
```

This is today's `mde_history`, with a key added; it stays.

**The business events (the outbox):**

```sql
mde_events        (id text PRIMARY KEY, seq bigint NOT NULL UNIQUE, type text NOT NULL, entity text,
                   record_id text, at timestamptz NOT NULL, actor text, correlation_id text,
                   message jsonb NOT NULL)   -- the whole message, as sent
mde_subscriptions (id text PRIMARY KEY, …its state's fields as columns)
mde_deliveries    (subscription_id text REFERENCES mde_subscriptions, event_id text REFERENCES mde_events,
                   status text NOT NULL, attempts integer NOT NULL, next_at timestamptz, last_error text,
                   PRIMARY KEY (subscription_id, event_id))
```

The sequence is a PostgreSQL sequence, not a document. The exact columns of a subscription and a delivery follow
their types in `src/events/` when built.

### 3. The code (as built)

- **`Store` keeps `document`, `documents`, `putDocument`**, so `RuntimeUserStore` and `StoreEventOutbox` are
  unchanged and run in the store's transactions. On PostgreSQL each collection the runtime names maps to its own
  tables (`store/PostgresDocuments.ts`); an unknown collection is an error. There is no generic document table.
- **The users** are `@omnibuilder/auth`'s `PgUserStore`, made relational (`mde_users`, `mde_users_roles`,
  `mde_users_links`, `mde_users_link_roles`): one schema for MDX and for any backend that uses the package.
- **The events:** `mde_events` (with its `message` whole in `jsonb`), `mde_event_subscriptions` and
  `mde_event_subscription_types`, `mde_event_deliveries`, `mde_event_attempts`. The sequence is the events' own
  `seq`; no separate counter.
- **The migrations** (`app/migrations/*.sql`, the agent's) are applied by `PostgresStore` at start, the ones not
  yet applied, in name order, recorded in `mde_migrations`.
- **The seed:** `load()` is false when every entity's table is empty, and the seed is loaded.

### 4. The tests: the whole package on each stack

- **The skeleton** (`mdex/apps/skeleton`: logins, rules, roles, composition, 8 tests) gains its migrations, so it
  runs on PostgreSQL too.
- **`mde prepare`'s smoke step** runs it on the project's stack: on PostgreSQL, in a scratch database it creates
  and drops (`mde_smoke_<random>`).
- **The runtime's own tests** run the store, users, history and outbox suites against both implementations,
  PostgreSQL when `TEST_DATABASE_URL` is set.

## Open

1. ~~Event payloads and history values as rows~~: **decided 2026-12-10, `jsonb`, whole.** The columns beside it
   (entity, record, time, actor, type) are what is searched.
2. ~~Existing PostgreSQL applications~~: **decided 2026-12-10, no migration.** This is a new system under experiment; nothing is kept. `hr-prototypex` (the one on PostgreSQL) is reset and reseeded on the new tables.

## Tried (2026-12-10)

A copy of `benchmarks/req2` (requirements only, 5 entities) on `mde-runtime-postgres`: `mde prepare` passed every
step (the skeleton's 8 tests on a scratch database; the dry run on the trial database); started, its seed in the
tables; a change through the API in its row; a refused create naming its rule. One finding: the requirements type
the ids `uuid`, but the seed's ids are `e1`, `c1` …, so the migration used `text`.

## Order (built)

1. The stacks and `mde prepare` (Method and tools).
2. The users relational (`PgUserStore`, `@omnibuilder/auth`).
3. The history and the outbox relational (`@omnibuilder/runtime`); `document*` removed from `Store`.
4. The seed on PostgreSQL; the skeleton's migrations.
5. The tests on both: the runtime's suites and `mde prepare`'s smoke step.
