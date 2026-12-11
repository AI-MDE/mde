# Inbox, outbox and policies, borrowed from OWF

**Proposed 2026-12-09, decided the same day** (the user: "borrow design concept from owf: outbox, inbox, policies";
then "yes", and "our runtime has no assignments but notification as based on business-events").

**Decided:**

- **The notation:** one JSON form for policies, shared with OWF (which is moving its own policies to a stored JSON
  form, `policy-json.md`), shown and written in OWF's text notation. MDE keeps no second vocabulary of its own. The
  JSON examples below use the rules' conditions and are placeholders for that shared form, settled when notification
  policies are built (step 2).
- **The code:** one design, one implementation. The runtime's version is written as a package OWF could adopt; OWF's
  code is not copied.
- **No assignment policies:** the runtime has no assignments.
- **Notifications are based on business events:** a notification policy reacts to business events only, never
  directly to a record's change or to a timer.
- **The order below**, starting with the outbox refinements.

From bpmnServer4 3.9:

- `docs/design/OWF-outbox-services-correlation.md` (the inbox and the outbox);
- `policy-architecture.md`, `security-policies.md`, `notification-policies.md`, `assignment.md` (the policies).

It changes the MDE runtime (`@omnibuilder/runtime`) and the design (the Method). OWF stays the reference, not a dependency.

## What OWF has, and what the runtime has

| Concept | OWF | MDE runtime today |
|---|---|---|
| **Outbox** | Entries kept with the state change (one write), delivered at once, then by a periodic pass. A claim is a lease. Backoff 1, 5, 30, 120, 720 min, dead after 8. Give up at once (`OutboxGiveUp`), superseded, Retry and Discard (a Messages page). Correlation carried to what it sends. Delivery adapters: a connector, a signed webhook, a queue a package adds. | **The same pattern, built** (business events, runtime 0.6): occurrences written in the change's transaction, a dispatcher woken after commit and every 30 s, claims with a lease, backoff 1 min to 6 h, dead after 8, retry of a dead delivery (`/events/…/retry`), `correlationId` on each occurrence, a signed webhook (`X-MDE-Signature`, `X-MDE-Event-Id`), handler consumers. ([mdex docs/business-events.md](../../../../mdex/docs/business-events.md)) |
| **Inbox** | Receipt committed before the acknowledgement. Unique `<source>\|<externalId>`. States received, processing, done, failed, dead. A lease, retries, a message that comes before its receiver waits (10 min). The applied marker is saved with the state it changed. | **None.** Nothing comes in but the API's own requests. "External events (`POST /api/business-events`)" is on the roadmap. |
| **Policies** | Three kinds, kept with the models and named by them: **assignment** (who a task goes to: the first rule that matches; not borrowed, the runtime has no assignments), **security** (who may see and do what on a case: every rule counts, a denial wins), **notification** (who is told what, by which channel: every rule counts). A lookup that fails is never "no one". Each decision is explained in the case's Rationale. | **Authorization** only: `authorization.json` (operation × role: Yes, No, or Conditional by a rule), `own-records-only`, and an application's own `Authorizer` in code for anything more. Notifications are designed as a consumer of business events, not built. |

## 1. The outbox: keep it, add OWF's refinements

**Built 2026-12-09 in `@omnibuilder/runtime` 0.20.0:** giving up, discard, the correlation id sent out. The Messages view
waits for the inbox, so it shows both.

The runtime's outbox is OWF's pattern already. What it adds:

- **Give up at once:** a consumer throws `DeliveryGiveUp` for a failure no retry will fix (a 4xx from the receiver), so
  the delivery is dead now instead of after 8 tries.
- **Discard:** a dead or failed delivery set aside on purpose (`POST /events/subscriptions/<id>/deliveries/<event>/discard`),
  so it stops showing as a problem. Retry exists.
- **Correlation carried out:** the webhook sends the occurrence's `correlationId` (`X-Correlation-Id`, and
  `traceparent` when there is a trace). Then a receiver's logs, and its reply into our inbox (below), join the request
  that started it.
