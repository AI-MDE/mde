# The super-user

**Decided 2026-12-09** (the user: "need the concept of super-user, bypass security"). Built in `@omnibuilder/auth` 0.3.0,
`@omnibuilder/runtime` 0.19.0 and `@omnibuilder/pages` 0.9.0.

## What it is

A role, named by the application (`AUTH_SUPER_USER_ROLE`), whose holders pass every **authorization** check:

- every operation of every entity, whatever the grants (`authorization.json`) say;
- every record, whatever the application's own Authorizer restricts (hr's `HRAuthorizer`, for example).

It is not a grouping or a new kind of role: it is one role the runtime treats specially. It is off unless set.

## What it does not bypass

Business rules, constraints, state transitions, and validation. A super-user may do what no role of theirs was
granted, never what no one may do. Security is authorization; the rules are the business's.

## Who may hold it

- **With logins** (`AUTH_MODE=local`): a user given the role by the user administrator. The role is known to user
  management even when `authorization.json` does not name it. In production too.
- **With no logins** (`AUTH_MODE=none`): `?role=<role>` (the `x-role` header), only with `NODE_ENV=development`
  (or test). Elsewhere the runtime refuses to start: with no logins anyone could name the role.

## How it is built

- **`SuperUserAuthorizer`** wraps the application's Authorizer, whichever it is. The wrapped one decides first; when
  it refuses a super-user, the super-user passes. Read restrictions are lifted for the super-user only. Everyone else
  meets the application's Authorizer unchanged.
- **Traced:** each change it lets through that the grants refuse is logged at info, with who and the refusal it
  passed; each read at debug (there is one per reference label shown). The history records the actor as always.
- **`/meta`** names the role (`superUserRole`). `RuntimeApp` shows its holder everything: every page in the menu,
  every panel, every action, and every link resolved. The role is offered under "Act as" with no logins.

## Alternatives not taken

- **Granting the role every operation in `authorization.json`:** it would have to be kept in step with every new
  operation, and would not pass an application's own restrictions.
- **Reusing `AUTH_ADMIN_ROLE`:** that role manages users. An application may give both to one person, or name the
  same role in both settings.
- **Bypassing the business rules too:** a super-user who could break the rules would make data no one else could
  have made.