- **One idempotency key per side effect**, reused on every retry: `X-MDE-Event-Id` is that already (the occurrence's
  id). The rule is written into the consumer contract: a consumer must be idempotent by it, or reconciled.
- **A Messages view** in the Workbench (the running app's family): the outbox and the inbox, each entry's state, its
  attempts and last error, with Retry and Discard. It reads `/events` and `/inbox`.

## 2. The inbox: new

What comes in from another system: an event it publishes, a reply to our webhook, a message for one of our records.
OWF's rule: **take responsibility durably, then process.**

```text
receive → T1 store the entry, commit → 202 Accepted { id } → claim (lease) → T3 apply it: the operation's own
transaction, with the entry marked applied in it → T4 done   (or failed, retried with backoff; dead after the last)
```

- **What it can do** is declared in the design, per capability, as `receives`, compiled from requirements that say
  what arrives from where:

  ```json
  "receives": {
    "payment-received": {
      "realizes": "specs/requirements/capabilities/sales/business-events/payment-received.md",
      "from": "payments",
      "applies": { "operation": "Invoice.markPaid", "match": { "id": "$.invoiceId" }, "arguments": { "paidAt": "$.paidAt" } }
    }
  }
  ```

  A message either runs one operation, which is authorized, checked and audited like any request, or **records an
  external business event**, which the subscriptions then react to (`"applies": { "event": "PaymentReceived" }`).
- **The route:** `POST /inbox/<source>/<message>`, with the body as JSON. It is answered after T1 commits, never
  after applying.
- **Who sends it:** each source is a principal of its own with the roles `authorization.json` gives it, and its
  operation is authorized as that principal. The source signs its body (HMAC with its secret, `INBOX_<SOURCE>_SECRET`,
  the webhook's scheme in reverse); an unsigned or badly signed message is `401` and never stored.
- **Exactly once in effect:** duplicates are found by the unique `<source>|<externalId>`, from the `Idempotency-Key`
  header or the body's id. The entry is marked applied in the operation's own transaction (T3), so a retry after a
  crash finds it applied and only completes it.
- **States:** `received`, `processing` (a lease), `done`, `failed` (with `nextAt`), `dead`, the outbox's backoff and
  limit. **A message before its receiver** (the record it names is not there yet) waits `INBOX_RACE_MINUTES` (10),
  retried, then dead.
- **Correlation:** an entry keeps its `X-Correlation-Id`, the operation runs under it, so the occurrences it records
  carry it, and so do the webhooks they cause.
- **Routes:** `GET /inbox?source=&state=` and `GET /inbox/<id>` for the administrator, with `retry` and `discard`.
- **Stores:** JSON and PostgreSQL, as the outbox, in the store's documents. A dedicated table later, as for the outbox.

## 3. Policies: who is told, who may

Two of OWF's three kinds, on the runtime's records instead of a process's cases (assignment is not borrowed: the
runtime has no assignments). Declared in the design as data, with the
condition vocabulary the rules already use (`present`, `equals`, `in`, `less`, … on a `field` or a `value`), never in
code.

### 3.1 Notification policies (first: they are the roadmap's Notifications)

Who is told what, when: a consumer of business events, and **based on them alone**. A notification is caused by a
business event the design declares, never directly by a record's change or a timer: what should be told is first a
business fact. Every rule that matches notifies (OWF's COLLECT).

```json
"notifications": {
  "leave-decided": {
    "realizes": "specs/requirements/capabilities/leave/business-rules/tell-the-requester.md",
    "on": ["LeaveRequestApproved", "LeaveRequestRejected"],
    "when": { "days": { "condition": "greater", "value": 0 } },
    "notify": ["$subject.requester", "role:hrAdministrator"],
    "template": "leave-decided",
    "channel": "email"
  }
}
```

- **`notify`:** people found from the occurrence: a reference path to a record that is a person (`$subject.requester`:
  its user, through `user-account`), the actor (`$actor`), or a role's holders (`role:…`).
- **Templates** are per channel, with the occurrence's facts: `templates/<name>.<channel>.md`, or an inline text.
- **Channels:**
  - `inbox`: a notification record the person reads in the pages, a bell with a count;
  - `email`: written to `app/logs/mail/` in development, sent through an adapter otherwise, as business-events.md
    designs it.
- **Delivery** is the outbox's: each rule is a subscription, retried and traced as any.

### 3.2 Security policies

Who may see and do what **on which records**, beyond the grants. Today that is an application's own `Authorizer`, in
code. From OWF:

- **Every matching rule counts, and a denial wins.** For each operation, any `deny` refuses it; else any `allow`
  allows it; else the grants decide as today. A rule added later can't open what another closes.
- **Its inputs** are the caller (`$user.roles`, `$user.records`), the record as stored and as it will be, and the
  operation.
- **Its reverse is the read restriction.** A `see` rule (`deny` the records where `$record.owner` is not one of
  `$user.records`) becomes the condition a list is filtered by, on JSON and as SQL. That is what `own-records-only`
  does for one case.
- **What it never decides:** signing in, users and their administration, the super-user, and the platform's own
  routes (`/meta`, `/events`, `/inbox`). Those stay with roles in code, as in OWF.
- **Explained:** a refusal names the policy and the rule (`403 { code: "policy", rule }`), as a business rule's does.

```json
"security": {
  "no-self-approval": {
    "realizes": "specs/requirements/capabilities/leave/business-rules/no-self-approval.md",
    "entity": "LeaveRequest", "operations": ["approve", "reject"],
    "when": { "requester": { "condition": "in", "field": "$user.records" } },
    "decision": "deny", "message": "You can't decide your own leave request."
  }
}
```

### What both borrow from OWF

- **A lookup that fails is not "no one":**
  - a rule whose condition can't be decided doesn't act;
  - a permission it can't decide is refused, so a failure never grants;
  - a notification it can't address is an error, a failed delivery retried and then dead, never an empty audience.
- **A decision is explained:** in the log, and in what is refused or sent (the policy and the rule).
- **Kept with the design, versioned with it**, and readable by the Workbench at `/meta`, as a new part (`policies`)
  with its runtime schema.

## The Method first

Each piece changes the design before the runtime can build it:

| Piece | Method change |
|---|---|
| Outbox refinements | none (the runtime and its consumer contract) |
| Notification policies | `notifications` in the capability design, compiled from requirements that say who is told; templates |
| Inbox | `receives` in the capability design, and a requirement for what arrives from where; the sources in `authorization.json` as principals |
| Security policies | `security` in the capability design, compiled from the business rules that say who may (the requirements already have them as rules) |

## Proposed order

1. **The outbox refinements:** small, in the runtime only.
2. **Notification policies:** they finish a roadmap item (Notifications), and they use only the outbox.
3. **The inbox.**
4. **Security policies:** the largest. They change authorization and the read restriction, so `own-records-only`
   and an application's `Authorizer` move onto them.

Each step ships with its Method change, tests, and the runtime's changelog and version.

## Open questions

Questions 1 and 2 are decided (above), as the OWF session advised (2026-12-09):

- **Notation:** OWF is moving its own policies to a stored JSON form, with its text notation as what people read and
  write (`<constructs>`, `${scope.vars}`, `@properties`, `'concepts'`, `"literals"`: stored marked, shown plain). So:
  one JSON form shared by both, shown in OWF's text notation, not a second MDE vocabulary that needs mapping.
- **Shared code:** one design, and one implementation when a second user arrives, never two. Build the runtime's
  version as a package OWF could adopt, rather than copying OWF's code now. OWF's outbound events are "later", so
  nothing there blocks this.
- **A lookup that fails** must surface as an error, never an empty audience (§3 says so already).

1. **The notation.** This proposes JSON with the rules' condition vocabulary, for the design and the AI. OWF has a
   text policy language (`policy-language.md`) and decision tables (DMN). Should MDE adopt OWF's notation instead, so
   one is learned for both, or keep JSON and map one onto the other?
2. **Shared code.** Should the inbox and the policy evaluation be a package both use (bpmnServer4 and the runtime),
   or two implementations of one design?
3. **The inbox's sources:** signed with HMAC per source (proposed), or the application's login (a system user with a
   token)?
4. **The notification inbox channel:** a framework entity (`Notification`, like work items), or the store's documents?
